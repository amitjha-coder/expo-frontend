import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import { useSelector } from "react-redux";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";

import DgrpRazorpayModal from "@/components/dgrp/DgrpRazorpayModal";
import { globalLoginSheetRef } from "@/utils/globalRefs";
import { openWhatsApp } from "@/utils/whatsapp";
import {
  calculateDgrpPreclose,
  createDgrpInstallmentOrder,
  createDgrpPrecloseOrder,
  fetchUserDgrpPlans,
  formatDgrpDate,
  formatInr,
  verifyDgrpInstallmentPayment,
  verifyDgrpPreclosePayment,
} from "@/lib/dgrpApi";
import { pushPageView, pushPromoClick, trackContactUsClicked } from "@/lib/analytics";
import { trackWebEngage } from "@/lib/webengage";

import { CART_INK } from "@/constants/cartType";
import { THEME } from "@/constants/appTheme";

const BRAND_BROWN = THEME.brand;

const STATUS_STYLE = {
  ACTIVE: { bg: "#ECF7F2", text: "#15803D", label: "Active" },
  COMPLETED: { bg: "#EFF6FF", text: "#1D4ED8", label: "Completed" },
  PRECLOSED: { bg: "#EFF6FF", text: "#1D4ED8", label: "Pre-closed" },
  CANCELLED: { bg: "#FEF2F2", text: "#B91C1C", label: "Cancelled" },
  DEFAULTED: { bg: "#FFF7ED", text: "#C2410C", label: "Action Needed" },
};

export default function MyDgrpPlansScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useSelector((s) => s.auth?.user);
  const accessToken = useSelector((s) => s.auth?.accessToken);
  const isLoggedIn = useSelector((s) => s.auth?.isLoggedIn);
  const hasSession = Boolean((isLoggedIn && accessToken) || user?.id);

  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyPlanId, setBusyPlanId] = useState(null);
  const [razorpayOptions, setRazorpayOptions] = useState(null);
  const [razorpayVisible, setRazorpayVisible] = useState(false);
  const pendingPaymentRef = useRef(null);

  const source = Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web";

  const loadPlans = useCallback(
    async ({ silent = false } = {}) => {
      if (!accessToken) {
        setLoading(false);
        return;
      }
      try {
        if (!silent) setLoading(true);
        const res = await fetchUserDgrpPlans(accessToken);
        const list = Array.isArray(res) ? res : res?.plans || res?.data || [];
        setPlans(list);
      } catch (err) {
        Toast.show({ type: "error", text1: "Could not load DGRP plans", text2: err.message });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken]
  );

  useFocusEffect(
    useCallback(() => {
      pushPageView({ page_name: "My DGRP Plans", location_id: "my_dgrp", source });
      if (hasSession) {
        loadPlans();
      } else {
        setLoading(false);
      }
    }, [hasSession, loadPlans, source])
  );

  const handlePayInstallment = async (plan, installment) => {
    const planId = plan._id || plan.id;
    const instNum = installment.installment_number || installment.number;
    pushPromoClick({
      creative_name: "DGRP Pay Installment",
      promo_id: plan.plan_code || String(planId),
      promo_name: plan.product?.title || "DGRP Installment",
      location_id: "my_dgrp",
      source,
    });

    try {
      setBusyPlanId(planId);
      const data = await createDgrpInstallmentOrder(
        { plan_id: planId, installment_number: instNum },
        accessToken
      );
      const orderId = data.razorpay_order_id || data.order_id || data.orderId;
      const key = data.razorpay_key_id || data.key_id || data.key;
      const amountSubunits = data.amount || Math.round(Number(installment.amount || 0) * 100);
      if (!orderId || !key) throw new Error("Unable to start installment payment");

      pendingPaymentRef.current = {
        mode: "installment",
        planId,
        planCode: plan.plan_code,
        installmentNumber: instNum,
        amount: installment.amount,
        orderId,
      };
      setRazorpayOptions({
        key,
        amount: amountSubunits,
        currency: "INR",
        name: "Lucira Jewelry",
        description: `DGRP Installment #${instNum} - ${plan.plan_code || ""}`,
        order_id: orderId,
        theme: { color: BRAND_BROWN },
        webview_intent: true,
        prefill: {
          name: user?.name || "",
          email: user?.email || "",
          contact: user?.phone || "",
        },
      });
      setRazorpayVisible(true);
    } catch (err) {
      Toast.show({ type: "error", text1: "Payment Error", text2: err.message });
      setBusyPlanId(null);
    }
  };

  const handlePreclose = async (plan) => {
    const planId = plan._id || plan.id;
    try {
      setBusyPlanId(planId);
      const quote = await calculateDgrpPreclose(planId, accessToken);
      const payable = Number(quote?.final_payable ?? quote?.payable_amount ?? 0);
      const savings = Number(quote?.gold_savings ?? quote?.discount ?? 0);
      const msg =
        savings > 0
          ? `Pre-close balance: ₹${formatInr(payable)} (you save ₹${formatInr(savings)} on today's lower gold rate). Proceed to pay?`
          : `Pre-close balance: ₹${formatInr(payable)}. Proceed to pay full balance now?`;

      Alert.alert("Pre-close DGRP Plan", msg, [
        { text: "Cancel", style: "cancel", onPress: () => setBusyPlanId(null) },
        {
          text: "Pay Now",
          onPress: async () => {
            try {
              const data = await createDgrpPrecloseOrder(planId, accessToken);
              const orderId = data.razorpay_order_id || data.order_id || data.orderId;
              const key = data.razorpay_key_id || data.key_id || data.key;
              const amountSubunits = data.amount || Math.round(payable * 100);
              if (!orderId || !key) throw new Error("Unable to start pre-close payment");

              pendingPaymentRef.current = {
                mode: "preclose",
                planId,
                planCode: plan.plan_code,
                amount: payable,
                orderId,
              };
              setRazorpayOptions({
                key,
                amount: amountSubunits,
                currency: "INR",
                name: "Lucira Jewelry",
                description: `DGRP Pre-close - ${plan.plan_code || ""}`,
                order_id: orderId,
                theme: { color: BRAND_BROWN },
                webview_intent: true,
                prefill: {
                  name: user?.name || "",
                  email: user?.email || "",
                  contact: user?.phone || "",
                },
              });
              setRazorpayVisible(true);
            } catch (err) {
              Toast.show({ type: "error", text1: "Pre-close Error", text2: err.message });
              setBusyPlanId(null);
            }
          },
        },
      ]);
    } catch (err) {
      Toast.show({ type: "error", text1: "Pre-close Quote Failed", text2: err.message });
      setBusyPlanId(null);
    }
  };

  const handleRazorpaySuccess = async (rzpResponse) => {
    setRazorpayVisible(false);
    const pending = pendingPaymentRef.current || {};
    try {
      if (pending.mode === "preclose") {
        await verifyDgrpPreclosePayment(
          {
            plan_id: pending.planId,
            razorpay_order_id: rzpResponse.razorpay_order_id || pending.orderId,
            razorpay_payment_id: rzpResponse.razorpay_payment_id,
            razorpay_signature: rzpResponse.razorpay_signature,
          },
          accessToken
        );
        trackWebEngage("dgrp_preclose_success", {
          plan_code: pending.planCode || "",
          amount: Number(pending.amount || 0),
          payment_type: "DGRP",
          payment_mode: "DGRP",
        });
        Toast.show({ type: "success", text1: "Plan Pre-closed Successfully!" });
      } else {
        await verifyDgrpInstallmentPayment(
          {
            plan_id: pending.planId,
            installment_number: pending.installmentNumber,
            razorpay_order_id: rzpResponse.razorpay_order_id || pending.orderId,
            razorpay_payment_id: rzpResponse.razorpay_payment_id,
            razorpay_signature: rzpResponse.razorpay_signature,
          },
          accessToken
        );
        trackWebEngage("dgrp_installment_paid", {
          plan_code: pending.planCode || "",
          installment_number: pending.installmentNumber,
          amount: Number(pending.amount || 0),
          payment_type: "DGRP",
          payment_mode: "DGRP",
        });
        Toast.show({ type: "success", text1: "Installment Paid!" });
      }
      await loadPlans({ silent: true });
    } catch (err) {
      Toast.show({ type: "error", text1: "Verification Failed", text2: err.message });
    } finally {
      setBusyPlanId(null);
      setRazorpayOptions(null);
    }
  };

  const handleRazorpayDismiss = () => {
    setRazorpayVisible(false);
    setBusyPlanId(null);
    setRazorpayOptions(null);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.7}>
          <Ionicons name="chevron-back" size={20} color="#261C1A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My DGRP Plans</Text>
        <View style={{ width: 36 }} />
      </View>

      {!hasSession ? (
        <View style={styles.emptyWrap}>
          <Ionicons name="shield-checkmark-outline" size={44} color={BRAND_BROWN} />
          <Text style={styles.emptyTitle}>Sign in to view your DGRP plans</Text>
          <Text style={styles.emptySub}>
            Track your locked gold rate, pay monthly installments, or pre-close early.
          </Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => globalLoginSheetRef.current?.open?.()}
          >
            <Text style={styles.primaryBtnText}>Login Now</Text>
          </TouchableOpacity>
        </View>
      ) : loading ? (
        <View style={styles.emptyWrap}>
          <ActivityIndicator size="large" color={BRAND_BROWN} />
        </View>
      ) : plans.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Ionicons name="diamond-outline" size={44} color={BRAND_BROWN} />
          <Text style={styles.emptyTitle}>No DGRP Plans Yet</Text>
          <Text style={styles.emptySub}>
            Lock today&apos;s gold rate on eligible jewelry (₹20,000+) by paying just 10% today.
          </Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => router.replace("/(tabs)")}>
            <Text style={styles.primaryBtnText}>Explore Jewelry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[styles.listContent, { paddingBottom: 40 + insets.bottom }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadPlans({ silent: true });
              }}
              tintColor={BRAND_BROWN}
            />
          }
        >
          {plans.map((plan) => {
            const planId = plan._id || plan.id;
            const statusKey = String(plan.status || "ACTIVE").toUpperCase();
            const badge = STATUS_STYLE[statusKey] || STATUS_STYLE.ACTIVE;
            const installments = Array.isArray(plan.installments) ? plan.installments : [];
            const nextDue = installments.find(
              (i) => String(i.status || "").toUpperCase() !== "PAID"
            );
            const paidCount = installments.filter(
              (i) => String(i.status || "").toUpperCase() === "PAID"
            ).length;
            const isActive = statusKey === "ACTIVE" || statusKey === "DEFAULTED";
            const isBusy = busyPlanId === planId;

            return (
              <View key={planId} style={styles.planCard}>
                <View style={styles.planHeadRow}>
                  <Text style={styles.planCode}>{plan.plan_code || "DGRP Plan"}</Text>
                  <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.badgeText, { color: badge.text }]}>{badge.label}</Text>
                  </View>
                </View>

                <View style={styles.productRow}>
                  {plan.product?.image ? (
                    <Image
                      source={{ uri: plan.product.image }}
                      style={styles.thumb}
                      contentFit="cover"
                    />
                  ) : (
                    <View style={styles.thumbPlaceholder}>
                      <Ionicons name="diamond-outline" size={22} color="#9A8C88" />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.productTitle} numberOfLines={2}>
                      {plan.product?.title || "Lucira Jewelry"}
                    </Text>
                    <Text style={styles.metaText}>
                      Locked Rate: ₹{formatInr(plan.locked_gold_rate)}/gm · {plan.product?.metal_purity || "Gold"}
                    </Text>
                    <Text style={styles.metaText}>
                      Installments Paid: {paidCount} / {installments.length || plan.tenure_months || 0}
                    </Text>
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>Total Value</Text>
                  <Text style={styles.statVal}>₹{formatInr(plan.original_price || plan.product_price)}</Text>
                </View>
                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>Total Paid</Text>
                  <Text style={styles.statVal}>₹{formatInr(plan.total_paid || plan.advance_amount)}</Text>
                </View>
                {nextDue && isActive && (
                  <View style={styles.statRow}>
                    <Text style={styles.statLabel}>Next Due ({formatDgrpDate(nextDue.due_date)})</Text>
                    <Text style={[styles.statVal, { color: BRAND_BROWN }]}>
                      ₹{formatInr(nextDue.amount)}
                    </Text>
                  </View>
                )}

                {isActive && (
                  <View style={styles.actionRow}>
                    {nextDue && (
                      <TouchableOpacity
                        style={styles.payInstBtn}
                        disabled={isBusy}
                        onPress={() => handlePayInstallment(plan, nextDue)}
                        activeOpacity={0.85}
                      >
                        {isBusy ? (
                          <ActivityIndicator color="#FFFFFF" size="small" />
                        ) : (
                          <Text style={styles.payInstBtnText}>
                            Pay ₹{formatInr(nextDue.amount)}
                          </Text>
                        )}
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={styles.precloseBtn}
                      disabled={isBusy}
                      onPress={() => handlePreclose(plan)}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.precloseBtnText}>Pre-close</Text>
                    </TouchableOpacity>
                  </View>
                )}

                <TouchableOpacity
                  style={styles.supportRow}
                  onPress={() => {
                    trackContactUsClicked("WhatsApp");
                    openWhatsApp(
                      `Hi Lucira, I need help with my DGRP plan ${plan.plan_code || ""}.`
                    );
                  }}
                >
                  <Ionicons name="logo-whatsapp" size={14} color="#15803D" />
                  <Text style={styles.supportText}>Need help with this DGRP plan? Chat with us</Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </ScrollView>
      )}

      <DgrpRazorpayModal
        visible={razorpayVisible}
        options={razorpayOptions}
        title="Complete DGRP Payment"
        onSuccess={handleRazorpaySuccess}
        onDismiss={handleRazorpayDismiss}
        onError={(e) => {
          handleRazorpayDismiss();
          Toast.show({ type: "error", text1: "Payment Failed", text2: e?.description || "Try again" });
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F9F9F9" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EFEFEF",
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F4F4F5",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontFamily: "Figtree",
    fontSize: 17,
    fontWeight: "600",
    color: "#1F1715",
  },
  listContent: { padding: 16, gap: 14 },
  planCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
  },
  planHeadRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  planCode: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    fontWeight: "700",
    color: "#5D423F",
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  badgeText: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "600",
  },
  productRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  thumb: {
    width: 60,
    height: 60,
    borderRadius: 10,
    backgroundColor: "#FAFAFA",
  },
  thumbPlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 10,
    backgroundColor: "#FAFAFA",
    alignItems: "center",
    justifyContent: "center",
  },
  productTitle: {
    fontFamily: "Figtree",
    fontSize: 14.5,
    fontWeight: "600",
    color: "#1F1715",
  },
  metaText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    color: "#6B5E5B",
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: "#F1EEEC",
    marginVertical: 12,
  },
  statRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 7,
  },
  statLabel: {
    fontFamily: "Figtree",
    fontSize: 13,
    color: "#6B5E5B",
  },
  statVal: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    fontWeight: "600",
    color: "#1F1715",
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10,
  },
  payInstBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: BRAND_BROWN,
    alignItems: "center",
    justifyContent: "center",
  },
  payInstBtnText: {
    fontFamily: "Figtree",
    fontSize: 14,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  precloseBtn: {
    paddingHorizontal: 16,
    height: 44,
    borderRadius: 10,
    backgroundColor: "#F4F2F1",
    alignItems: "center",
    justifyContent: "center",
  },
  precloseBtnText: {
    fontFamily: "Figtree",
    fontSize: 14,
    fontWeight: "600",
    color: BRAND_BROWN,
  },
  supportRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F5F2F0",
  },
  supportText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    color: "#5C5350",
  },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  emptyTitle: {
    fontFamily: "Figtree",
    fontSize: 18,
    fontWeight: "700",
    color: "#1F1715",
    marginTop: 14,
    textAlign: "center",
  },
  emptySub: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    color: "#6B5E5B",
    textAlign: "center",
    marginTop: 6,
    lineHeight: 20,
  },
  primaryBtn: {
    marginTop: 20,
    backgroundColor: BRAND_BROWN,
    paddingHorizontal: 26,
    height: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    fontFamily: "Figtree",
    fontSize: 14.5,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});
