import { AppState, Platform } from "react-native";
import { getWebEngage } from "@/lib/webengage";

/*
 * WebEngage push through expo-notifications (WebEngage's documented Expo recipe,
 * docs.webengage.com/docs/expo-push).
 *
 * Android: the app's FCM service belongs to expo-notifications, so WebEngage never
 * sees the token or its messages on its own. This file hands both over:
 *   - FCM token  -> webengage.push.sendFcmToken()
 *   - foreground  -> addNotificationReceivedListener -> webengage.push.onMessageReceived()
 *   - background / killed -> a TaskManager task (defined at import time, so this file
 *     is imported from index.js) -> webengage.push.onMessageReceived()
 * WebEngage messages are data messages with data.source === "webengage"; the SDK
 * builds and shows the notification itself. Other pushes are left to expo-notifications.
 *
 * iOS: WebEngage registers for the APNs token natively (webengage-expo plugin,
 * WEGAutoRegister), so nothing is needed here.
 *
 * Needs a native build containing expo-task-manager and react-native-webengage.
 */

export const WEBENGAGE_BACKGROUND_PUSH_TASK = "WEBENGAGE_BACKGROUND_PUSH";

function parseMaybeJson(value) {
  if (typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch (_e) {
    return null;
  }
}

/** Pull the FCM data map out of the shapes expo-notifications hands us. */
function extractRemoteData(payload) {
  if (!payload || typeof payload !== "object") return null;
  const candidates = [
    payload?.request?.trigger?.remoteMessage?.data, // foreground Notification
    payload?.data, // background task payload
    payload?.notification?.request?.trigger?.remoteMessage?.data,
    payload?.notification?.data,
  ];
  for (const c of candidates) {
    if (!c || typeof c !== "object") continue;
    const fromString = parseMaybeJson(c.dataString);
    const merged = fromString ? { ...fromString, ...c } : c;
    if (merged.source) return merged;
  }
  return null;
}

/** Forward a WebEngage message to the SDK. Returns true when it was one. */
export function forwardToWebEngage(payload) {
  if (Platform.OS !== "android") return false;
  const data = extractRemoteData(payload);
  if (!data || data.source !== "webengage") return false;
  const we = getWebEngage();
  if (!we?.push) return false;
  try {
    // The SDK expects a string map, as FCM delivers it.
    const stringData = {};
    for (const [k, v] of Object.entries(data)) {
      if (k === "dataString" || v === undefined || v === null) continue;
      stringData[k] = typeof v === "string" ? v : JSON.stringify(v);
    }
    we.push.onMessageReceived({ data: stringData });
    return true;
  } catch (err) {
    if (__DEV__) console.warn("[WebEngage] onMessageReceived failed:", err?.message);
    return false;
  }
}

// Background / killed-app handler. Must be defined at module scope, before the app mounts.
let TaskManager = null;
if (Platform.OS === "android") {
  try {
    TaskManager = require("expo-task-manager");
    if (!TaskManager.isTaskDefined?.(WEBENGAGE_BACKGROUND_PUSH_TASK)) {
      TaskManager.defineTask(WEBENGAGE_BACKGROUND_PUSH_TASK, async ({ data, error }) => {
        if (error || !data) return;
        // In the foreground the received-listener below handles it; skip to avoid doubles.
        if (AppState.currentState === "active") return;
        forwardToWebEngage(data);
      });
    }
  } catch (err) {
    TaskManager = null;
    if (__DEV__) console.log("[WebEngage] background push task not registered:", err?.message);
  }
}

/**
 * Call once after notification permission is settled (app/_layout.jsx).
 * @param {object} Notifications - the expo-notifications module
 * @param {boolean} granted - notification permission result
 * @returns {Function} cleanup
 */
export function setupWebEngagePush(Notifications, granted) {
  const we = getWebEngage();
  if (!we || !Notifications) return () => {};

  // Android 13+: WebEngage only sends to devices that opted in.
  try {
    we.user.setDevicePushOptIn(Boolean(granted));
  } catch (_e) {}

  if (Platform.OS !== "android") return () => {};

  const subs = [];
  (async () => {
    try {
      const { data: token } = await Notifications.getDevicePushTokenAsync();
      if (token) we.push.sendFcmToken(String(token));
    } catch (err) {
      if (__DEV__) console.warn("[WebEngage] FCM token not sent:", err?.message);
    }
    try {
      if (TaskManager && typeof Notifications.registerTaskAsync === "function") {
        await Notifications.registerTaskAsync(WEBENGAGE_BACKGROUND_PUSH_TASK);
      }
    } catch (err) {
      if (__DEV__) console.warn("[WebEngage] background push task not registered:", err?.message);
    }
  })();

  try {
    subs.push(
      Notifications.addPushTokenListener((t) => {
        try {
          if (t?.type === "android" && t?.data) we.push.sendFcmToken(String(t.data));
        } catch (_e) {}
      })
    );
    subs.push(Notifications.addNotificationReceivedListener((n) => forwardToWebEngage(n)));
  } catch (err) {
    if (__DEV__) console.warn("[WebEngage] push listeners failed:", err?.message);
  }

  return () => subs.forEach((s) => s?.remove?.());
}

/**
 * Registers click listeners for WebEngage Push Notifications, In-App Message CTAs,
 * and Universal Links on both Android and iOS.
 * @param {(url: string) => void} onNavigate - handler that receives a raw deep link / URL
 */
export function registerWebEngageClickHandlers(onNavigate) {
  const we = getWebEngage();
  if (!we || typeof onNavigate !== "function") return () => {};

  try {
    we.push?.onClick?.((data, customData) => {
      const url =
        data?.deeplink ||
        data?.deepLink ||
        data?.uri ||
        data?.url ||
        customData?.deeplink ||
        customData?.url ||
        (typeof data === "string" ? data : "");
      if (url) onNavigate(url);
    });
  } catch (_e) {}

  try {
    we.notification?.onClick?.((data, actionId) => {
      // RN docs: onClick(notificationData, clickId). The button's link lives in
      // notificationData.actions[] (actionEId === clickId -> actionLink).
      const actions = Array.isArray(data?.actions) ? data.actions : [];
      const clicked =
        actions.find((a) => a?.actionEId === actionId) ||
        (actions.length === 1 ? actions[0] : null);
      const url =
        clicked?.actionLink ||
        data?.deepLink ||
        data?.deeplink ||
        data?.actionLink ||
        (typeof actionId === "string" &&
        (actionId.startsWith("http") || actionId.startsWith("/") || actionId.startsWith("lucira://"))
          ? actionId
          : "");
      if (url) onNavigate(url);
    });
  } catch (_e) {}

  try {
    we.universalLink?.onClick?.((data) => {
      const url =
        typeof data === "string" ? data : data?.location || data?.deeplink || data?.url || "";
      if (url) onNavigate(url);
    });
  } catch (_e) {}

  return () => {};
}
