/**
 * Shared phone / email validation for login, register (screen + bottom sheet) and
 * the address form. `get…Error` returns the message to show under the field, or ""
 * when the value is valid.
 */

export const MOBILE_LENGTH = 10;
export const EMAIL_MAX_LENGTH = 254;

const digitsOf = (value) => String(value ?? "").replace(/\D/g, "");

/** Indian mobile: 10 digits, starts with 6–9, not one repeated digit (0000000000). */
export function getMobileError(mobile, { required = true } = {}) {
  const digits = digitsOf(mobile);
  if (!digits) return required ? "Mobile number is required" : "";
  if (digits.length < MOBILE_LENGTH) {
    const left = MOBILE_LENGTH - digits.length;
    return `Enter all 10 digits (${left} more)`;
  }
  if (digits.length > MOBILE_LENGTH) return "Mobile number must be 10 digits";
  if (!/^[6-9]/.test(digits)) return "Mobile number should start with 6, 7, 8 or 9";
  if (/^(\d)\1{9}$/.test(digits)) return "Enter a valid mobile number";
  return "";
}

export const isValidMobile = (mobile) => !getMobileError(mobile);

// Local part: RFC 5322 "atext" characters; domain: labels of letters/digits/hyphens
// (not starting or ending with a hyphen) and a 2+ letter top-level domain.
const EMAIL_RE =
  /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/;

export function getEmailError(email, { required = false } = {}) {
  const value = String(email ?? "").trim();
  if (!value) return required ? "Email is required" : "";
  if (/\s/.test(value)) return "Email can't contain spaces";
  if (!value.includes("@")) return "Email must include @";
  if ((value.match(/@/g) || []).length > 1) return "Email can only have one @";
  if (value.length > EMAIL_MAX_LENGTH) return "Email is too long";
  const [local, domain] = value.split("@");
  if (!local) return "Add the part before @";
  if (!domain || !domain.includes(".")) return "Add a domain after @, like gmail.com";
  if (local.length > 64 || !EMAIL_RE.test(value)) return "Enter a valid email, like name@example.com";
  return "";
}

export const isValidEmail = (email) => !getEmailError(email, { required: true });

/** Email <TextInput> sanitizer: emails never contain spaces. */
export const cleanEmailInput = (text) => String(text ?? "").replace(/\s/g, "");
