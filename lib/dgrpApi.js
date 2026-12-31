import { Platform } from "react-native";

export const DGRP_API_BASE_URL = (
  process.env.EXPO_PUBLIC_DGRP_API_URL ||
  process.env.EXPO_PUBLIC_WEBSITE_BACKEND_URL ||
  "https://webuat.lucirajewelry.com"
).replace(/\/+$/, "");

export const DGRP_MIN_PRICE = 20000;

export const FALLBACK_DGRP_TERMS = [
  "Pay 10% of the order value today to book the selected piece and lock today's gold rate.",
  "Pay the balance within 3 months for gold jewelry or 6 months for diamond jewelry. Each monthly installment includes a 10-day grace period from its due date.",
  "If the gold rate increases, you pay only the locked rate on the gold weight.",
  "If the gold rate falls below your locked rate, you can pre-close (pay the full balance) and get the lower rate. There is no penalty for early pre-closure.",
  "Missed payment (defaulter): if an installment is not paid within the 10-day grace period after its due date, you are marked as a defaulter, the lower-rate benefit will not apply, and the higher of your locked rate or the current gold rate on the day of payment will apply.",
  "Cancellation: Free cancellation within 48 hours of booking. After 48 hours, 10% of the order value is deducted as a cancellation fee and the remaining paid amount will be refunded.",
  "Exchange only (no refund): After plan completion and delivery, DGRP orders are eligible for exchange only; money-back refunds do not apply.",
  "No interest and no processing fee.",
  "The DGRP plan is linked to the selected jewelry product and cannot be modified or transferred unless expressly permitted by Lucira.",
  "Your jewelry and complimentary Silver Diamond Pendant are dispatched or handed over only after the full amount is paid.",
  "The brand reserves the right to change or cancel any order at any stage due to unforeseen circumstances, including natural calamities, COVID-19 or similar pandemic-related events, or other exceptional situations beyond its control.",
];

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

export function addMonthsIST(date, months) {
  const s = new Date(new Date(date).getTime() + IST_OFFSET_MS);
  const y = s.getUTCFullYear();
  const m = s.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const t = Date.UTC(
    y,
    m,
    Math.min(s.getUTCDate(), lastDay),
    s.getUTCHours(),
    s.getUTCMinutes(),
    s.getUTCSeconds(),
    s.getUTCMilliseconds()
  );
  return new Date(t - IST_OFFSET_MS);
}

const ordinal = (n) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);

export function buildInstallmentSchedule(tenureMonths, monthlyEmi, balance, from = new Date()) {
  const n = Number(tenureMonths || 0);
  const total = Math.max(0, Math.round(Number(balance) || 0));
  let emi = Math.round(Number(monthlyEmi) || (n ? total / n : 0));
  if (n && emi * (n - 1) > total) emi = Math.floor(total / n);
  const rows = [];
  for (let i = 1; i <= n; i++) {
    const due = addMonthsIST(from, i);
    const amount = i === n && total ? total - emi * (n - 1) : emi;
    rows.push({ number: i, label: `${ordinal(i)} installment`, dueDate: due, amount });
  }
  return rows;
}

export function formatDgrpDate(d) {
  if (!d) return "";
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function formatInr(value) {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return "0";
  return Math.round(num).toLocaleString("en-IN");
}

/**
 * Determine DGRP eligibility & breakdown from PDP product / variant / price breakup.
 */
export function computeDgrpPlan({
  price = 0,
  productType = "",
  title = "",
  tags = [],
  goldWeight = 0,
  isDiamond = false,
  karat = "",
}) {
  const amount = Math.round(Number(price || 0));
  const typeLower = String(productType || "").toLowerCase();
  const titleLower = String(title || "").toLowerCase();
  const tagsLower = Array.isArray(tags) ? tags.map((t) => String(t).toLowerCase()) : [];

  const isCoin =
    typeLower.includes("coin") ||
    titleLower.includes("gold coin") ||
    titleLower.includes("silver coin") ||
    tagsLower.some((t) => t.includes("gold coin") || t.includes("coin"));
  const isSilverOnly =
    (typeLower.includes("silver") || String(karat || "").toLowerCase().includes("925")) &&
    !titleLower.includes("gold");

  const hasGoldWeight = Number(goldWeight || 0) > 0;
  const eligible = amount >= DGRP_MIN_PRICE && !isCoin && !isSilverOnly && hasGoldWeight;

  const tenureMonths = isDiamond ? 6 : 3;
  const advanceAmount = Math.round(amount * 0.1);
  const balance = Math.max(0, amount - advanceAmount);
  const monthlyEmi = tenureMonths > 0 ? Math.round(balance / tenureMonths) : 0;

  return {
    eligible,
    price: amount,
    tenureMonths,
    advanceAmount,
    balance,
    monthlyEmi,
    isDiamond: Boolean(isDiamond),
  };
}

export async function dgrpFetch(path, { method = "GET", body, token } = {}) {
  const headers = {
    "Content-Type": "application/json",
    "x-platform": "mobile",
    "x-app-os": Platform.OS,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const res = await fetch(`${DGRP_API_BASE_URL}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }

  if (!res.ok) {
    const err = new Error(data?.error || data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const fetchDgrpConfig = () => dgrpFetch("/api/dgrp/config");

export const createDgrpAdvanceOrder = (payload, token) =>
  dgrpFetch("/api/dgrp/create-advance-order", { method: "POST", body: payload, token });

export const verifyDgrpAdvancePayment = (payload, token) =>
  dgrpFetch("/api/dgrp/verify-advance-payment", { method: "POST", body: payload, token });

export const fetchUserDgrpPlans = (token, params = {}) => {
  const query = new URLSearchParams(params).toString();
  return dgrpFetch(`/api/dgrp/user-plans${query ? `?${query}` : ""}`, { token });
};

export const createDgrpInstallmentOrder = (payload, token) =>
  dgrpFetch("/api/dgrp/installment/create-order", { method: "POST", body: payload, token });

export const verifyDgrpInstallmentPayment = (payload, token) =>
  dgrpFetch("/api/dgrp/installment/verify", { method: "POST", body: payload, token });

export const calculateDgrpPreclose = (planId, token) =>
  dgrpFetch("/api/dgrp/preclose/calculate", {
    method: "POST",
    body: { plan_id: planId },
    token,
  });

export const createDgrpPrecloseOrder = (planId, token) =>
  dgrpFetch("/api/dgrp/preclose/create-order", {
    method: "POST",
    body: { plan_id: planId },
    token,
  });

export const verifyDgrpPreclosePayment = (payload, token) =>
  dgrpFetch("/api/dgrp/preclose/verify", { method: "POST", body: payload, token });

/**
 * Fire-and-forget Zoho CRM deal creation when a logged-in customer enters DGRP Step 2.
 */
export async function sendDgrpZohoDeal(payload = {}) {
  try {
    const mobile = String(payload.mobile || "").replace(/\D/g, "").slice(-10);
    if (!mobile) return;
    await fetch(`${DGRP_API_BASE_URL}/api/webhooks/dgrp-zoho-deal`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        dealType: "DGRP",
        source: Platform.OS === "ios" ? "iOS App" : "Android App",
        ...payload,
        mobile,
      }),
    });
  } catch (err) {
    if (__DEV__) console.warn("[DGRP] Zoho deal webhook failed:", err?.message || err);
  }
}

export function buildRazorpayCheckoutHtml(options) {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        body { margin: 0; padding: 0; display: flex; justify-content: center; align-items: center; height: 100vh; background: #FFFFFF; font-family: sans-serif; }
        .loader { border: 4px solid #EFEAE6; border-top: 4px solid #5D423F; border-radius: 50%; width: 40px; height: 40px; animation: spin 1s linear infinite; }
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
      </style>
    </head>
    <body>
      <div class="loader"></div>
      <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
      <script>
        var options = ${JSON.stringify(options)};
        options.handler = function (response) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ event: 'success', data: response }));
        };
        options.modal = {
          ondismiss: function () {
            window.ReactNativeWebView.postMessage(JSON.stringify({ event: 'dismiss' }));
          }
        };
        var rzp1 = new Razorpay(options);
        rzp1.on('payment.failed', function (response) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ event: 'error', data: response.error }));
        });
        rzp1.open();
      </script>
    </body>
    </html>
  `;
}
