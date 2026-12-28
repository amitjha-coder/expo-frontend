/**
 * Shared order status & 10-stage milestone resolver matching lucira-website
 * (`src/lib/order-status.js` + `/admin/orders/[id]`).
 */

export const ORDER_STAGES = [
  "Order Confirmed",
  "Processing",
  "Manufacturing",
  "Quality Control",
  "Certification",
  "Invoice",
  "Dispatch",
  "In Transit",
  "Out For Delivery",
  "Delivered",
];

export const REVERSE_STAGES = [
  "Pickup Requested",
  "Out For Pickup",
  "Picked up",
  "Returned",
];

const DAY_MS = 86400000;

function isDeliveredText(val) {
  const s = String(val || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!s) return false;
  if (/undeliver|notdeliver|deliveryfail|faileddeliver|deliveryattempt|attempteddeliver|outfordeliver|rto/.test(s)) return false;
  return s === "delivered" || s.startsWith("delivered") || s.startsWith("shipmentdelivered") || s.includes("successfullydelivered");
}

export function parseFlexibleDate(val) {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  const s = String(val).trim();
  if (s.includes("/")) {
    const parts = s.split("/");
    if (parts.length === 3) {
      const d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
      if (!isNaN(d.getTime())) return d;
    }
  }
  // Normalize "YYYY-MM-DD HH:MM:SS" (ClickPost timestamps) for iOS / Hermes compatibility
  const normalized = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}(:\d{2})?$/.test(s) ? s.replace(/\s+/, "T") : s;
  const d = new Date(normalized);
  return isNaN(d.getTime()) ? null : d;
}

function getLineItems(order) {
  const rawItems = order?.lineItems || order?.line_items || [];
  if (Array.isArray(rawItems)) return rawItems;
  if (rawItems?.edges) return rawItems.edges.map((e) => e.node);
  return [];
}

function getItemPropsMap(item) {
  const rawProps = item?.properties || item?.customAttributes || [];
  if (Array.isArray(rawProps)) {
    return rawProps.reduce((acc, p) => ({ ...acc, [p.key || p.name]: p.value }), {});
  }
  return rawProps && typeof rawProps === "object" ? rawProps : {};
}

function isItemInStock(item) {
  const props = getItemPropsMap(item);
  const title = (item.title || item.name || "").toLowerCase();
  const sku = (item.sku || "").toLowerCase();
  const isIns = item.isInsurance || title.includes("insurance") || sku.includes("ins");
  const orderStatus = (item.orderStatus || props["Order Status"] || props["_Order Status"] || "").toUpperCase();
  const isBYJ = Boolean(props["_byj_preview"]);
  return isIns || (!isBYJ && (orderStatus === "RTS" || item.inStock === true || item.inStock === "true"));
}

export function isOrderCancelled(order) {
  if (!order) return false;
  if (order.cancelledAt || order.cancelled_at || order.canceledAt || order.cancelReason || order.cancel_reason) {
    return true;
  }
  // If backend explicitly tells us Shopify cancelledAt is null, ignore stale courier AWB "Cancelled" strings
  if ("cancelledAt" in order || "canceledAt" in order || "cancelled_at" in order) {
    return false;
  }
  const fStatus = String(order.fulfillmentStatus || order.fulfillment_status || "").toUpperCase();
  if (fStatus === "CANCELLED" || fStatus === "CANCELED") return true;
  const s = String(order.status || "").trim().toUpperCase();
  return s === "CANCELLED" || s === "CANCELED";
}

export function getClickpostTrackingUrl(waybill, cpId, isReverse = false, ref = null) {
  const path = isReverse ? "/en/reverse" : "/en";
  const cpParam = cpId ? `&cp_id=${encodeURIComponent(cpId)}` : "";
  if (waybill) {
    return `https://lucirajewelry.clickpost.in${path}?waybill=${encodeURIComponent(waybill)}&source=dashboard${cpParam}`;
  }
  if (ref) {
    return `https://lucirajewelry.clickpost.in${path}?order_id=${encodeURIComponent(ref)}&source=dashboard${cpParam}`;
  }
  return "";
}

export function extractTargetDispatchDate(order) {
  if (!order) return null;
  if (order.targetDispatchDate) {
    const d = parseFlexibleDate(order.targetDispatchDate);
    if (d) return d;
  }
  if (order.mtoDispatchDate) {
    const d = parseFlexibleDate(order.mtoDispatchDate);
    if (d) return d;
  }

  let mtoDispatchDate = null;
  let inStockDispatchDate = null;

  for (const item of getLineItems(order)) {
    const props = getItemPropsMap(item);
    let shipDateStr = item.shippingDate || null;
    if (!shipDateStr) {
      for (const [k, v] of Object.entries(props)) {
        const normK = k.toLowerCase().replace(/[^a-z]/g, "");
        if (normK.includes("shippingdate") || normK.includes("dispatchdate")) {
          shipDateStr = v;
          break;
        }
      }
    }

    if (shipDateStr) {
      const parsed = parseFlexibleDate(shipDateStr);
      if (parsed) {
        const title = (item.title || item.name || "").toLowerCase();
        const sku = (item.sku || "").toLowerCase();
        const isIns = item.isInsurance || title.includes("insurance") || sku.includes("ins");
        const orderStatus = (item.orderStatus || props["Order Status"] || props["_Order Status"] || "").toUpperCase();
        const isInStockItem = isIns || orderStatus === "RTS" || item.inStock === true || item.inStock === "true";
        if (isInStockItem) {
          if (!inStockDispatchDate || parsed > inStockDispatchDate) inStockDispatchDate = parsed;
        } else {
          if (!mtoDispatchDate || parsed > mtoDispatchDate) mtoDispatchDate = parsed;
        }
      }
    }
  }

  return mtoDispatchDate || inStockDispatchDate || null;
}

/**
 * ClickPost courier milestone scan dates keyed to 10-stage indices:
 * 6 = Dispatch, 7 = In Transit, 8 = Out For Delivery, 9 = Delivered.
 */
function extractClickpostScanDates(clickpostData) {
  const rawDates = { 5: null, 6: null, 7: null, 8: null };
  const scans = clickpostData?.tracking?.scans || [];

  for (const scan of scans) {
    const bucket = scan.clickpost_status_bucket;
    const desc = (scan.clickpost_status_description || scan.status || scan.remark || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    const t = parseFlexibleDate(scan.timestamp);
    if (!t) continue;

    if (Number(bucket) === 6 || isDeliveredText(desc)) {
      if (!rawDates[8] || t > rawDates[8]) rawDates[8] = t;
    } else if (Number(bucket) === 4 || desc.includes("outfordelivery") || desc.includes("outfordeliver")) {
      if (!rawDates[7] || t > rawDates[7]) rawDates[7] = t;
    } else if (
      Number(bucket) === 3 ||
      desc.includes("intransit") ||
      desc.includes("transit") ||
      desc.includes("reachedhub") ||
      desc.includes("departed")
    ) {
      if (!rawDates[6] || t > rawDates[6]) rawDates[6] = t;
    } else if (
      Number(bucket) === 2 ||
      desc.includes("pickedup") ||
      desc.includes("dispatched") ||
      desc.includes("pickupdone") ||
      desc.includes("manifested") ||
      desc.includes("inward")
    ) {
      if (!rawDates[5] || t < rawDates[5]) rawDates[5] = t;
    }
  }

  const latest = clickpostData?.tracking?.latest_status;
  if (latest?.timestamp) {
    const lt = parseFlexibleDate(latest.timestamp);
    if (lt) {
      const b = latest.clickpost_status_bucket;
      const d = (latest.clickpost_status_description || latest.status || "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
      if (Number(b) === 6 || isDeliveredText(d)) {
        if (!rawDates[8]) rawDates[8] = lt;
      } else if (Number(b) === 4 || d.includes("outfordelivery")) {
        if (!rawDates[7]) rawDates[7] = lt;
      } else if (Number(b) === 3 || d.includes("intransit") || d.includes("transit")) {
        if (!rawDates[6]) rawDates[6] = lt;
      } else if (Number(b) === 2 || d.includes("pickedup") || d.includes("dispatched") || d.includes("pickupdone")) {
        if (!rawDates[5]) rawDates[5] = lt;
      }
    }
  }

  const pickupDate = clickpostData?.tracking?.additional?.pickup_date;
  if (!rawDates[5] && pickupDate) {
    const pt = parseFlexibleDate(pickupDate);
    if (pt) rawDates[5] = pt;
  }

  return {
    6: rawDates[5], // Dispatch
    7: rawDates[6], // In Transit
    8: rawDates[7], // Out For Delivery
    9: rawDates[8], // Delivered
  };
}

function extractReverseTimeline(clickpostData, cpBucket, cpDesc) {
  const reverseStageDates = { 0: null, 1: null, 2: null, 3: null };
  const scans = clickpostData?.tracking?.scans || [];
  for (const scan of scans) {
    const desc = (scan.clickpost_status_description || scan.status || scan.remark || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    const t = scan.timestamp ? new Date(scan.timestamp) : null;
    if (!t || isNaN(t.getTime())) continue;

    if (desc.includes("returned") || (desc.includes("deliver") && !desc.includes("outfordelivery")) || scan.clickpost_status_bucket === 6) {
      if (!reverseStageDates[3] || t > reverseStageDates[3]) reverseStageDates[3] = t;
    } else if (desc.includes("pickedup") || desc.includes("reachedhub") || desc.includes("intransit") || desc.includes("transit")) {
      if (!reverseStageDates[2] || t > reverseStageDates[2]) reverseStageDates[2] = t;
    } else if (desc.includes("outforpickup") || desc.includes("scheduled") || desc.includes("accepted")) {
      if (!reverseStageDates[1] || t > reverseStageDates[1]) reverseStageDates[1] = t;
    } else if (desc.includes("requested") || desc.includes("pickuppending") || desc.includes("orderplaced")) {
      if (!reverseStageDates[0] || t > reverseStageDates[0]) reverseStageDates[0] = t;
    }
  }

  const edd = clickpostData?.tracking?.additional?.courier_partner_edd || clickpostData?.tracking?.additional?.initial_edd_by_carrier;
  if (edd && !reverseStageDates[3]) {
    const ed = new Date(edd);
    if (!isNaN(ed.getTime())) reverseStageDates[3] = ed;
  }

  let currentReverseIndex = 0;
  if (cpBucket === 6 || cpDesc.includes("returned") || (cpDesc.includes("deliver") && !cpDesc.includes("outfordelivery")) || cpDesc.includes("closed") || cpDesc.includes("completed")) {
    currentReverseIndex = 3;
  } else if (cpBucket === 3 || cpBucket === 2 || cpDesc.includes("pickedup") || cpDesc.includes("transit") || cpDesc.includes("reachedhub") || cpDesc.includes("departed")) {
    currentReverseIndex = 2;
  } else if (cpDesc.includes("outforpickup") || cpDesc.includes("scheduled") || cpDesc.includes("accepted")) {
    currentReverseIndex = 1;
  }

  return { reverseStageDates, currentReverseIndex };
}

/** Resolves the full 10-stage (or 4-stage reverse) timeline matching lucira-website. */
export function getOrderStageTimeline(order, clickpostData = null) {
  if (!order) {
    return {
      stages: ORDER_STAGES,
      stageDates: {},
      clickpostScanDates: {},
      currentStageIndex: 0,
      isCancelled: false,
      isDelivered: false,
      isReverse: false,
    };
  }

  const cancelled = isOrderCancelled(order);
  const items = getLineItems(order);
  const isOrderInStock = items.length > 0 && items.every(isItemInStock);
  const placed = new Date(order.processedAt || order.processed_at || order.date || Date.now());
  const placedDay = new Date(placed.getFullYear(), placed.getMonth(), placed.getDate());
  const targetDispatchDate = extractTargetDispatchDate(order);
  const clickpostScanDates = extractClickpostScanDates(clickpostData);

  const rawStatus = (order.reason_status_description || order.status || "").toLowerCase();
  const normalizedStatus = rawStatus.replace(/[^a-z0-9]/g, "");
  const normalizedOrderStatus = String(order.status || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const normalizedErpStatus = String(order.erpStatus || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const isShipStatusText = (s) =>
    s.includes("readytoship") || s.includes("dispatch") || s.includes("shipped") || s.includes("packed");
  const isInvoiceStatusText = (s) => s.includes("invoice") && !isShipStatusText(s);

  const cpBucket =
    clickpostData?.tracking?.status_bucket ??
    clickpostData?.tracking?.latest_status?.clickpost_status_bucket ??
    order.customStatus?.clickpost_status_bucket;
  const cpDesc = (
    clickpostData?.tracking?.status_description ||
    clickpostData?.tracking?.latest_status?.clickpost_status_description ||
    clickpostData?.tracking?.latest_status?.status ||
    order.customStatus?.clickpost_status_description ||
    ""
  )
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  const isReverse = Boolean(
    clickpostData?.isReverse ||
      clickpostData?.is_rvp ||
      clickpostData?.tracking?.additional?.is_rvp ||
      clickpostData?.courierName?.toLowerCase().includes("reverse") ||
      order?.isReverse ||
      order?.trackingInfo?.isReverse ||
      order?.customStatus?.is_rvp ||
      normalizedStatus.includes("rvp") ||
      normalizedStatus.includes("reverse")
  );

  if (isReverse && !cancelled) {
    const { reverseStageDates, currentReverseIndex } = extractReverseTimeline(clickpostData, cpBucket, cpDesc);
    return {
      stages: REVERSE_STAGES,
      stageDates: reverseStageDates,
      clickpostScanDates: {},
      currentStageIndex: currentReverseIndex,
      isCancelled: false,
      isDelivered: currentReverseIndex === 3,
      isReverse: true,
    };
  }

  let dispatchDay;
  if (targetDispatchDate && !isNaN(targetDispatchDate.getTime())) {
    dispatchDay = new Date(targetDispatchDate.getFullYear(), targetDispatchDate.getMonth(), targetDispatchDate.getDate());
  } else if (isOrderInStock) {
    const d = new Date(placedDay.getFullYear(), placedDay.getMonth(), placedDay.getDate());
    let added = 0;
    while (added < 3) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() !== 0) added++;
    }
    dispatchDay = d;
  } else {
    dispatchDay = new Date(placedDay.getTime() + 10 * DAY_MS);
  }
  if (dispatchDay < placedDay) dispatchDay = placedDay;

  const diffDays = Math.round((dispatchDay.getTime() - placedDay.getTime()) / DAY_MS);
  const actualDispatch = clickpostScanDates[6];
  const erpDispatchDate = isShipStatusText(normalizedErpStatus || normalizedStatus) && order.documentDate
    ? new Date(order.documentDate)
    : null;
  const effectiveDispatch =
    actualDispatch || (erpDispatchDate && !isNaN(erpDispatchDate.getTime()) ? erpDispatchDate : dispatchDay);

  let baseStageDates;
  if (diffDays <= 0) {
    baseStageDates = { 0: placed, 1: placed, 2: placed, 3: placed, 4: placed, 5: effectiveDispatch };
  } else if (diffDays === 1) {
    baseStageDates = { 0: placed, 1: placed, 2: placed, 3: dispatchDay, 4: dispatchDay, 5: effectiveDispatch };
  } else if (diffDays <= 3 || isOrderInStock) {
    const mid1 = new Date(placedDay.getTime() + 1 * DAY_MS);
    baseStageDates = { 0: placed, 1: placed, 2: mid1, 3: mid1, 4: dispatchDay, 5: effectiveDispatch };
  } else {
    const d1 = new Date(placedDay.getTime() + 1 * DAY_MS);
    const d2 = new Date(d1.getTime() + 1 * DAY_MS);
    const d3 = new Date(dispatchDay.getTime() - 2 * DAY_MS);
    const d4 = new Date(dispatchDay.getTime() - 1 * DAY_MS);

    const finalD1 = d1 > dispatchDay ? dispatchDay : d1;
    const finalD2 = d2 < finalD1 ? finalD1 : d2 > dispatchDay ? dispatchDay : d2;
    const finalD3 = d3 < finalD2 ? finalD2 : d3 > dispatchDay ? dispatchDay : d3;
    const finalD4 = d4 < finalD3 ? finalD3 : d4 > dispatchDay ? dispatchDay : d4;

    baseStageDates = { 0: placed, 1: finalD1, 2: finalD2, 3: finalD3, 4: finalD4, 5: effectiveDispatch };
  }

  const invoiceDate = order.invoice?.documentDate ? parseFlexibleDate(order.invoice.documentDate) : null;
  const erpInvoiceDate = isInvoiceStatusText(normalizedErpStatus || normalizedStatus) && order.documentDate
    ? parseFlexibleDate(order.documentDate)
    : null;
  const resolvedInvoiceDate =
    invoiceDate && !isNaN(invoiceDate.getTime())
      ? invoiceDate
      : erpInvoiceDate && !isNaN(erpInvoiceDate.getTime())
        ? erpInvoiceDate
        : null;

  // Remap onto 10-stage timeline: Invoice slots in at 5; Dispatch onwards shift by one.
  const stageDates = {
    0: baseStageDates[0],
    1: baseStageDates[1],
    2: baseStageDates[2],
    3: baseStageDates[3],
    4: baseStageDates[4],
    5: resolvedInvoiceDate || baseStageDates[5],
    6: resolvedInvoiceDate && baseStageDates[5] && baseStageDates[5] < resolvedInvoiceDate
      ? resolvedInvoiceDate
      : baseStageDates[5],
    7: clickpostScanDates[7] || null,
    8: clickpostScanDates[8] || null,
    9: clickpostScanDates[9] || null,
  };

  const fStatus = (order.fulfillmentStatus || order.fulfillment_status || "").toUpperCase();
  const finStatus = (order.financialStatus || order.financial_status || "").toUpperCase();
  const nowTime = Date.now();
  const cpBucketNum = cpBucket != null && cpBucket !== "" ? Number(cpBucket) : null;

  const hasFulfillmentWaybill = Boolean(
    Array.isArray(order.fulfillments) &&
      order.fulfillments.some((f) => f.trackingNumber || (f.trackingNumbers && f.trackingNumbers.length > 0))
  );
  const hasCourierTracking = Boolean(
    hasFulfillmentWaybill ||
      order.trackingInfo?.waybill ||
      clickpostData?.waybill ||
      clickpostData?.tracking ||
      order.customStatus?.clickpost_waybill ||
      order.customStatus?.waybill ||
      order.customStatus?.awb ||
      cpBucketNum != null
  );
  const hasDeliveredFulfillment =
    (Array.isArray(order.fulfillments) &&
      order.fulfillments.some((f) => String(f.shipmentStatus || f.shipment_status || "").toLowerCase() === "delivered")) ||
    isDeliveredText(order.trackingInfo?.status);
  const hasOutForDeliveryFulfillment =
    Array.isArray(order.fulfillments) &&
    order.fulfillments.some((f) => String(f.shipmentStatus || f.shipment_status || "").toLowerCase() === "out_for_delivery");
  const hasInTransitFulfillment =
    Array.isArray(order.fulfillments) &&
    order.fulfillments.some((f) => String(f.shipmentStatus || f.shipment_status || "").toLowerCase() === "in_transit");

  const hasCourierPickup = Boolean(
    (cpBucketNum && cpBucketNum >= 2) ||
      cpDesc.includes("pickedup") ||
      cpDesc.includes("dispatched") ||
      clickpostScanDates[6] ||
      hasFulfillmentWaybill
  );
  const isFulfilled = fStatus === "FULFILLED" || fStatus === "SHIPPED";
  const isBeforeDispatchDate = Boolean(targetDispatchDate && nowTime < stageDates[6]?.getTime());

  // From Dispatch onwards, courier orders track In Transit / Out For Delivery / Delivered via ClickPost
  // (or explicit Shopify shipment_status = delivered). Plain Shopify "FULFILLED" only means Delivered
  // for non-courier orders (e.g. in-store / POS pickup with no waybill or ClickPost tracking).
  const isDelivered =
    fStatus === "DELIVERED" ||
    (fStatus === "FULFILLED" && !hasCourierTracking) ||
    hasDeliveredFulfillment ||
    cpBucketNum === 6 ||
    isDeliveredText(cpDesc) ||
    isDeliveredText(normalizedOrderStatus) ||
    isDeliveredText(normalizedStatus);
  const isOutForDelivery =
    cpBucketNum === 4 ||
    cpDesc.includes("outfordelivery") ||
    hasOutForDeliveryFulfillment ||
    normalizedOrderStatus.includes("outfordelivery") ||
    normalizedStatus.includes("outfordelivery");
  const isInTransit =
    cpBucketNum === 3 ||
    cpDesc.includes("intransit") ||
    cpDesc.includes("transit") ||
    cpDesc.includes("reachedhub") ||
    cpDesc.includes("departed") ||
    hasInTransitFulfillment ||
    (!isBeforeDispatchDate &&
      (normalizedOrderStatus.includes("transit") || normalizedStatus.includes("transit") || fStatus === "IN_TRANSIT"));

  const erpSaysInvoiceOnly = isInvoiceStatusText(normalizedErpStatus);
  const isInvoiced = Boolean(order.invoice?.available) || erpSaysInvoiceOnly || isInvoiceStatusText(normalizedStatus);
  const dispatchDate = stageDates[6];
  const dispatchDayStart =
    dispatchDate && !isNaN(dispatchDate.getTime())
      ? new Date(dispatchDate.getFullYear(), dispatchDate.getMonth(), dispatchDate.getDate()).getTime()
      : null;
  const invoicedAndDispatchDue = isInvoiced && dispatchDayStart !== null && nowTime >= dispatchDayStart;

  const isDispatched =
    cpBucketNum === 2 ||
    cpDesc.includes("pickedup") ||
    cpDesc.includes("dispatched") ||
    hasCourierPickup ||
    isFulfilled ||
    (!erpSaysInvoiceOnly && isShipStatusText(normalizedStatus)) ||
    isShipStatusText(normalizedErpStatus) ||
    invoicedAndDispatchDue;

  let currentStageIndex = 0;
  if (cancelled) {
    currentStageIndex = 0;
  } else if (isDelivered) {
    currentStageIndex = 9;
  } else if (isOutForDelivery) {
    currentStageIndex = 8;
  } else if (isInTransit) {
    currentStageIndex = 7;
  } else if (isDispatched) {
    currentStageIndex = 6;
  } else if (isInvoiced) {
    currentStageIndex = 5;
  } else if (normalizedStatus.includes("certif") || normalizedStatus.includes("hallmark") || (stageDates[4] && nowTime >= stageDates[4].getTime())) {
    currentStageIndex = 4;
  } else if (normalizedStatus.includes("quality") || normalizedStatus.includes("qc") || (stageDates[3] && nowTime >= stageDates[3].getTime())) {
    currentStageIndex = 3;
  } else if (
    normalizedStatus.includes("manufactur") ||
    normalizedStatus.includes("production") ||
    normalizedStatus.includes("making") ||
    (stageDates[2] && nowTime >= stageDates[2].getTime())
  ) {
    currentStageIndex = 2;
  } else if (
    normalizedStatus.includes("process") ||
    normalizedStatus.includes("pogenerated") ||
    normalizedStatus.includes("orderplaced") ||
    normalizedStatus.includes("inprogress") ||
    fStatus === "IN_PROGRESS" ||
    finStatus === "PAID" ||
    finStatus === "PARTIALLY_PAID" ||
    (stageDates[1] && nowTime >= stageDates[1].getTime())
  ) {
    currentStageIndex = 1;
  }

  return {
    stages: ORDER_STAGES,
    stageDates,
    clickpostScanDates,
    currentStageIndex,
    isCancelled: cancelled,
    isDelivered: !cancelled && isDelivered,
    isReverse: false,
  };
}

/** Returns customer-facing milestone label matching website `getOrderMilestoneStatus`. */
export function getOrderMilestoneStatus(order, clickpostData = null) {
  if (!order) return "Processing";
  const { isCancelled, stages, currentStageIndex } = getOrderStageTimeline(order, clickpostData);
  if (isCancelled) return "Cancelled";
  return stages[currentStageIndex] || "Processing";
}
