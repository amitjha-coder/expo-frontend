const DAYS_OF_WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function getISTParts(now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).formatToParts(now);
    const bag = {};
    for (const { type, value } of parts) bag[type] = value;
    return {
      year: Number(bag.year),
      month: Number(bag.month) - 1,
      day: Number(bag.day),
      hour: Number(bag.hour) % 24,
      minute: Number(bag.minute),
      second: Number(bag.second),
    };
  } catch {
    return {
      year: now.getFullYear(),
      month: now.getMonth(),
      day: now.getDate(),
      hour: now.getHours(),
      minute: now.getMinutes(),
      second: now.getSeconds(),
    };
  }
}

function addDaysUTC(parts, days) {
  const d = new Date(Date.UTC(parts.year, parts.month, parts.day));
  if (d.getUTCDay() === 0) {
    d.setUTCDate(d.getUTCDate() + 1);
  }
  d.setUTCDate(d.getUTCDate() + Math.max(0, Math.trunc(days) || 0));
  if (d.getUTCDay() === 0) {
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return d;
}

export const DEFAULT_MTO_LEAD_DAYS = 12;
export const MTO_BUFFER_DAYS = 3;

export function parseLeadTimeDays(leadTime) {
  const parsed = parseInt(leadTime, 10);
  return !Number.isNaN(parsed) && parsed > 0 ? parsed : DEFAULT_MTO_LEAD_DAYS;
}

export function resolveMtoDispatchDays(leadTime) {
  return parseLeadTimeDays(leadTime) + MTO_BUFFER_DAYS;
}

/**
 * Single source of truth for In-Stock (24-hr: 12 PM IST cutoff, 0/1 days, Sunday excluded)
 * and Made-to-Order ((product `lead_time` metafield || 12) + 3 buffer days, Sunday excluded) dispatch wording.
 */
export function getDispatchInfo({ inStock = false, leadTime = DEFAULT_MTO_LEAD_DAYS, now = new Date() } = {}) {
  const parts = getISTParts(now);
  const cutoffSeconds = 12 * 3600;
  const nowSeconds = parts.hour * 3600 + parts.minute * 60 + parts.second;
  const afterCutoff = nowSeconds >= cutoffSeconds;

  if (inStock) {
    const baseOffset = afterCutoff ? 1 : 0;
    const dispatchDate = addDaysUTC(parts, baseOffset);
    const todayUTC = Date.UTC(parts.year, parts.month, parts.day);
    const daysDiff = Math.round((dispatchDate.getTime() - todayUTC) / 86400000);
    const dayName = DAYS_OF_WEEK[dispatchDate.getUTCDay()];

    let headline;
    if (daysDiff === 0) {
      headline = "Ready to Dispatch Today";
    } else if (daysDiff === 1) {
      headline = "Ready to Dispatch Tomorrow";
    } else {
      headline = `Dispatches on ${dayName}`;
    }

    return {
      inStock: true,
      date: dispatchDate,
      headline,
      shortText: headline,
      pdpText: daysDiff <= 1 ? `In stock. ${headline}` : `In Stock • ${headline}`,
    };
  }

  const totalDays = resolveMtoDispatchDays(leadTime);
  const dispatchDate = addDaysUTC(parts, totalDays);
  const shortMonth = MONTHS_SHORT[dispatchDate.getUTCMonth()];
  const longMonth = MONTHS_LONG[dispatchDate.getUTCMonth()];
  const d = dispatchDate.getUTCDate();
  const y = dispatchDate.getUTCFullYear();

  const text = `Dispatch by ${shortMonth} ${d}, ${y}`;
  return {
    inStock: false,
    date: dispatchDate,
    headline: text,
    shortText: text,
    pdpText: `Free dispatch by ${longMonth} ${d}, ${y}`,
  };
}

export function getCartItemLeadTime(item) {
  const variant = item?.merchandise || item?.variant || {};
  const product = variant?.product || item?.product || {};
  return (
    item?.leadTime ??
    product?.leadTime ??
    product?.metafields?.lead_time ??
    product?.productMetafields?.lead_time ??
    variant?.metafields?.lead_time ??
    null
  );
}

export function formatShippingDateValue({ inStock = false, leadTime = null, now = new Date() } = {}) {
  const { date } = getDispatchInfo({ inStock: Boolean(inStock), leadTime, now });
  const d = String(date.getUTCDate()).padStart(2, "0");
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const y = date.getUTCFullYear();
  return `${d}/${m}/${y}`;
}

export function isCartItemInStock(item) {
  const variant = item?.merchandise || item?.variant || {};
  const product = variant?.product || item?.product || {};
  const stockValue = item?.inStock ?? variant?.inStock ?? product?.inStock ?? variant?.availableForSale;
  return stockValue === true || stockValue === "true" || stockValue === 1 || stockValue === "1";
}

export function getCartItemDispatchText(item) {
  const isInsurance = String(item?.merchandise?.id || item?.variantId || "").includes("47709366026458");
  if (isInsurance) return "Instant Activation";

  const inStock = isCartItemInStock(item);
  const leadTime = getCartItemLeadTime(item);
  const info = getDispatchInfo({ inStock, leadTime });
  return inStock ? info.shortText : info.pdpText;
}

export function getOrderDispatchFields({ inStock = false, leadTime = null, now = new Date() } = {}) {
  const isRTS = Boolean(inStock);
  const normalizedLead = parseLeadTimeDays(leadTime);
  const info = getDispatchInfo({ inStock: isRTS, leadTime: normalizedLead, now });
  return {
    orderStatus: isRTS ? "RTS" : "MTO",
    shippingDate: formatShippingDateValue({ inStock: isRTS, leadTime: normalizedLead, now }),
    estDelivery: info.pdpText,
    leadTime: normalizedLead,
  };
}
