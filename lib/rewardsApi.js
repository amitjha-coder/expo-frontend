import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from './api';
import { webengageUpdateProfile } from './webengage';

const PERSONAL_INFO_API = "https://personal-information-api-385594025448.asia-south1.run.app/";
const WEBENGAGE_SYNC_API = "https://complete-my-profile-385594025448.asia-south1.run.app";

const STORAGE_KEY_OCCASIONS = "lucira_occasions_mobile";

// ── Helpers ── //

function toE164(phone) {
  const raw = String(phone || "").trim();
  if (!raw) return "";
  if (raw.startsWith("+")) return raw.replace(/\s|-/g, "");
  const digits = raw.replace(/\D/g, "");
  return digits ? `+91${digits.slice(-10)}` : "";
}

export function extractNumericId(gid = "") {
  if (!gid) return "";
  const p = String(gid).split("/");
  return p[p.length - 1];
}

// ── WebEngage & Cloud Run ── //

export async function syncWebEngageProfile(formData = {}) {
  // 1. Update native WebEngage SDK user attributes immediately on Android & iOS
  webengageUpdateProfile(formData);

  const userId = toE164(formData.mobile_number);
  if (!userId) return;

  const attributes = { we_phone: userId };
  if (formData.first_name) attributes.we_first_name = formData.first_name;
  if (formData.last_name) attributes.we_last_name = formData.last_name;
  if (formData.email) attributes.we_email = formData.email;
  if (formData.date_of_birth) attributes.we_birth_date = formData.date_of_birth;
  if (formData.gender) attributes.we_gender = String(formData.gender).toLowerCase();
  if (formData.marital_status) attributes.marital_status = formData.marital_status;
  if (formData.anniversary_date) attributes.anniversary_date = formData.anniversary_date;
  if (formData.pincode) attributes.pincode = formData.pincode;
  if (formData.profession) attributes.profession = formData.profession;

  try {
    await fetch(WEBENGAGE_SYNC_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, attributes }),
    });
  } catch (e) {
    console.warn("WebEngage profile sync failed:", e);
  }
}

export async function savePersonalInfoCloud(formData = {}, simpleId) {
  if (!simpleId) return;
  try {
    await fetch(PERSONAL_INFO_API, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: simpleId,
        first_name: formData.first_name || "",
        last_name: formData.last_name || "",
        email: formData.email || "",
        phone: formData.mobile_number || "",
        note: `dob:${formData.date_of_birth || ""};gender:${formData.gender || ""};pincode:${formData.pincode || ""};profession:${formData.profession || ""};marital_status:${formData.marital_status || ""};anniversary_date:${formData.anniversary_date || ""}`,
        date_of_birth: formData.date_of_birth || "",
      }),
    });
  } catch (e) {
    console.warn("personal-info save failed:", e);
  }
}

export async function completeProfileReward(formData, customerId, accessToken) {
  const id = extractNumericId(customerId);
  if (!id) return null;
  try {
    // Saves lucira_profile metafields to Shopify, updates local DB, and grants 500 Nector points if newly completed
    const headers = {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    };
    const res = await fetch(`${API_BASE_URL}/api/customer/progress`, {
      method: "POST",
      headers,
      body: JSON.stringify({ customerId: id, formData, profileComplete: true }),
    });
    if (!res.ok) return null;
    return res.json();
  } catch (e) {
    console.warn("Reward complete profile failed", e);
    return null;
  }
}

export async function fetchServerProgress(customerId, accessToken) {
  // Progress is saved under the numeric Shopify id (see completeProfileReward callers),
  // so look it up the same way even when given a gid://shopify/Customer/… id.
  const id = extractNumericId(customerId);
  if (!id) return null;
  try {
    const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
    const res = await fetch(`${API_BASE_URL}/api/customer/progress?customerId=${encodeURIComponent(id)}`, {
      headers,
    });
    if (!res.ok) return null;
    return res.json();
  } catch (e) {
    console.warn("fetchServerProgress failed", e);
    return null;
  }
}

// ── Occasions API ── //

async function readMirror() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY_OCCASIONS);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeMirror(list) {
  try {
    await AsyncStorage.setItem(STORAGE_KEY_OCCASIONS, JSON.stringify(list));
  } catch {}
}

let idCounter = 0;
function localId(prefix = "occ_local") {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter}`;
}

function normalizeOccasionRecord(o) {
  if (!o || typeof o !== "object") return o;
  const id = o.id || o.occasion_id || o.idempotency_key;
  return {
    ...o,
    id,
    occasion_id: o.occasion_id || id,
    relationship_name: o.relationship_name || o.relationshipName || "",
    occasion_name: o.occasion_name || o.occasionName || "",
    occasion_title: o.occasion_title || o.occasionTitle || "",
    event_date: o.event_date || o.eventDate || "",
  };
}

export async function listOccasions(customerId, accessToken) {
  try {
    const id = extractNumericId(customerId);
    const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
    const res = await fetch(`${API_BASE_URL}/api/customer/occasions?customerId=${encodeURIComponent(id || customerId)}`, { headers });
    const json = await res.json();
    const list = (json?.data || [])
      .filter((o) => o?.status !== "deleted")
      .map(normalizeOccasionRecord);
    await writeMirror(list);
    return list;
  } catch {
    const mirror = await readMirror();
    return mirror.filter((o) => o?.status !== "deleted").map(normalizeOccasionRecord);
  }
}

export async function createOccasion(form, customerId, accessToken) {
  const idempotencyKey = localId("idem");
  const payload = {
    customerId: extractNumericId(customerId) || customerId,
    relationship_name: form.relationship_name,
    occasion_name: form.occasion_name,
    occasion_title: (form.occasion_title || "").trim(),
    event_date: form.event_date,
    source: "app",
    idempotency_key: idempotencyKey,
  };

  try {
    const headers = {
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    };
    const res = await fetch(`${API_BASE_URL}/api/customer/occasions`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    const record = normalizeOccasionRecord(json?.data || json);
    
    if (!record?.id) throw new Error("Malformed create response");
    
    const mirror = await readMirror();
    const list = [record, ...mirror.filter((o) => (o.id || o.occasion_id) !== record.id)];
    await writeMirror(list);
    return record;
  } catch (err) {
    const record = normalizeOccasionRecord({ ...payload, occasion_id: idempotencyKey, _pending: true });
    const mirror = await readMirror();
    const list = [record, ...mirror];
    await writeMirror(list);
    return record;
  }
}

export async function deleteOccasion(occasionId, customerId, accessToken) {
  try {
    const headers = {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    };
    const res = await fetch(`${API_BASE_URL}/api/customer/occasions/${occasionId}?customerId=${customerId}`, {
      method: "DELETE",
      headers,
    });
    
    const mirror = await readMirror();
    const list = mirror.filter((o) => (o.id || o.occasion_id) !== occasionId);
    await writeMirror(list);
    
    if (!res.ok) throw new Error("Delete failed");
    return true;
  } catch (err) {
    const mirror = await readMirror();
    const list = mirror.map((o) => (o.id || o.occasion_id) === occasionId ? { ...o, status: "deleted", _pending: true } : o);
    await writeMirror(list);
    throw err;
  }
}

export function daysUntilNextOccurrence(iso) {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  if (!m || !d) return Number.POSITIVE_INFINITY;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let next = new Date(today.getFullYear(), m - 1, d);
  if (next < today) next = new Date(today.getFullYear() + 1, m - 1, d);
  return Math.round((next - today) / 86400000);
}

export function sortOccasions(list = []) {
  return [...list].sort((a, b) => {
    const da = daysUntilNextOccurrence(a.eventDate || a.event_date);
    const db = daysUntilNextOccurrence(b.eventDate || b.event_date);
    if (da !== db) return da - db;
    return String(b.createdAt || b.created_at || "").localeCompare(String(a.createdAt || a.created_at || ""));
  });
}
