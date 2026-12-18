import { useCallback, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useSelector } from "react-redux";
import { extractNumericId, fetchServerProgress } from "./rewardsApi";

/**
 * "Complete my profile" rule — mirrors the website's rewards page
 * (lucirajewelry.com/admin/rewards, EarnRewards component):
 *
 *   required = first_name, date_of_birth, gender, pincode, marital_status
 *              + anniversary_date when marital_status === "Married"
 *   complete = progress flag (server, or the per-customer local cache) AND required fields filled
 *
 * The app also treats a granted reward as complete, so a customer who already got the
 * 500 coins is never asked again. Logged-out users see no prompt (the website PDP shows none).
 */
export const PROFILE_REWARD_COINS = 500;
export const PROFILE_REQUIRED_FIELDS = ["first_name", "date_of_birth", "gender", "pincode", "marital_status"];

// Same key prefix the website uses in localStorage (`lucira_profile_data_<numericId>`).
const CACHE_PREFIX = "lucira_profile_data";

const filled = (v) => !!(v && String(v).trim());

/**
 * Normalizes any date string ("YYYY-MM-DD", "DD-MM-YYYY", or ISO timestamp)
 * into canonical "YYYY-MM-DD" format used by Shopify, WebEngage, and My Profile.
 */
export function normalizeProfileDate(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const datePart = raw.split("T")[0].trim();
  const parts = datePart.split(/[-/]/).map((p) => p.trim());
  if (parts.length === 3) {
    if (parts[0].length === 4 && /^\d{4}$/.test(parts[0])) {
      return `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`;
    }
    if (parts[2].length === 4 && /^\d{4}$/.test(parts[2])) {
      return `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
    }
  }
  return "";
}

export function normalizeGender(value) {
  const v = String(value || "").trim().toLowerCase();
  if (v === "male" || v === "m") return "Male";
  if (v === "female" || v === "f") return "Female";
  if (v === "other" || v === "others") return "Other";
  return "";
}

export function normalizeMaritalStatus(value, isMarriedBool) {
  const v = String(value || "").trim().toLowerCase();
  if (v === "married") return "Married";
  if (v === "unmarried" || v === "single") return "Unmarried";
  if (typeof isMarriedBool === "boolean") {
    return isMarriedBool ? "Married" : "Unmarried";
  }
  return "";
}

export function normalizeProfession(value) {
  const v = String(value || "").trim();
  if (!v) return "";
  const match = ["Homemaker", "Student", "Salaried", "Business", "Other"].find(
    (p) => p.toLowerCase() === v.toLowerCase()
  );
  return match || v;
}

/**
 * Normalizes profile form data from any source (Shopify metafields, step_1 JSON,
 * local cache, or app state) into canonical values matching the app UI controls.
 */
export function normalizeProfileFormData(raw = {}) {
  const src = raw?.step_1 && typeof raw.step_1 === "object" ? raw.step_1 : raw || {};
  const gender = normalizeGender(src.gender);
  const marital_status = normalizeMaritalStatus(src.marital_status, src.is_married);
  const date_of_birth = normalizeProfileDate(src.date_of_birth || src.dob || src.birthday);
  const rawAnniversary = normalizeProfileDate(src.anniversary_date || src.doa || src.anniversary);
  const anniversary_date = marital_status === "Unmarried" ? "" : rawAnniversary;
  const pincode = String(src.pincode || "").trim();
  const profession = normalizeProfession(src.profession);
  const first_name = String(src.first_name || "").trim();
  const last_name = String(src.last_name || "").trim();
  const email = String(src.email || "").trim();
  const mobile_number = String(src.mobile_number || src.phone || "").trim();

  return {
    ...(first_name ? { first_name } : {}),
    ...(last_name ? { last_name } : {}),
    ...(email ? { email } : {}),
    ...(mobile_number ? { mobile_number } : {}),
    gender,
    marital_status,
    date_of_birth,
    anniversary_date,
    pincode,
    profession,
  };
}

/**
 * Merges multiple profile form sources in priority order (later sources fill blanks
 * left by earlier sources, or use mergeProfileForms(primary, fallback) where primary wins).
 */
export function mergeProfileForms(primary = {}, fallback = {}) {
  const a = normalizeProfileFormData(primary);
  const b = normalizeProfileFormData(fallback);
  return {
    first_name: a.first_name || b.first_name || "",
    last_name: a.last_name || b.last_name || "",
    email: a.email || b.email || "",
    mobile_number: a.mobile_number || b.mobile_number || "",
    gender: a.gender || b.gender || "",
    marital_status: a.marital_status || b.marital_status || "",
    date_of_birth: a.date_of_birth || b.date_of_birth || "",
    anniversary_date:
      (a.marital_status || b.marital_status) === "Unmarried"
        ? ""
        : a.anniversary_date || b.anniversary_date || "",
    pincode: a.pincode || b.pincode || "",
    profession: a.profession || b.profession || "",
  };
}

export function isProfileFormComplete(formData = {}) {
  const normalized = normalizeProfileFormData(formData);
  const merged = { ...formData, ...normalized };
  const required = PROFILE_REQUIRED_FIELDS.every((k) => filled(merged[k]));
  const anniversaryOk = merged.marital_status !== "Married" || filled(merged.anniversary_date);
  return required && anniversaryOk;
}

/**
 * Normalises a /api/customer/progress response. The app backend returns
 * { success, data: { profileComplete, rewardGranted, formData } }; the website backend returns
 * { profile_complete, form_data: { step_1 } }. Accept either.
 */
export function normalizeProgress(res) {
  const p = res?.data && typeof res.data === "object" ? res.data : res || {};
  const rawForm = p.formData || p.form_data || res?.form_data || {};
  const unwrapped = rawForm.step_1 && typeof rawForm.step_1 === "object" ? rawForm.step_1 : rawForm;
  const formData = unwrapped && typeof unwrapped === "object" ? normalizeProfileFormData(unwrapped) : {};
  return {
    profileComplete: !!(p.profileComplete ?? p.profile_complete ?? res?.profile_complete),
    rewardGranted: !!(p.rewardGranted ?? p.reward_granted),
    formData,
  };
}

/** Fills name/email/phone from the signed-in customer, as the website does from Shopify. */
export function withUserBasics(formData = {}, user = {}) {
  const normalized = normalizeProfileFormData(formData);
  return {
    ...formData,
    ...normalized,
    first_name: normalized.first_name || formData.first_name || user?.firstName || user?.first_name || "",
    last_name: normalized.last_name || formData.last_name || user?.lastName || user?.last_name || "",
    email: normalized.email || formData.email || user?.email || "",
    mobile_number: normalized.mobile_number || formData.mobile_number || user?.phone || user?.mobile || "",
  };
}

export function isProfileCompleteFromProgress(progress, user) {
  if (!progress) return false;
  if (progress.rewardGranted) return true;
  return progress.profileComplete && isProfileFormComplete(withUserBasics(progress.formData, user));
}

function cacheKey(customerId) {
  const id = extractNumericId(customerId);
  return id ? `${CACHE_PREFIX}_${id}` : null;
}

export async function readProfileCache(customerId) {
  const key = cacheKey(customerId);
  if (!key) return null;
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      const rawForm = parsed.formData?.step_1 || parsed.formData || {};
      return {
        ...parsed,
        formData: normalizeProfileFormData(rawForm),
      };
    }
    return null;
  } catch {
    return null;
  }
}

/** Persist draft or saved form data locally so fields are never lost across reloads. */
export async function saveProfileDraftCache(customerId, formData) {
  const key = cacheKey(customerId);
  if (!key || !formData) return;
  try {
    const prev = (await readProfileCache(customerId)) || {};
    const mergedForm = mergeProfileForms(formData, prev.formData || {});
    await AsyncStorage.setItem(
      key,
      JSON.stringify({
        ...prev,
        formData: mergedForm,
      })
    );
  } catch {}
}

/** Remember completion locally (website keeps `{ profileComplete: true }` in localStorage). */
export async function markProfileCompleteCache(customerId, formData) {
  const key = cacheKey(customerId);
  if (!key) return;
  try {
    const prev = (await readProfileCache(customerId)) || {};
    const mergedForm = formData ? mergeProfileForms(formData, prev.formData || {}) : prev.formData;
    await AsyncStorage.setItem(
      key,
      JSON.stringify({
        ...prev,
        profileComplete: true,
        ...(mergedForm ? { formData: mergedForm } : {}),
      })
    );
  } catch {}
}

/**
 * Whether to show the "Complete my profile" prompt for the signed-in customer.
 * Re-checks on screen focus so the prompt disappears right after the profile is completed.
 * While unknown (loading) the prompt stays hidden, so it never flashes for complete profiles.
 */
export function useProfileCompletion() {
  const user = useSelector((s) => s.auth?.user);
  const token = useSelector((s) => s.auth?.accessToken);
  const customerId = user?.id;
  const [state, setState] = useState({ loading: !!customerId, isComplete: false });

  const load = useCallback(async () => {
    if (!customerId) {
      setState({ loading: false, isComplete: false });
      return;
    }
    const cached = await readProfileCache(customerId);
    if (cached?.profileComplete && isProfileFormComplete(withUserBasics(cached.formData, user))) {
      setState({ loading: false, isComplete: true });
      return;
    }
    const res = await fetchServerProgress(customerId, token);
    if (!res) {
      if (cached?.profileComplete) {
        setState({ loading: false, isComplete: true });
        return;
      }
      // Network/server failure: don't nag — keep the prompt hidden.
      setState({ loading: false, isComplete: false, unknown: true });
      return;
    }
    const progress = normalizeProgress(res);
    const mergedForm = mergeProfileForms(progress.formData, cached?.formData || {});
    const isComplete = isProfileCompleteFromProgress({ ...progress, formData: mergedForm }, user);
    if (isComplete) {
      markProfileCompleteCache(customerId, mergedForm);
    } else if (Object.values(mergedForm).some(Boolean)) {
      saveProfileDraftCache(customerId, mergedForm);
    }
    setState({ loading: false, isComplete });
  }, [customerId, token, user]);

  // Runs on mount, on every focus, and again if the signed-in customer changes.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const isLoggedIn = !!customerId;
  return {
    ...state,
    isLoggedIn,
    showPrompt: isLoggedIn && !state.loading && !state.unknown && !state.isComplete,
  };
}
