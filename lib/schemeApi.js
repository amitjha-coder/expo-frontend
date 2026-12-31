// Vault of Dreams installments. Paid through the website backend, like DGRP, so app and website
// share one set of rules (due date, 7-day grace, no double payment, OrnaVerse receipt).
import { addMonthsIST, dgrpFetch } from "@/lib/dgrpApi";

const IST_OFFSET_MS = 330 * 60 * 1000;

// Keep in step with GRACE_DAYS in the website backend (lib/schemeInstallments.js).
export const SCHEME_GRACE_DAYS = 7;

export const fetchSchemeInstallmentStatus = (enrollmentId, token) =>
  dgrpFetch(`/api/schemes/installment/status?enrollment_id=${encodeURIComponent(enrollmentId)}`, { token });

export const createSchemeInstallmentOrder = (payload, token) =>
  dgrpFetch("/api/schemes/installment/create-order", { method: "POST", body: payload, token });

export const verifySchemeInstallment = (payload, token) =>
  dgrpFetch("/api/schemes/installment/verify", { method: "POST", body: payload, token });

// "YYYY-MM-DD" in India. OrnaVerse dates without a zone are UTC.
export function istDay(value) {
  if (!value) return "";
  const raw = value instanceof Date ? value.toISOString() : String(value);
  const d = new Date(/(Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : `${raw}Z`);
  return Number.isNaN(d.getTime()) ? "" : new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export const addDays = (day, n) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function formatDay(day) {
  if (!day) return "—";
  const [y, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

// The days an installment can be paid on time: "1 Mar to 8 Mar 2027".
export function payWindow(day) {
  if (!day) return "—";
  const end = addDays(day, SCHEME_GRACE_DAYS);
  const start = formatDay(day);
  return `${day.slice(0, 4) === end.slice(0, 4) ? start.slice(0, -5) : start} to ${formatDay(end)}`;
}

// Due dates clamp to the month's last day: 29 Dec → 29 Jan → 28 Feb → 29 Mar.
// Plain setMonth skipped February and gave two installments in March.
export function buildSchemeMonths(start, tenure, amount) {
  return Array.from({ length: tenure }, (_, i) => {
    const due = addMonthsIST(start, i);
    return { month_id: Number(istDay(due).slice(5, 7)), month_amount: amount, due_date: due.toISOString() };
  });
}

// status: paid | due (payable now) | overdue (payable, past grace) | waiting (earlier month first) | upcoming
export function schemeSummary(scheme, today = istDay(new Date())) {
  const months = [...(scheme?.scheme_monthly_details || [])]
    .map((m) => ({ ...m, day: istDay(m.due_date) }))
    .sort((a, b) => a.day.localeCompare(b.day));
  const firstUnpaid = months.findIndex((m) => !m.payment_made);
  const rows = months.map((m, i) => {
    let status = "upcoming";
    if (m.payment_made) status = "paid";
    else if (m.day && m.day <= today) {
      const late = today > addDays(m.day, SCHEME_GRACE_DAYS);
      status = i !== firstUnpaid ? "waiting" : late ? "overdue" : "due";
    }
    return { ...m, number: i + 1, status, isNext: i === firstUnpaid };
  });
  const sum = (list) => list.reduce((t, r) => t + Number(r.month_amount || 0), 0);
  const paid = rows.filter((r) => r.status === "paid");
  return {
    rows,
    total: rows.length,
    paidCount: paid.length,
    paidAmount: sum(paid),
    pendingAmount: sum(rows) - sum(paid),
    next: rows.find((r) => r.isNext) || null,
  };
}
