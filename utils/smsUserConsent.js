import { NativeModules, Platform } from "react-native";
import Constants from "expo-constants";

function isExpoGoRuntime() {
  return (
    Constants.appOwnership === "expo" ||
    Constants.executionEnvironment === "storeClient"
  );
}

let nativeModule = null;
let initializedNative = false;
let legacyOtpVerify = null;
let initializedLegacy = false;

function getNativeModule() {
  if (initializedNative) return nativeModule;
  initializedNative = true;
  if (Platform.OS !== "android" || isExpoGoRuntime()) return null;
  try {
    const { requireOptionalNativeModule } = require("expo-modules-core");
    nativeModule = requireOptionalNativeModule?.("SmsUserConsent") || null;
  } catch {
    nativeModule = null;
  }
  return nativeModule;
}

function getLegacyOtpVerify() {
  if (initializedLegacy) return legacyOtpVerify;
  initializedLegacy = true;
  if (Platform.OS !== "android" || isExpoGoRuntime()) return null;
  if (!NativeModules?.OtpVerify || typeof NativeModules.OtpVerify.getOtp !== "function") {
    return null;
  }
  try {
    const mod = require("react-native-otp-verify");
    legacyOtpVerify = mod?.default || mod || null;
  } catch {
    legacyOtpVerify = null;
  }
  return legacyOtpVerify;
}

// Buffer a very recently received OTP in case it arrives during login -> otp screen transition.
let bufferedOtp = null;
let bufferedAt = 0;
let nativeSubscription = null;
let legacyListening = false;
let isListening = false;
let activeMode = "retriever";
const activeListeners = new Set();

function dispatchIncomingSms(message) {
  isListening = false;
  if (!message || message === "Timeout Error" || message === "Timeout Error.") return;
  const code = extractOtpFromSms(message);
  if (!code) return;
  if (activeListeners.size > 0) {
    activeListeners.forEach((cb) => {
      try {
        cb(code, message);
      } catch {}
    });
  } else {
    bufferedOtp = { code, message };
    bufferedAt = Date.now();
  }
}

function ensureNativeListener() {
  const mod = getNativeModule();
  if (!mod || nativeSubscription) return;
  try {
    nativeSubscription = mod.addListener("onSmsReceived", (event) => {
      dispatchIncomingSms(event?.message || "");
    });
  } catch {
    nativeSubscription = null;
  }
}

// The screens auto-submit whatever this returns, so it must never guess: a template with
// another 4-digit number ("₹1000", "2026") must not fill in that number instead of the code.
export function extractOtpFromSms(message, length = 4) {
  if (!message || typeof message !== "string") return null;
  const d = `(\\d{${length}})`;
  // "OTP is 1234", "OTP: 1234", "verification code 1234"
  const afterKeyword = new RegExp(`\\b(?:otp|code|pin)\\b\\s*(?:is\\b)?\\s*[:\\-]?\\s*${d}\\b`, "i");
  // "1234 is your Lucira OTP", "1234 is the verification code"
  const beforeKeyword = new RegExp(
    `\\b${d}\\b\\s*(?:is\\s+)?(?:your|the)\\b[^.\\n]{0,40}\\b(?:otp|code|pin)\\b`,
    "i"
  );
  const anchored = afterKeyword.exec(message) || beforeKeyword.exec(message);
  if (anchored) return anchored[1];

  // Otherwise accept a standalone number only when it is the only one in the message.
  const standalone = new Set(message.match(new RegExp(`\\b\\d{${length}}\\b`, "g")) || []);
  return standalone.size === 1 ? [...standalone][0] : null;
}

export async function getAndroidAppHash() {
  if (Platform.OS !== "android") return null;

  const mod = getNativeModule();
  if (mod && typeof mod.getAppHashes === "function") {
    try {
      const hashes = mod.getAppHashes();
      if (Array.isArray(hashes) && hashes[0]) return hashes[0];
    } catch {}
  }

  const legacy = getLegacyOtpVerify();
  if (legacy && typeof legacy.getHash === "function") {
    try {
      const hashes = await legacy.getHash();
      if (Array.isArray(hashes) && hashes[0]) return hashes[0];
    } catch {}
  }

  return null;
}

/**
 * Arms Android OTP autofill in either:
 * - "retriever": Zero-tap silent SMS Retriever API (used when backend sends the ##hash## template)
 * - "user_consent": One-tap Google SMS User Consent bottom sheet (used for hash-free SMS templates)
 */
export async function armAndroidSmsListener(mode = activeMode, { force = false } = {}) {
  if (Platform.OS !== "android") return false;
  const resolvedMode = mode === "user_consent" ? "user_consent" : "retriever";
  if (isListening && !force && activeMode === resolvedMode) return true;
  activeMode = resolvedMode;

  const mod = getNativeModule();
  if (mod) {
    ensureNativeListener();
    try {
      const started =
        resolvedMode === "retriever" && typeof mod.startSmsRetrieverAsync === "function"
          ? Boolean(await mod.startSmsRetrieverAsync())
          : Boolean(await mod.startAsync());
      isListening = started;
      return started;
    } catch {
      isListening = false;
      return false;
    }
  }

  // Fallback for existing Android builds that only bundle react-native-otp-verify
  if (resolvedMode === "retriever") {
    const legacy = getLegacyOtpVerify();
    if (legacy && typeof legacy.getOtp === "function") {
      try {
        if (legacyListening && typeof legacy.removeListener === "function") {
          legacy.removeListener();
        }
        await legacy.getOtp();
        legacy.addListener((message) => {
          legacyListening = false;
          dispatchIncomingSms(message);
        });
        legacyListening = true;
        isListening = true;
        return true;
      } catch {
        legacyListening = false;
        isListening = false;
        return false;
      }
    }
  }

  return false;
}

/**
 * Call BEFORE the send-OTP request. Android only catches SMS that arrive after
 * listening starts, and the backend replies only after MSG91's delivery report,
 * so arming after the reply can miss a fast SMS. Guesses the mode from the hash
 * (backend uses the ##hash## template when it gets one) and returns that mode.
 */
export async function armAndroidSmsListenerBeforeSend(hash) {
  if (Platform.OS !== "android") return null;
  const mode = hash ? "retriever" : "user_consent";
  await armAndroidSmsListener(mode, { force: true });
  return mode;
}

/**
 * Call AFTER a successful send-OTP reply. Re-arms only if the backend used a
 * different template than guessed (e.g. MSG91_ANDROID_TEMPLATE_ID not set), so a
 * correctly armed listener is never restarted.
 */
export function syncAndroidSmsListenerMode(armedMode, smsMode) {
  if (Platform.OS !== "android" || !smsMode || smsMode === armedMode) return;
  armAndroidSmsListener(smsMode, { force: true }).catch(() => {});
}

export function stopAndroidSmsListener() {
  isListening = false;
  const mod = getNativeModule();
  if (mod) {
    try {
      mod.stop();
    } catch {}
  }
  if (legacyListening) {
    legacyListening = false;
    const legacy = getLegacyOtpVerify();
    try {
      legacy?.removeListener?.();
    } catch {}
  }
}

export function subscribeAndroidSmsOtp(onOtp) {
  if (Platform.OS !== "android" || typeof onOtp !== "function") {
    return () => {};
  }
  ensureNativeListener();
  activeListeners.add(onOtp);

  // Deliver buffered OTP if it arrived within the last 10 seconds during navigation.
  if (bufferedOtp && Date.now() - bufferedAt < 10_000) {
    const { code, message } = bufferedOtp;
    bufferedOtp = null;
    bufferedAt = 0;
    setTimeout(() => {
      try {
        onOtp(code, message);
      } catch {}
    }, 0);
  } else {
    bufferedOtp = null;
  }

  return () => {
    activeListeners.delete(onOtp);
  };
}

// Backwards-compatible aliases
export const startSmsUserConsent = (opts) => armAndroidSmsListener("user_consent", opts);
export const stopSmsUserConsent = stopAndroidSmsListener;
export const subscribeSmsUserConsent = subscribeAndroidSmsOtp;
