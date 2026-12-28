import { NativeModules, Platform, TurboModuleRegistry } from "react-native";

/*
 * WebEngage for the app, mirroring the website.
 *
 * The website does not call WebEngage from its own code: GTM (GTM-MKZBJB8M) does it.
 *   - Tag 317 loads the global web SDK and calls webengage.init("11b56595a").
 *   - Tag 318 fires on dataLayer events and calls webengage.track(<dataLayer event
 *     name>, <one dataLayer key>), e.g. productView -> `products`, viewCart -> `cart`.
 *     On login / signup / logout, when the payload has `mobile` (E.164), it first
 *     calls webengage.user.login(mobile) and sets we_email, user_id, we_phone,
 *     first_name, last_name, whatsappOptIn, emailOptIn.
 * lib/analytics.js builds the same payloads and calls trackWebEngage() with them.
 *
 * Native setup is in app.config.js (webengage-expo plugin). The SDK is native, so
 * nothing here runs in Expo Go or on web: every call is a silent no-op there.
 */

let webengageInstance = null;
let lastLoggedInCuid = null;

function isNativeSdkLinked() {
  if (Platform.OS !== "android" && Platform.OS !== "ios") return false;
  try {
    if (NativeModules?.WEGWebEngageBridge) return true;
    return Boolean(TurboModuleRegistry?.get?.("WEGWebEngageBridge"));
  } catch (_e) {
    return false;
  }
}

export function getWebEngage() {
  if (webengageInstance) return webengageInstance;
  if (!isNativeSdkLinked()) return null;

  try {
    const mod = require("react-native-webengage");
    const WebEngage = mod?.default || mod;
    webengageInstance = typeof WebEngage === "function" ? new WebEngage() : WebEngage;
    if (typeof webengageInstance?.track !== "function") {
      webengageInstance = null;
    } else {
      try {
        webengageInstance.initialize?.();
      } catch (_initErr) {}
    }
  } catch (err) {
    webengageInstance = null;
    if (__DEV__) console.log("[WebEngage] SDK not available:", err?.message);
  }
  return webengageInstance;
}

export const isWebEngageAvailable = () => Boolean(getWebEngage());

/* ------------------------------------------------------------------ */
/* Identity helpers (same rules as the website)                        */
/* ------------------------------------------------------------------ */

/**
 * Port of the website's toE164 (lucira-frontend/src/lib/phone.js). The WebEngage
 * user ID (CUID) on the website is this value, so app and website users with the
 * same phone become one WebEngage profile. Returns "" for invalid numbers.
 */
export function toE164(phone) {
  if (!phone) return "";
  const str = String(phone).trim();
  if (!str) return "";

  if (str.startsWith("+") && !str.startsWith("+91") && !str.startsWith("+0")) {
    const clean = str.replace(/[^\d]/g, "");
    if (clean.length >= 8 && clean.length <= 15) return `+${clean}`;
  }

  let digits = str.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  while (digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length > 10 && digits.startsWith("91")) {
    digits = digits.slice(2);
    while (digits.startsWith("0")) digits = digits.slice(1);
  }
  if (/^[6-9]\d{9}$/.test(digits)) return `+91${digits}`;

  const allDigits = str.replace(/\D/g, "");
  if (str.startsWith("+") && allDigits.length >= 10 && allDigits.length <= 15 && !allDigits.startsWith("0")) {
    return `+${allDigits}`;
  }
  return "";
}

/** Kept for older imports. */
export const toE164Phone = toE164;

/** Website gtm.js sanitizeEmail: drops placeholder emails made from phone numbers. */
export function sanitizeEmail(email) {
  if (!email || typeof email !== "string") return "";
  const trimmed = email.trim();
  if (/^\+?\d{7,15}@(gmail\.com|lucirajewelry\.com)$/i.test(trimmed)) return "";
  return trimmed;
}

/** Website gtm.js normalizeUserPayload (login / signup / logout `user` object). */
export function normalizeUserPayload(userData = {}) {
  const canonicalPhone = toE164(userData.mobile || userData.phone);
  const cleanEmail = userData.email !== undefined ? sanitizeEmail(userData.email) : undefined;
  return {
    ...userData,
    ...(cleanEmail !== undefined ? { email: cleanEmail } : {}),
    ...(canonicalPhone ? { mobile: canonicalPhone, phone: canonicalPhone, cuid: canonicalPhone } : {}),
  };
}

/* ------------------------------------------------------------------ */
/* Attribute cleaning (WebEngage limits)                               */
/* ------------------------------------------------------------------ */

const MAX_KEY = 49; // names must be < 50 chars
const MAX_STRING = 999; // values must be < 1000 chars

function cleanValue(val, depth = 0) {
  if (val === undefined || val === null) return undefined;
  if (typeof val === "string") return val.slice(0, MAX_STRING);
  if (typeof val === "number") return Number.isFinite(val) ? val : undefined;
  if (typeof val === "boolean") return val;
  if (val instanceof Date) return val;
  if (depth > 4) return undefined;
  if (Array.isArray(val)) {
    return val.map((v) => cleanValue(v, depth + 1)).filter((v) => v !== undefined);
  }
  if (typeof val === "object") return cleanAttributes(val, depth + 1);
  return undefined;
}

function cleanAttributes(attrs = {}, depth = 0) {
  const clean = {};
  for (const [rawKey, rawVal] of Object.entries(attrs || {})) {
    const key = String(rawKey).slice(0, MAX_KEY);
    if (!key || key.startsWith("we_")) continue; // we_ is reserved and ignored by WebEngage
    const val = cleanValue(rawVal, depth);
    if (val !== undefined) clean[key] = val;
  }
  return clean;
}

/* ------------------------------------------------------------------ */
/* Users                                                               */
/* ------------------------------------------------------------------ */

/**
 * Log the user in to WebEngage exactly like GTM tag 318 does on the website:
 * CUID = E.164 mobile. Users without a valid phone stay anonymous (the website
 * never logs in by customer id, so doing that here would split the profile).
 * Safe to call repeatedly: login() is only sent when the CUID changes.
 * @param {object} user - { phone | mobile | mobileNumber, email, firstName | first_name, lastName | last_name }
 */
export function webengageLogin(user = {}) {
  const we = getWebEngage();
  if (!we?.user || !user) return;
  try {
    const cuid = toE164(user.mobile || user.phone || user.mobileNumber || user.cuid);
    if (!cuid) return;

    if (lastLoggedInCuid !== cuid) {
      we.user.login(cuid);
      lastLoggedInCuid = cuid;
    }

    const email = sanitizeEmail(user.email);
    const firstName = String(user.firstName || user.first_name || "").trim();
    const lastName = String(user.lastName || user.last_name || "").trim();

    // System attributes (website: we_email / we_phone).
    if (email) we.user.setEmail(email);
    we.user.setPhone(cuid);
    if (firstName) we.user.setFirstName(firstName);
    if (lastName) we.user.setLastName(lastName);

    // Custom attributes the website's GTM tag sets on every login.
    we.user.setAttribute("user_id", cuid);
    if (firstName) we.user.setAttribute("first_name", firstName);
    if (lastName) we.user.setAttribute("last_name", lastName);
    we.user.setAttribute("whatsappOptIn", true);
    we.user.setAttribute("emailOptIn", true);
  } catch (err) {
    if (__DEV__) console.warn("[WebEngage] user.login failed:", err?.message);
  }
}

export function webengageLogout() {
  const we = getWebEngage();
  if (!we?.user) return;
  try {
    we.user.logout();
  } catch (err) {
    if (__DEV__) console.warn("[WebEngage] user.logout failed:", err?.message);
  }
  lastLoggedInCuid = null;
}

/** Website sends postal_number (from the user_pincode cookie) as a user attribute. */
export function setWebEngagePincode(pincode) {
  const we = getWebEngage();
  const value = String(pincode || "").trim();
  if (!we?.user || !value) return;
  try {
    we.user.setAttribute("postal_number", value);
  } catch (_e) {}
}

/**
 * Syncs profile attributes (birthday, gender, marital status, anniversary, pincode,
 * profession, name, email) directly to the native WebEngage Android/iOS SDK.
 */
export function webengageUpdateProfile(formData = {}) {
  const we = getWebEngage();
  if (!we?.user || !formData) return;
  try {
    const cuid = toE164(formData.mobile_number || formData.phone || formData.mobile);
    if (cuid) {
      if (lastLoggedInCuid !== cuid) {
        we.user.login(cuid);
        lastLoggedInCuid = cuid;
      }
      we.user.setPhone(cuid);
    }

    const firstName = String(formData.first_name || formData.firstName || "").trim();
    const lastName = String(formData.last_name || formData.lastName || "").trim();
    const email = sanitizeEmail(formData.email);
    const dob = String(formData.date_of_birth || formData.dob || "").trim();
    const gender = String(formData.gender || "").trim().toLowerCase();
    const maritalStatus = String(formData.marital_status || "").trim();
    const anniversary = String(formData.anniversary_date || formData.doa || "").trim();
    const pincode = String(formData.pincode || "").trim();
    const profession = String(formData.profession || "").trim();

    if (firstName) {
      we.user.setFirstName(firstName);
      we.user.setAttribute("first_name", firstName);
    }
    if (lastName) {
      we.user.setLastName(lastName);
      we.user.setAttribute("last_name", lastName);
    }
    if (email) we.user.setEmail(email);
    if (dob && /^\d{4}-\d{2}-\d{2}$/.test(dob)) {
      we.user.setBirthDateString?.(dob);
    }
    if (gender === "male" || gender === "female" || gender === "other") {
      we.user.setGender?.(gender);
    }
    if (maritalStatus) we.user.setAttribute("marital_status", maritalStatus);
    if (anniversary) we.user.setAttribute("anniversary_date", anniversary);
    if (pincode) {
      we.user.setAttribute("pincode", pincode);
      we.user.setAttribute("postal_number", pincode);
    }
    if (profession) we.user.setAttribute("profession", profession);
  } catch (err) {
    if (__DEV__) console.warn("[WebEngage] user profile update failed:", err?.message);
  }
}

/* ------------------------------------------------------------------ */
/* Events and screens                                                  */
/* ------------------------------------------------------------------ */

// Device platform on every app event, so campaigns and reports can split iOS /
// Android. Same key as the website's Shopify-style events (Source: "Website").
const APP_PLATFORM = Platform.OS === "ios" ? "iOS" : "Android";
const WE_DEBUG =
  __DEV__ ||
  String(process.env.EXPO_PUBLIC_WEBENGAGE_DEBUG || "").trim().toLowerCase() === "true";

/**
 * webengage.track(eventName, attributes). Pass the website's dataLayer object for
 * the event unchanged (see lib/analytics.js) so attribute keys match the website.
 * Adds Source ("iOS" / "Android") unless the event already has a source key.
 */
export function trackWebEngage(eventName, attributes = {}) {
  if (!eventName) return;
  const name = String(eventName).slice(0, MAX_KEY);
  if (name.startsWith("we_")) return;
  const clean = cleanAttributes(attributes);
  if (!Object.keys(clean).some((k) => k.toLowerCase() === "source")) {
    clean.Source = APP_PLATFORM;
  }
  if (WE_DEBUG) console.log(`[WebEngage track] ${name}`, clean);

  const we = getWebEngage();
  if (!we) return;
  try {
    we.track(name, clean);
  } catch (err) {
    if (WE_DEBUG) console.warn(`[WebEngage] track("${name}") failed:`, err?.message);
  }
}

/**
 * webengage.screen(): tells WebEngage which screen is open, so in-app messages can
 * target screens. Called on every route change from app/_layout.jsx.
 */
export function trackWebEngageScreen(screenName, data) {
  const we = getWebEngage();
  if (!we || !screenName) return;
  try {
    const name = String(screenName).slice(0, MAX_STRING);
    const cleaned = data && Object.keys(data).length ? cleanAttributes(data) : null;
    if (WE_DEBUG) console.log(`[WebEngage screen] ${name}`, cleaned || {});
    if (cleaned) we.screen(name, cleaned);
    else we.screen(name);
  } catch (err) {
    if (WE_DEBUG) console.warn("[WebEngage] screen failed:", err?.message);
  }
}
