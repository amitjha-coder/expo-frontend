import { Alert, Linking, Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";

const ANDROID_PACKAGE_NAME = "app.lucira.jewelry";
const IOS_BUNDLE_ID = "app.lucira.jewelry";
const PLAY_STORE_MARKET_URL = `market://details?id=${ANDROID_PACKAGE_NAME}`;
const PLAY_STORE_WEB_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE_NAME}`;
const IOS_ITUNES_LOOKUP_URL = `https://itunes.apple.com/lookup?bundleId=${IOS_BUNDLE_ID}`;
const IOS_STORE_FALLBACK_URL = `https://apps.apple.com/search?term=${encodeURIComponent("lucira jewelry")}`;

const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

let playUpdateListenerAttached = false;
let isCheckingPlayUpdate = false;
let isCheckingIosUpdate = false;
let isCheckingOtaUpdate = false;

function isNewerVersion(latest, current) {
  if (!latest || !current) return false;
  const latestParts = String(latest).split(".").map((n) => parseInt(n, 10) || 0);
  const currentParts = String(current).split(".").map((n) => parseInt(n, 10) || 0);
  const len = Math.max(latestParts.length, currentParts.length);
  for (let i = 0; i < len; i += 1) {
    const a = latestParts[i] || 0;
    const b = currentParts[i] || 0;
    if (a > b) return true;
    if (a < b) return false;
  }
  return false;
}

/**
 * Open the app's Google Play Store listing, falling back to the web URL if
 * the Play Store app cannot handle the market:// scheme.
 */
export async function openPlayStore() {
  try {
    const canOpenMarket = await Linking.canOpenURL(PLAY_STORE_MARKET_URL);
    await Linking.openURL(canOpenMarket ? PLAY_STORE_MARKET_URL : PLAY_STORE_WEB_URL);
  } catch (err) {
    console.warn("[AppUpdates] Failed to open Play Store:", err?.message);
    try {
      await Linking.openURL(PLAY_STORE_WEB_URL);
    } catch (webErr) {
      console.warn("[AppUpdates] Failed to open Play Store web URL:", webErr?.message);
    }
  }
}

/**
 * Check for a native Android update via Google Play In-App Updates.
 * Only runs in non-dev, non-Expo-Go Android builds.
 */
export async function checkPlayInAppUpdate({ immediate = false, fallbackToStore = false } = {}) {
  if (Platform.OS !== "android" || isExpoGo || __DEV__) {
    if (fallbackToStore && Platform.OS === "android") {
      await openPlayStore();
    }
    return false;
  }

  if (isCheckingPlayUpdate) return false;
  isCheckingPlayUpdate = true;

  try {
    const inAppUpdatesModule = require("sp-react-native-in-app-updates");
    const SpInAppUpdates = inAppUpdatesModule.default || inAppUpdatesModule;
    const { IAUUpdateKind, IAUInstallStatus } = inAppUpdatesModule;

    const inAppUpdates = new SpInAppUpdates(false);
    const result = await inAppUpdates.checkNeedsUpdate();

    if (!result?.shouldUpdate) {
      if (fallbackToStore) {
        await openPlayStore();
      }
      return false;
    }

    if (!immediate && !playUpdateListenerAttached && IAUInstallStatus) {
      playUpdateListenerAttached = true;
      inAppUpdates.addStatusUpdateListener((downloadStatus) => {
        if (downloadStatus?.status === IAUInstallStatus.DOWNLOADED) {
          Alert.alert(
            "Update Ready",
            "The new version of Lucira has finished downloading. Restart now to install it.",
            [
              { text: "Later", style: "cancel" },
              {
                text: "Restart & Install",
                onPress: () => {
                  try {
                    inAppUpdates.installUpdate();
                  } catch (installErr) {
                    console.warn("[AppUpdates] Failed to install Play update:", installErr?.message);
                  }
                },
              },
            ]
          );
        }
      });
    }

    await inAppUpdates.startUpdate({
      updateType: immediate ? IAUUpdateKind.IMMEDIATE : IAUUpdateKind.FLEXIBLE,
    });
    return true;
  } catch (err) {
    console.warn("[AppUpdates] Play In-App Update check failed:", err?.message);
    if (fallbackToStore) {
      await openPlayStore();
    }
    return false;
  } finally {
    isCheckingPlayUpdate = false;
  }
}

/**
 * Open the app's Apple App Store listing (using a specific trackViewUrl if known).
 */
export async function openAppStore(storeUrl) {
  const targetUrl = storeUrl || IOS_STORE_FALLBACK_URL;
  try {
    await Linking.openURL(targetUrl);
  } catch (err) {
    console.warn("[AppUpdates] Failed to open App Store:", err?.message);
  }
}

/**
 * Check for a newer iOS App Store version via the iTunes Lookup API.
 * Apple does not allow installing .ipa binaries inside an app, so this prompts
 * the user and redirects them to the App Store listing.
 */
export async function checkIosAppStoreUpdate({ immediate = false, fallbackToStore = false, storeUrl } = {}) {
  if (Platform.OS !== "ios" || isExpoGo || __DEV__) {
    if (fallbackToStore && Platform.OS === "ios") {
      await openAppStore(storeUrl);
    }
    return false;
  }

  if (isCheckingIosUpdate) return false;
  isCheckingIosUpdate = true;

  try {
    const currentVersion = Constants.expoConfig?.version;
    const res = await fetch(`${IOS_ITUNES_LOOKUP_URL}&t=${Date.now()}`);
    if (!res.ok) {
      if (fallbackToStore) await openAppStore(storeUrl);
      return false;
    }

    const json = await res.json();
    const appInfo = json?.results?.[0];
    const latestVersion = appInfo?.version;
    const appStoreUrl = storeUrl || appInfo?.trackViewUrl || IOS_STORE_FALLBACK_URL;

    if (!isNewerVersion(latestVersion, currentVersion)) {
      if (fallbackToStore) {
        await openAppStore(appStoreUrl);
      }
      return false;
    }

    const buttons = immediate
      ? [{ text: "Update Now", onPress: () => openAppStore(appStoreUrl) }]
      : [
          { text: "Later", style: "cancel" },
          { text: "Update", onPress: () => openAppStore(appStoreUrl) },
        ];

    Alert.alert(
      "Update Available",
      `A new version of Lucira (${latestVersion}) is available on the App Store.`,
      buttons,
      { cancelable: !immediate }
    );
    return true;
  } catch (err) {
    console.warn("[AppUpdates] iOS App Store check failed:", err?.message);
    if (fallbackToStore) {
      await openAppStore(storeUrl);
    }
    return false;
  } finally {
    isCheckingIosUpdate = false;
  }
}

/**
 * Check for an Over-The-Air (OTA) JS/asset update via EAS Update (expo-updates).
 * Downloads the update in the background and prompts the user to restart.
 */
export async function checkOtaUpdate({ promptUser = true } = {}) {
  if (Platform.OS === "web" || isExpoGo || __DEV__) {
    return false;
  }

  if (isCheckingOtaUpdate) return false;
  isCheckingOtaUpdate = true;

  try {
    const Updates = require("expo-updates");
    if (!Updates?.isEnabled) {
      return false;
    }

    const update = await Updates.checkForUpdateAsync();
    if (!update?.isAvailable) {
      return false;
    }

    const fetchResult = await Updates.fetchUpdateAsync();
    if (!fetchResult?.isNew) {
      return false;
    }

    if (promptUser) {
      Alert.alert(
        "App Update Ready",
        "A new update has been downloaded. Restart the app to apply the latest improvements.",
        [
          { text: "Later", style: "cancel" },
          {
            text: "Restart Now",
            onPress: () => {
              Updates.reloadAsync().catch((reloadErr) => {
                console.warn("[AppUpdates] Failed to reload for OTA update:", reloadErr?.message);
              });
            },
          },
        ]
      );
    }

    return true;
  } catch (err) {
    console.warn("[AppUpdates] OTA update check failed:", err?.message);
    return false;
  } finally {
    isCheckingOtaUpdate = false;
  }
}

