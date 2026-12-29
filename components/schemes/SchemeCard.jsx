import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import DgrpRazorpayModal from "@/components/dgrp/DgrpRazorpayModal";
import { CART_INK, CART_TYPE } from "@/constants/cartType";
import { THEME, THEME_UI } from "@/constants/appTheme";
import { pushPromoClick } from "@/lib/analytics";
import {
  SCHEME_GRACE_DAYS,
  addDays,
  createSchemeInstallmentOrder,
  fetchSchemeInstallmentStatus,
  formatDay,
  istDay,
  payWindow,
  schemeSummary,
  verifySchemeInstallment,
} from "@/lib/schemeApi";

const DANGER = "#B42318";
const CHECK_FAILED = "We could not check your payment status right now.";
const rupees = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;
const schemeNumber = (s) => s.scheme_unique_code || s.document_no || "";

const TAGS = {
  active: ["Active", CART_INK.success, THEME.successSoft],
  complete: ["Completed", CART_INK.success, THEME.successSoft],
  inactive: ["Inactive", CART_INK.secondary, THEME.warmSurface],
};

function Tag({ type }) {
  const [label, color, backgroundColor] = TAGS[type];
  return (
    <View style={[THEME_UI.pill, { alignSelf: "auto", backgroundColor }]}>
      <Text style={[THEME_UI.pillText, { color }]}>{label}</Text>
    </View>
  );
}

const dateLabel = (row) => {
  if (row.status === "paid" && row.paid_on_date) {
    const late = Number(row.delay_days);
    return `Paid on ${formatDay(istDay(row.paid_on_date))}${late > 0 ? ` · ${late} ${late === 1 ? "day" : "days"} late` : ""}`;
  }
  if (row.status === "overdue") return `Overdue since ${formatDay(row.day)}`;
  if (row.status === "waiting") return "Pay the earlier month first";
  return `Pay ${payWindow(row.day)}`;
};

// Same dots as order tracking (app/orders/[id].jsx), a brand dot for the month to pay next, small dots after it.
function Marker({ status, highlight }) {
  if (status === "paid") {
    return (
      <View style={[styles.dot, styles.dotPaid]}>
        <Ionicons name="checkmark" size={12} color="#FFFFFF" />
      </View>
    );
  }
  if (!highlight) return <View style={styles.dotLater} />;
  return (
    <View style={[styles.dot, { backgroundColor: status === "overdue" ? DANGER : THEME.brand }]}>
      <View style={styles.dotCore} />
    </View>
  );
}

function Row({ label, value }) {
  return (
    <View style={THEME_UI.row}>
      <Text style={THEME_UI.rowLabel}>{label}</Text>
      <Text style={THEME_UI.rowValue}>{value}</Text>
    </View>
  );
}

// One scheme, complete on one screen: savings, next payment and every installment.
// `refreshKey` changes when the customer pulls down to refresh.
export default function SchemeCard({ scheme, user, token, onChange, refreshKey }) {
  const active = Number(scheme.scheme_status) === 1;
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(active);
  const [paying, setPaying] = useState(false);
  const [checkout, setCheckout] = useState(null);
  const enrollmentId = scheme.scheme_enrollment_id;

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchSchemeInstallmentStatus(enrollmentId, token);
      if (!res?.scheme) throw new Error(CHECK_FAILED);
      setStatus(res);
      onChange?.(res.scheme);
    } catch (err) {
      setStatus(null);
      setError(/not found/i.test(err?.message || "") ? CHECK_FAILED : err?.message || CHECK_FAILED);
    } finally {
      setLoading(false);
    }
  }, [enrollmentId, token, onChange]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (active) refresh();
  }, [active, refresh, refreshKey]);

  const showResult = (result) =>
    result === "recorded"
      ? Toast.show({ type: "success", text1: "Installment paid", text2: "Your scheme is updated." })
      : Toast.show({ type: "info", text1: "Payment received", text2: "We are updating your scheme. Please do not pay again." });

  const startPayment = async (turnOffAutopay) => {
    setPaying(true);
    try {
      const order = await createSchemeInstallmentOrder({ enrollment_id: enrollmentId, turn_off_autopay: turnOffAutopay }, token);
      if (order?.already_paid) {
        showResult(order.status);
        setPaying(false);
        await refresh();
        return;
      }
      if (!order?.order_id) throw new Error("Could not start the payment.");
      setCheckout({
        key: order.key,
        order_id: order.order_id,
        amount: order.amount,
        currency: order.currency,
        timeout: 900,
        name: "Lucira Jewelry",
        description: `Installment ${order.installment_number} - ${order.scheme_code}`,
        prefill: {
          name: [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.name || "",
          contact: user?.phone || user?.mobile || "",
          email: user?.email || "",
        },
        theme: { color: THEME.brand },
        webview_intent: true,
      });
    } catch (err) {
      setPaying(false);
      Toast.show({ type: "error", text1: "Payment not started", text2: err?.message || "Please try again." });
      refresh();
    }
  };

  const closeCheckout = () => {
    setCheckout(null);
    setPaying(false);
    refresh(); // also records a payment that finished just before the window closed
  };

  const handleSuccess = async (response) => {
    setCheckout(null);
    try {
      const result = await verifySchemeInstallment(response, token);
      showResult(result?.status);
    } catch (err) {
      // Money may have left the account: never invite a second payment here.
      Toast.show({ type: "info", text1: "Confirming your payment", text2: err?.message || "Please do not pay again." });
    } finally {
      setPaying(false);
      refresh();
    }
  };

  const summary = schemeSummary(scheme);
  const { rows, next } = summary;
  const badge = !active ? "inactive" : summary.total > 0 && !next ? "complete" : "active";
  const due = next && (next.status === "due" || next.status === "overdue");
  const late = next?.status === "overdue";

  // Only the earliest unpaid month can be paid, and only once the backend confirms it is due.
  const canPayNow = active && (next?.status === "due" || next?.status === "overdue") && Boolean(status?.can_pay) && !status?.message && !error && !loading && !paying;

  const onPay = () => {
    pushPromoClick({
      creative_name: "scheme installment pay now",
      promo_id: schemeNumber(scheme),
      promo_name: `Installment ${next?.number ?? ""}`,
      location_id: "my_schemes_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    if (!status?.autopay_active) return startPayment(false);
    Alert.alert(
      "Turn off autopay to pay yourself?",
      "This makes sure you are not charged twice for the same month. Autopay will stop for this scheme and cannot be turned back on, so you will pay the remaining installments here each month.",
      [
        { text: "Keep autopay", style: "cancel" },
        { text: "Turn off and pay", onPress: () => startPayment(true) },
      ]
    );
  };

  let note = "";
  if (next) {
    const graceEnd = next.day ? formatDay(addDays(next.day, SCHEME_GRACE_DAYS)) : "";
    if (late) note = `The ${SCHEME_GRACE_DAYS}-day grace period ended on ${graceEnd}.`;
    else if (due && status?.autopay_active) note = "Autopay is on, so this will be collected automatically. Pay yourself only if you want to turn autopay off.";
    else if (due) note = `You can pay on any day until ${graceEnd}.`;
    else if (status?.autopay_active) note = "Autopay is on for this scheme.";
    else note = `You can pay on any day from ${payWindow(next.day)}.`;
  }
  const message = status?.message || error;

  return (
    <View style={styles.scheme}>
      {/* SAVINGS */}
      <View style={THEME_UI.card}>
        <View style={styles.header}>
          <View style={styles.flex}>
            <Text style={styles.title}>{scheme.scheme_code || "Vault of Dreams"}</Text>
            <Text style={styles.caption}>{schemeNumber(scheme)}</Text>
          </View>
          <Tag type={badge} />
        </View>

        {summary.total > 0 && (
          <>
            <View style={styles.savedRow}>
              <View>
                <Text style={CART_TYPE.meta}>Saved so far</Text>
                <Text style={styles.amount}>{rupees(summary.paidAmount)}</Text>
              </View>
              <Text style={CART_TYPE.metaValue}>{summary.paidCount} of {summary.total} paid</Text>
            </View>
            <View style={styles.bar}>
              {rows.map((r) => (
                <View key={r.scheme_monthly_details_id ?? r.number} style={[styles.barPart, r.status === "paid" && styles.barPaid, r.status === "overdue" && styles.barLate]} />
              ))}
            </View>
          </>
        )}

        <View style={[THEME_UI.divider, styles.divider]} />
        <View style={styles.details}>
          <Row label="Monthly installment" value={rupees(scheme.scheme_amount)} />
          <Row label="Left to pay" value={rupees(summary.pendingAmount)} />
          {Number(scheme.scheme_bonus_value) > 0 && <Row label="Lucira bonus" value={rupees(scheme.scheme_bonus_value)} />}
        </View>
      </View>

      {/* NEXT PAYMENT */}
      {active && next && (
        <View style={THEME_UI.card}>
          <Text style={THEME_UI.overline}>{due ? "Pay installment" : "Next installment"}</Text>
          <View style={THEME_UI.row}>
            <Text style={THEME_UI.rowLabelStrong}>Month {next.number}</Text>
            <Text style={THEME_UI.rowValueStrong}>{rupees(next.month_amount)}</Text>
          </View>
          <Text style={[THEME_UI.cardSub, late && !message && { color: DANGER }]}>{message || note}</Text>
          {error ? (
            <TouchableOpacity
              style={[THEME_UI.outlineBtn, styles.action]}
              onPress={refresh}
              disabled={loading}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              {loading ? <ActivityIndicator color={THEME.brand} /> : <Text style={THEME_UI.outlineBtnText}>Check again</Text>}
            </TouchableOpacity>
          ) : due && !message ? (
            <TouchableOpacity
              style={[THEME_UI.primaryBtn, styles.action, !canPayNow && THEME_UI.btnDisabled]}
              onPress={onPay}
              disabled={!canPayNow}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              {loading || paying ? <ActivityIndicator color="#FFFFFF" /> : <Text style={THEME_UI.primaryBtnText}>Pay {rupees(next.month_amount)}</Text>}
            </TouchableOpacity>
          ) : null}
        </View>
      )}
      {badge === "complete" && (
        <View style={[THEME_UI.card, styles.complete]}>
          <Ionicons name="checkmark-circle" size={20} color={CART_INK.success} />
          <Text style={[CART_TYPE.value, { color: CART_INK.success }]}>All installments are paid.</Text>
        </View>
      )}

      {/* MONTHS */}
      <View style={THEME_UI.card}>
        <Text style={[THEME_UI.overline, styles.listTitle]}>Schemes</Text>
        {rows.length === 0 && <Text style={styles.empty}>No installments are available for this scheme yet.</Text>}
        {rows.map((r, i) => {
          const highlight = r.isNext && active;
          const canPay = r.isNext && canPayNow;
          return (
            <View key={r.scheme_monthly_details_id ?? r.number} style={styles.month}>
              <View style={styles.rail}>
                <View style={[styles.line, rows[i - 1]?.status === "paid" && styles.linePaid, i === 0 && styles.lineHidden]} />
                <Marker status={r.status} highlight={highlight} />
                <View style={[styles.line, r.status === "paid" && styles.linePaid, i === rows.length - 1 && styles.lineHidden]} />
              </View>
              <View style={styles.monthText}>
                <Text style={[CART_TYPE.heading, r.status !== "paid" && !highlight && styles.quiet]}>
                  Month {r.number}
                </Text>
                <Text style={[styles.caption, r.status === "overdue" && { color: DANGER }]}>{dateLabel(r)}</Text>
              </View>
              {/* One thing per row: Pay now on the next month, the amount on the others. */}
              {highlight ? (
                <TouchableOpacity
                  style={[styles.monthPay, !canPay && styles.monthPayOff]}
                  onPress={onPay}
                  disabled={!canPay}
                  activeOpacity={0.85}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={`Pay now for month ${r.number}`}
                  accessibilityState={{ disabled: !canPay }}
                >
                  <Text style={[styles.monthPayText, !canPay && styles.monthPayTextOff]}>Pay now</Text>
                </TouchableOpacity>
              ) : (
                <Text style={[CART_TYPE.value, r.status !== "paid" && styles.quietAmount]}>{rupees(r.month_amount)}</Text>
              )}
            </View>
          );
        })}
      </View>

      {active && next && (
        <View style={THEME_UI.note}>
          <Ionicons name="information-circle-outline" size={16} color={CART_INK.secondary} style={{ marginTop: 1 }} />
          <Text style={THEME_UI.noteText}>
            Pay on any day between the dates shown. After the last date the installment is marked overdue, but you can still pay it.
          </Text>
        </View>
      )}

      <DgrpRazorpayModal
        visible={Boolean(checkout)}
        options={checkout}
        title="Pay installment"
        onSuccess={handleSuccess}
        onDismiss={closeCheckout}
        onError={(e) => {
          Toast.show({ type: "error", text1: "Payment failed", text2: e?.description || "Please try again." });
          closeCheckout();
        }}
      />
    </View>
  );
}

// Cards, rows, buttons and notes come from THEME_UI; only layout lives here.
const styles = StyleSheet.create({
  scheme: { marginBottom: 12 },
  flex: { flex: 1 },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 16 },
  title: { ...CART_TYPE.price },
  caption: { ...CART_TYPE.caption, marginTop: 2 },
  savedRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  amount: { ...CART_TYPE.totalLarge, marginTop: 2 },
  bar: { flexDirection: "row", gap: 4, marginTop: 12 },
  barPart: { flex: 1, height: 4, borderRadius: 2, backgroundColor: THEME.track },
  barPaid: { backgroundColor: THEME.brand },
  barLate: { backgroundColor: DANGER },
  divider: { marginVertical: 14 },
  details: { gap: 10 },
  action: { marginTop: 14 },
  complete: { flexDirection: "row", alignItems: "center", gap: 8 },
  listTitle: { marginBottom: 4 },
  empty: { ...CART_TYPE.body, textAlign: "center", paddingVertical: 20 },

  month: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 66 },
  monthText: { flex: 1, paddingVertical: 10 },
  quiet: { color: CART_INK.tertiary, fontWeight: "500" },
  quietAmount: { color: CART_INK.tertiary, fontWeight: "400" },
  monthPay: { minHeight: 36, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: THEME.brand, backgroundColor: THEME.brand, justifyContent: "center" },
  monthPayOff: { borderColor: THEME.border, backgroundColor: THEME.warmSurface },
  monthPayText: { ...CART_TYPE.badge, color: CART_INK.onBrand },
  monthPayTextOff: { color: CART_INK.tertiary },

  rail: { width: 20, alignSelf: "stretch", alignItems: "center" },
  line: { flex: 1, width: 1.5, backgroundColor: THEME.track },
  linePaid: { backgroundColor: CART_INK.success },
  lineHidden: { backgroundColor: "transparent" },
  dot: { width: 20, height: 20, borderRadius: 10, backgroundColor: THEME.track, alignItems: "center", justifyContent: "center" },
  dotLater: { width: 8, height: 8, borderRadius: 4, backgroundColor: THEME.track },
  dotPaid: { backgroundColor: CART_INK.success },
  dotCore: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#FFFFFF" },
});
