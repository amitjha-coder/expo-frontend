/**
 * Address display helpers shared by checkout cards and the store picker.
 *
 * Store and saved-address records often repeat the locality inside address1
 * ("..., Chembur, Mumbai, Maharashtra - 400071") and then again in city/state/zip,
 * so a naive join prints it twice. These helpers split the street from the
 * locality and drop the repeats.
 */

const LABEL_PREFIX = /^(state|district|city|pin\s*code|pincode|pin)\s*:\s*/i;
const PINCODE = /^\d{6}$/;

const norm = (value) =>
  String(value || "")
    .replace(LABEL_PREFIX, "")
    .replace(/[.\s]+$/, "")
    .trim()
    .toLowerCase();

/**
 * @returns {{ street: string, locality: string }}
 *   street   – building / road / area, without trailing city/state/pin repeats
 *   locality – "City, State 400071" (country omitted when it is India)
 */
export function formatAddressLines(addr) {
  if (!addr) return { street: "", locality: "" };

  const city = addr.city || "";
  const state = addr.province || addr.state || "";
  const zip = String(addr.zip || addr.pincode || "").trim();
  const country = addr.country || "";

  const rawStreet = [addr.address1, addr.address2, addr.address].filter(Boolean).join(", ");

  // Split on commas and spaced dashes ("Maharashtra - 400071"), keep the first copy of each token.
  const seen = new Set();
  const tokens = [];
  rawStreet
    .split(/,|\s+-\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .forEach((part) => {
      const key = norm(part);
      if (!key || seen.has(key)) return;
      seen.add(key);
      tokens.push(part);
    });

  // Drop locality tokens from the end; they are shown on the locality line instead.
  const localityKeys = new Set([city, state, zip, country, "india"].map(norm).filter(Boolean));
  while (tokens.length > 1) {
    const key = norm(tokens[tokens.length - 1]);
    if (localityKeys.has(key) || PINCODE.test(key)) tokens.pop();
    else break;
  }

  const showCountry = country && norm(country) !== "india";
  const cityState = [city, state].filter(Boolean).join(", ");
  const locality = [[cityState, zip].filter(Boolean).join(" "), showCountry ? country : ""]
    .filter(Boolean)
    .join(", ");

  return { street: tokens.join(", "), locality };
}

/**
 * The 10-digit Indian mobile inside a stored phone, or null.
 * Accepts "9004402038", "+919004402038", "09004402038", and "+19967337489"
 * (some saved addresses got a +1 prefix by mistake; the store is India-only, so a
 * +1 followed by a valid Indian mobile is treated as +91).
 */
function indianMobile(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  let local = null;
  if (digits.length === 10) local = digits;
  else if (digits.length === 12 && digits.startsWith("91")) local = digits.slice(2);
  else if (digits.length === 11 && (digits.startsWith("0") || digits.startsWith("1"))) local = digits.slice(1);
  return local && /^[6-9]/.test(local) ? local : null;
}

/** 10 digits for a phone input: "+919967337489" / "+19967337489" → "9967337489". */
export function toTenDigitMobile(phone) {
  const local = indianMobile(phone);
  if (local) return local;
  return String(phone || "").replace(/\D/g, "").slice(-10);
}

/** Phone <TextInput> sanitizer (same rules as the website): digits only, drop a leading 0 / +91, max 10. */
export function cleanPhoneInput(value) {
  let digits = String(value || "").replace(/\D/g, "");
  while (digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length > 10 && digits.startsWith("91")) digits = digits.slice(2);
  return digits.slice(0, 10);
}

/** "+919004402038" / "9004402038" → "+91 90044 02038". Returns "" for empty input. */
export function formatPhone(phone) {
  if (!phone) return "";
  const digits = String(phone).replace(/\D/g, "");
  if (!digits) return "";
  const local = indianMobile(digits);
  if (local) return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+91 ${digits.slice(2)}`; // landline
  return `+${digits}`;
}

/** Digits-only tel: URL for Linking.openURL. */
export function phoneUrl(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  const local = indianMobile(digits);
  return `tel:+${local ? `91${local}` : digits}`;
}

/** Google Maps link (opens the app on Android/iOS when installed, browser otherwise). */
export function directionsUrl(place) {
  if (!place) return "";
  const lat = Number(place.latitude ?? place.lat);
  const lng = Number(place.longitude ?? place.lng ?? place.lon);
  const { street, locality } = formatAddressLines(place);
  const query =
    Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)
      ? `${lat},${lng}`
      : [place.name || place.title, street, locality].filter(Boolean).join(", ");
  if (!query) return "";
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
