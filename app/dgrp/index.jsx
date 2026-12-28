import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSelector } from "react-redux";
import { Ionicons, Feather } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";

import AddressFormSheet from "@/components/AddressFormSheet";
import StoreSelectionSheet from "@/components/StoreSelectionSheet";
import DgrpRazorpayModal from "@/components/dgrp/DgrpRazorpayModal";
import { fetchCustomerAddresses } from "@/lib/api";
import { globalLoginSheetRef } from "@/utils/globalRefs";
import {
  FALLBACK_DGRP_TERMS,
  buildInstallmentSchedule,
  createDgrpAdvanceOrder,
  fetchDgrpConfig,
  formatDgrpDate,
  formatInr,
  sendDgrpZohoDeal,
  verifyDgrpAdvancePayment,
} from "@/lib/dgrpApi";
import {
  logAddPaymentInfo,
  logBeginCheckout,
  logPurchase,
  pushPageView,
  pushPaymentFailure,
  pushPromoClick,
} from "@/lib/analytics";
import { trackWebEngage } from "@/lib/webengage";

import { CART_INK, CART_TYPE } from "@/constants/cartType";
import { THEME } from "@/constants/appTheme";

const BRAND_BROWN = THEME.brand; // #594340
const BRAND_BROWN_DISABLED = "#C4B3AE";

const getStoreName = (store) => {
  if (!store) return "";
  const meta = store.metafields?.find?.((m) => m.key === "store_name")?.value;
  return meta || store.name || store.title || "Lucira Store";
};

const extractDigits = (val) => String(val || "").replace(/\D/g, "");

export default function DgrpCheckoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();

  const user = useSelector((s) => s.auth?.user);
  const accessToken = useSelector((s) => s.auth?.accessToken);
  const isLoggedIn = useSelector((s) => s.auth?.isLoggedIn);
  const hasSession = Boolean((isLoggedIn && accessToken) || user?.id);

  // Decode product payload passed from PDP
  const productData = useMemo(() => {
    try {
      if (params?.payload) {
        return JSON.parse(String(params.payload));
      }
    } catch {
      // fallback to individual params
    }
    return {
      productId: String(params?.productId || ""),
      variantId: String(params?.variantId || ""),
      title: String(params?.title || "Lucira Jewelry"),
      handle: String(params?.handle || ""),
      image: String(params?.image || ""),
      sku: String(params?.sku || ""),
      variantTitle: String(params?.variantTitle || ""),
      productType: String(params?.productType || ""),
      price: Number(params?.price || 0),
      tenureMonths: Number(params?.tenureMonths || 6),
      advanceAmount: Number(params?.advanceAmount || 0),
      monthlyEmi: Number(params?.monthlyEmi || 0),
      lockedGoldRate: Number(params?.lockedGoldRate || 0),
      goldWeight: Number(params?.goldWeight || 0),
      goldPrice: Number(params?.goldPrice || 0),
      makingCharges: Number(params?.makingCharges || 0),
      diamondCharges: Number(params?.diamondCharges || 0),
      diamondTotalPcs: Number(params?.diamondTotalPcs || 0),
      diamondTotalCarat: Number(params?.diamondTotalCarat || 0),
      gst: Number(params?.gst || 0),
      isDiamond: String(params?.isDiamond) === "true",
      karat: String(params?.karat || "18KT"),
      color: String(params?.color || "Yellow Gold"),
      size: String(params?.size || ""),
      shippingDate: String(params?.shippingDate || ""),
      giftTitle: String(params?.giftTitle || "Free Silver Diamond Pendant"),
    };
  }, [params]);

  const currentPrice = Math.round(Number(productData.price || 0));
  const tenureMonths = Number(productData.tenureMonths || (productData.isDiamond ? 6 : 3));
  const advanceAmount =
    Number(productData.advanceAmount || 0) || Math.round(currentPrice * 0.1);
  const balance = Math.max(0, currentPrice - advanceAmount);
  const monthlyEmi =
    Number(productData.monthlyEmi || 0) ||
    (tenureMonths > 0 ? Math.round(balance / tenureMonths) : 0);

  const schedule = useMemo(
    () => buildInstallmentSchedule(tenureMonths, monthlyEmi, balance),
    [tenureMonths, monthlyEmi, balance]
  );
  const firstDue = schedule[0];

  const [step, setStep] = useState(1); // 1 = Offer, 2 = Delivery & Payment, 3 = Success
  const [pendingStep2AfterLogin, setPendingStep2AfterLogin] = useState(false);
  const [terms, setTerms] = useState(FALLBACK_DGRP_TERMS);
  const [showTerms, setShowTerms] = useState(false);

  // Step 2 state
  const [deliveryMethod, setDeliveryMethod] = useState("delivery"); // "delivery" | "pickup"
  const [addresses, setAddresses] = useState([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [selectedStore, setSelectedStore] = useState(null);
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  // Payment state
  const [submitting, setSubmitting] = useState(false);
  const [razorpayOptions, setRazorpayOptions] = useState(null);
  const [razorpayVisible, setRazorpayVisible] = useState(false);
  const pendingOrderRef = useRef(null);
  const [successPlan, setSuccessPlan] = useState(null);

  const addressSheetRef = useRef(null);
  const storeSheetRef = useRef(null);
  const zohoDealFiredRef = useRef(false);

  const source = Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web";

  const analyticsItem = useMemo(
    () => ({
      id: productData.productId,
      variantId: productData.variantId,
      sku: productData.sku,
      title: productData.title,
      variantTitle: productData.variantTitle || productData.karat,
      price: currentPrice,
      quantity: 1,
      productType: productData.productType || (productData.isDiamond ? "Diamond Jewelry" : "Gold Jewelry"),
    }),
    [productData, currentPrice]
  );

  const resolvedGoldRate =
    Number(productData.lockedGoldRate || 0) ||
    (Number(productData.goldWeight || 0) > 0 && Number(productData.goldPrice || 0) > 0
      ? Math.round(Number(productData.goldPrice) / Number(productData.goldWeight))
      : 0);

  // Track page view & fetch live DGRP config
  useEffect(() => {
    pushPageView({
      page_name: "Double Gold Rate Protection",
      location_id: "dgrp",
      source,
    });
    trackWebEngage("dgrp_view_plan", {
      product_id: String(productData.productId || ""),
      product_name: productData.title || "",
      sku: productData.sku || "",
      product_price: currentPrice,
      advance_amount: advanceAmount,
      monthly_emi: monthlyEmi,
      tenure_months: tenureMonths,
      locked_gold_rate: resolvedGoldRate,
      karat: productData.karat || "",
      payment_type: "DGRP",
      payment_mode: "DGRP",
    });
    fetchDgrpConfig()
      .then((cfg) => {
        if (Array.isArray(cfg?.terms) && cfg.terms.length > 0) {
          setTerms(
            cfg.terms.map((t) =>
              String(t || "").replace(/lock\s*(?:&|and)\s*key/gi, "DGRP")
            )
          );
        }
      })
      .catch(() => {});
  }, [source]);

  const loadAddresses = useCallback(async () => {
    if (!accessToken) return;
    try {
      setLoadingAddresses(true);
      const res = await fetchCustomerAddresses(accessToken);
      const list = [...(res?.addresses || [])].sort(
        (a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault))
      );
      setAddresses(list);
      setSelectedAddressId((curr) => {
        if (curr && list.some((a) => a.id === curr)) return curr;
        const def = list.find((a) => a.isDefault) || list[0];
        return def?.id || null;
      });
    } catch {
      // ignore address fetch errors
    } finally {
      setLoadingAddresses(false);
    }
  }, [accessToken]);

  useEffect(() => {
    if (step === 2 && accessToken) {
      loadAddresses();
    }
  }, [step, accessToken, loadAddresses]);

  const selectedAddress = useMemo(
    () => addresses.find((a) => a.id === selectedAddressId) || addresses[0] || null,
    [addresses, selectedAddressId]
  );

  const enterStep2 = useCallback(() => {
    setStep(2);
    logBeginCheckout({
      payment_type: "DGRP",
      payment_mode: "DGRP",
      totalAmount: advanceAmount,
      items: [analyticsItem],
      coupon: "NA",
      source,
    });
    trackWebEngage("dgrp_checkout_started", {
      product_id: String(productData.productId || ""),
      product_name: productData.title || "",
      sku: productData.sku || "",
      product_price: currentPrice,
      advance_amount: advanceAmount,
      monthly_emi: monthlyEmi,
      tenure_months: tenureMonths,
      locked_gold_rate: resolvedGoldRate,
      karat: productData.karat || "",
      payment_type: "DGRP",
      payment_mode: "DGRP",
    });
  }, [advanceAmount, analyticsItem, currentPrice, monthlyEmi, productData, resolvedGoldRate, source, tenureMonths]);

  // Resume to Step 2 automatically right after login completes
  useEffect(() => {
    if (pendingStep2AfterLogin && hasSession) {
      setPendingStep2AfterLogin(false);
      enterStep2();
    }
  }, [pendingStep2AfterLogin, hasSession, enterStep2]);

  // Fire Zoho CRM DGRP deal once when logged-in user is on Step 2
  useEffect(() => {
    if (step !== 2 || zohoDealFiredRef.current || !hasSession) return;
    const mobile =
      user?.phone ||
      user?.mobile ||
      selectedAddress?.phone ||
      "";
    if (!extractDigits(mobile)) return;

    zohoDealFiredRef.current = true;
    sendDgrpZohoDeal({
      firstName: user?.firstName || selectedAddress?.firstName || "",
      lastName: user?.lastName || selectedAddress?.lastName || "",
      fullName: user?.name || [user?.firstName, user?.lastName].filter(Boolean).join(" "),
      mobile,
      email: user?.email || "",
      productName: productData.title || "",
      productHandle: productData.handle || "",
      variantId: String(productData.variantId || "").replace(/.*ProductVariant\//i, ""),
      sku: productData.sku || "",
      variant: productData.variantTitle || productData.karat || "",
      karat: productData.karat || "",
      productPrice: currentPrice,
      advanceAmount,
      monthlyEmi,
      tenureMonths,
      lockedGoldRate: Number(productData.lockedGoldRate || 0),
      address: selectedAddress?.address1 || "",
      city: selectedAddress?.city || "",
      state: selectedAddress?.province || "",
      zip: selectedAddress?.zip || "",
    });
  }, [step, hasSession, user, selectedAddress, productData, currentPrice, advanceAmount, monthlyEmi, tenureMonths]);

  const handleContinueFromStep1 = () => {
    pushPromoClick({
      creative_name: "DGRP Continue to Step 2",
      promo_id: productData.sku || String(productData.productId || "dgrp"),
      promo_name: productData.title || "Double Gold Rate Protection",
      promo_position: "DGRP Step 1",
      location_id: "dgrp_step_1",
      product_id: String(productData.productId || ""),
      product_name: productData.title || "",
      sku: productData.sku || "",
      price: currentPrice,
      advance_amount: advanceAmount,
      monthly_emi: monthlyEmi,
      tenure_months: tenureMonths,
      locked_gold_rate: Number(productData.lockedGoldRate || 0),
      karat: productData.karat || "",
      source,
    });
    if (!hasSession) {
      setPendingStep2AfterLogin(true);
      globalLoginSheetRef.current?.open?.();
      return;
    }
    enterStep2();
  };

  const handlePayWithRazorpay = async () => {
    if (!agreedToTerms) {
      Toast.show({ type: "error", text1: "Please accept the DGRP Terms & Conditions" });
      return;
    }
    if (!hasSession || !accessToken) {
      globalLoginSheetRef.current?.open?.();
      return;
    }

    if (deliveryMethod === "delivery" && !selectedAddress) {
      Toast.show({ type: "error", text1: "Please select or add a delivery address" });
      return;
    }
    if (deliveryMethod === "pickup" && !selectedStore) {
      Toast.show({ type: "error", text1: "Please select a store for pickup" });
      return;
    }

    pushPromoClick({
      creative_name: "DGRP Pay Advance Clicked",
      promo_id: productData.sku || String(productData.productId || "dgrp"),
      promo_name: productData.title || "Double Gold Rate Protection",
      promo_position: "DGRP Step 2",
      location_id: "dgrp_step_2",
      product_id: String(productData.productId || ""),
      product_name: productData.title || "",
      sku: productData.sku || "",
      price: currentPrice,
      advance_amount: advanceAmount,
      monthly_emi: monthlyEmi,
      tenure_months: tenureMonths,
      locked_gold_rate: Number(productData.lockedGoldRate || 0),
      karat: productData.karat || "",
      source,
    });

    logAddPaymentInfo({
      paymentMethod: "DGRP",
      payment_type: "DGRP",
      totalAmount: advanceAmount,
      items: [analyticsItem],
      coupon: "NA",
      currency: "INR",
      source,
    });

    const userPhone = extractDigits(selectedAddress?.phone || user?.phone || user?.mobile || "").slice(-10);
    const firstName = selectedAddress?.firstName || user?.firstName || user?.name?.split(" ")?.[0] || "Customer";
    const lastName = selectedAddress?.lastName || user?.lastName || user?.name?.split(" ")?.slice(1).join(" ") || "";

    const resolvedAddress =
      deliveryMethod === "pickup"
        ? {
            delivery_method: "pickup",
            is_company: false,
            first_name: firstName,
            last_name: lastName,
            store_id: selectedStore?.id || selectedStore?._id || "",
            store_name: getStoreName(selectedStore),
            address_line: selectedStore?.address || selectedStore?.address1 || "",
            landmark: getStoreName(selectedStore),
            pincode: selectedStore?.zip || selectedStore?.pincode || "",
            city: selectedStore?.city || "",
            state: selectedStore?.state || selectedStore?.province || "",
            country: "India",
            mobile: userPhone,
            email: user?.email || "",
          }
        : {
            delivery_method: "delivery",
            is_company: Boolean(selectedAddress?.company),
            company: selectedAddress?.company || "",
            gstin: "",
            first_name: firstName,
            last_name: lastName,
            address_line: selectedAddress?.address1 || "",
            landmark: selectedAddress?.address2 || "",
            pincode: selectedAddress?.zip || "",
            city: selectedAddress?.city || "",
            state: selectedAddress?.province || "",
            country: "India",
            mobile: userPhone,
            email: user?.email || "",
          };

    const orderPayload = {
      product: {
        id: productData.productId,
        variantId: productData.variantId,
        title: productData.title,
        image: productData.image,
        sku: productData.sku,
        metal_purity: productData.karat || "18KT",
        metal_color: productData.color || "Yellow Gold",
        metal_weight: Number(productData.goldWeight || 0),
        diamond_carat: Number(productData.diamondTotalCarat || 0),
        is_diamond: Boolean(productData.isDiamond),
        goldPricePerGram: Number(productData.lockedGoldRate || 0),
        goldWeight: Number(productData.goldWeight || 0),
        goldPrice: Number(productData.goldPrice || 0),
        makingCharges: Number(productData.makingCharges || 0),
        diamondCharges: Number(productData.diamondCharges || 0),
        gst: Number(productData.gst || 0),
        finalPrice: currentPrice,
        diamondTotalPcs: Number(productData.diamondTotalPcs || 0),
        diamondTotalCarat: Number(productData.diamondTotalCarat || 0),
        shippingDate: productData.shippingDate || "",
        variantTitle: productData.variantTitle || `${productData.karat} ${productData.color}`,
        color: productData.color || "",
        karat: productData.karat || "",
        size: productData.size || "",
      },
      product_price: currentPrice,
      locked_gold_rate: Number(productData.lockedGoldRate || 0),
      is_diamond: Boolean(productData.isDiamond),
      agreed_to_terms: true,
      customer: {
        user_id: user?.id || null,
        first_name: firstName,
        last_name: lastName,
        email: user?.email || "",
        mobile: userPhone,
      },
      shipping_address: resolvedAddress,
      billing_address: null,
      source: Platform.OS === "ios" ? "ios_app" : Platform.OS === "android" ? "android_app" : "web_app",
    };

    try {
      setSubmitting(true);
      const data = await createDgrpAdvanceOrder(orderPayload, accessToken);
      const orderId = data.orderId || data.razorpay_order_id || data.order_id;
      const key = data.key || data.razorpay_key_id || data.key_id;
      const amountSubunits = data.amount || Math.round(advanceAmount * 100);

      if (!orderId || !key) {
        throw new Error(data?.error || "Could not initialize Razorpay checkout");
      }

      pendingOrderRef.current = {
        planId: data.plan_id || data.planId || "",
        draftOrderId: data.draftId || data.draft_order_id || "",
        dgrpOrderId: data.dgrpOrderId || "",
        orderId,
      };

      setRazorpayOptions({
        key,
        amount: amountSubunits,
        currency: "INR",
        name: "Lucira Jewelry",
        description: `DGRP 10% Advance - ${productData.title}`,
        order_id: orderId,
        theme: { color: BRAND_BROWN },
        webview_intent: true,
        prefill: {
          name: `${firstName} ${lastName}`.trim(),
          email: user?.email || "",
          contact: userPhone ? `+91${userPhone}` : "",
        },
      });
      setRazorpayVisible(true);
    } catch (err) {
      Toast.show({ type: "error", text1: "Payment Init Failed", text2: err.message || "Please try again" });
      setSubmitting(false);
    }
  };

  const handleRazorpaySuccess = async (rzpResponse) => {
    setRazorpayVisible(false);
    setSubmitting(true);
    try {
      const pending = pendingOrderRef.current || {};
      const verifyRes = await verifyDgrpAdvancePayment(
        {
          razorpay_order_id: rzpResponse.razorpay_order_id || pending.orderId,
          razorpay_payment_id: rzpResponse.razorpay_payment_id,
          razorpay_signature: rzpResponse.razorpay_signature,
          plan_id: pending.planId,
          draft_order_id: pending.draftOrderId,
        },
        accessToken
      );

      logPurchase({
        payment_type: "DGRP",
        paymentId: rzpResponse.razorpay_payment_id,
        orderId: rzpResponse.razorpay_order_id || pending.orderId,
        totalAmount: advanceAmount,
        items: [analyticsItem],
        coupon: "NA",
        currency: "INR",
        source,
      });

      trackWebEngage("dgrp_booking_confirmed", {
        plan_code: verifyRes?.plan?.plan_code || verifyRes?.plan_code || "",
        product_name: productData.title || "",
        advance_amount: advanceAmount,
        monthly_emi: monthlyEmi,
        tenure_months: tenureMonths,
        payment_type: "DGRP",
        payment_mode: "DGRP",
      });

      setSuccessPlan(verifyRes?.plan || verifyRes || {});
      setStep(3);
    } catch (err) {
      Alert.alert("Verification Pending", err.message || "Payment received. Please check My DGRP Plans shortly.");
    } finally {
      setSubmitting(false);
      setRazorpayOptions(null);
    }
  };

  const handleRazorpayDismiss = () => {
    setRazorpayVisible(false);
    setSubmitting(false);
    setRazorpayOptions(null);
  };

  const handleRazorpayError = (error) => {
    setRazorpayVisible(false);
    setSubmitting(false);
    setRazorpayOptions(null);
    pushPaymentFailure({
      paymentId: error?.metadata?.payment_id || "",
      orderId: pendingOrderRef.current?.orderId || "",
      totalAmount: advanceAmount,
      items: [analyticsItem],
      error: error?.description || "DGRP payment failed",
    });
    Toast.show({
      type: "error",
      text1: "Payment Failed",
      text2: error?.description || "Please try again",
    });
  };

  const handleBack = () => {
    if (step === 2) {
      setStep(1);
    } else {
      router.back();
    }
  };

  return (
    <BottomSheetModalProvider>
      <SafeAreaView style={styles.safe} edges={["top"]}>
        {/* TOP HEADER */}
        {step !== 3 && (
          <View style={styles.header}>
            <TouchableOpacity style={styles.backBtn} onPress={handleBack} activeOpacity={0.7}>
              <Ionicons name="chevron-back" size={20} color="#261C1A" />
            </TouchableOpacity>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {step === 1 ? "Double Gold Rate Protection" : "Delivery & Payment"}
            </Text>
            <View style={styles.stepPill}>
              <Text style={styles.stepPillText}>{step === 1 ? "Step 1/2" : "Step 2/2"}</Text>
            </View>
          </View>
        )}

        {/* STEP 1: OFFER BREAKDOWN */}
        {step === 1 && (
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={[styles.scrollContent, { paddingBottom: 140 + insets.bottom }]}
            showsVerticalScrollIndicator={false}
          >
            {/* Installment Plan Card */}
            <View style={styles.card}>
              <View style={styles.planTopRow}>
                <View style={styles.thumbWrap}>
                  {productData.image ? (
                    <Image source={{ uri: productData.image }} style={styles.thumb} contentFit="cover" />
                  ) : (
                    <Ionicons name="diamond-outline" size={28} color="#9A8C88" />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.planOverline}>INSTALLMENT PLAN</Text>
                  <View style={{ flexDirection: "row", alignItems: "baseline" }}>
                    <Text style={styles.planMonthly}>₹{formatInr(monthlyEmi)}</Text>
                    <Text style={styles.planPerMonth}>/month</Text>
                  </View>
                  <Text style={styles.planSub}>
                    for {tenureMonths} months, after ₹{formatInr(advanceAmount)} today
                  </Text>
                  <Text style={styles.planProductName} numberOfLines={1}>
                    {productData.title}
                  </Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.breakdownRow}>
                <Text style={styles.breakdownLabel}>Pay today (10% down payment)</Text>
                <Text style={styles.breakdownValue}>₹{formatInr(advanceAmount)}</Text>
              </View>
              <View style={styles.breakdownRow}>
                <Text style={styles.breakdownLabel}>Monthly installment</Text>
                <Text style={styles.breakdownValue}>
                  ₹{formatInr(monthlyEmi)} × {tenureMonths}
                </Text>
              </View>
              {firstDue && (
                <View style={styles.breakdownRow}>
                  <Text style={styles.breakdownLabel}>First installment due</Text>
                  <Text style={styles.breakdownValue}>{formatDgrpDate(firstDue.dueDate)}</Text>
                </View>
              )}
              <View style={styles.breakdownRow}>
                <Text style={styles.breakdownLabel}>Total</Text>
                <Text style={styles.breakdownValue}>₹{formatInr(currentPrice)}</Text>
              </View>
              {Boolean(productData.giftTitle) && (
                <View style={[styles.breakdownRow, { marginBottom: 0 }]}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
                    <Feather name="gift" size={14} color="#5D423F" />
                    <Text style={styles.breakdownLabel} numberOfLines={1}>
                      {productData.giftTitle}
                    </Text>
                  </View>
                  <Text style={styles.freeText}>Free</Text>
                </View>
              )}
            </View>

            {/* How it works */}
            <Text style={styles.sectionTitle}>How it works when you lock today&apos;s gold rate</Text>
            <Text style={styles.sectionSub}>You win whichever way gold moves.</Text>

            <View style={styles.simRow}>
              <View style={styles.simCard}>
                <View style={styles.simHeader}>
                  <Feather name="trending-up" size={14} color="#9A6B2F" />
                  <Text style={[styles.simHeading, { color: "#9A6B2F" }]}>If gold rate goes up</Text>
                </View>
                <View style={styles.simBoxWarm}>
                  <Text style={styles.simBoxLabel}>You pay only</Text>
                  <Text style={styles.simBoxValueDark}>Your locked rate</Text>
                </View>
              </View>

              <View style={styles.simCard}>
                <View style={styles.simHeader}>
                  <Feather name="trending-down" size={14} color="#15803D" />
                  <Text style={[styles.simHeading, { color: "#15803D" }]}>If gold rate goes down</Text>
                </View>
                <View style={styles.simBoxGreen}>
                  <Text style={styles.simBoxLabel}>Pay balance early at</Text>
                  <Text style={styles.simBoxValueGreen}>The lower rate</Text>
                </View>
              </View>
            </View>

            {/* Collapsible Terms & Conditions */}
            <View style={styles.termsCard}>
              <TouchableOpacity
                style={styles.termsHeader}
                onPress={() => setShowTerms((v) => !v)}
                activeOpacity={0.75}
              >
                <View style={styles.termsIconBox}>
                  <Ionicons name="document-text-outline" size={18} color="#5D423F" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.termsTitle}>Terms &amp; Conditions</Text>
                  <Text style={styles.termsSub}>48h free cancellation · 10-day grace period</Text>
                </View>
                <Ionicons
                  name={showTerms ? "chevron-up" : "chevron-down"}
                  size={18}
                  color="#5D423F"
                />
              </TouchableOpacity>
              {showTerms && (
                <View style={styles.termsBody}>
                  {terms.map((item, idx) => (
                    <View key={idx} style={styles.termBulletRow}>
                      <Text style={styles.termDot}>•</Text>
                      <Text style={styles.termText}>{item}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </ScrollView>
        )}

        {/* STEP 2: DELIVERY & PAYMENT */}
        {step === 2 && (
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={[styles.scrollContent, { paddingBottom: 150 + insets.bottom }]}
            showsVerticalScrollIndicator={false}
          >
            {/* Segmented Delivery / Pickup toggle */}
            <View style={styles.segmentWrap}>
              <TouchableOpacity
                style={[styles.segmentBtn, deliveryMethod === "delivery" && styles.segmentBtnActive]}
                onPress={() => setDeliveryMethod("delivery")}
                activeOpacity={0.85}
              >
                <Ionicons
                  name="home-outline"
                  size={16}
                  color={deliveryMethod === "delivery" ? "#FFFFFF" : "#3E3230"}
                />
                <Text
                  style={[
                    styles.segmentText,
                    deliveryMethod === "delivery" && styles.segmentTextActive,
                  ]}
                >
                  Home Delivery
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.segmentBtn, deliveryMethod === "pickup" && styles.segmentBtnActive]}
                onPress={() => setDeliveryMethod("pickup")}
                activeOpacity={0.85}
              >
                <Ionicons
                  name="storefront-outline"
                  size={16}
                  color={deliveryMethod === "pickup" ? "#FFFFFF" : "#3E3230"}
                />
                <Text
                  style={[
                    styles.segmentText,
                    deliveryMethod === "pickup" && styles.segmentTextActive,
                  ]}
                >
                  Store Pickup
                </Text>
              </TouchableOpacity>
            </View>

            {/* Address or Store Pickup Card */}
            {deliveryMethod === "delivery" ? (
              <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.cardTitle}>Delivery Address</Text>
                  <TouchableOpacity
                    onPress={() => addressSheetRef.current?.open?.()}
                    hitSlop={8}
                  >
                    <Text style={styles.addNewText}>+ Add new</Text>
                  </TouchableOpacity>
                </View>

                {loadingAddresses ? (
                  <ActivityIndicator color={BRAND_BROWN} style={{ marginVertical: 20 }} />
                ) : addresses.length === 0 ? (
                  <TouchableOpacity
                    style={styles.emptyAddressBtn}
                    onPress={() => addressSheetRef.current?.open?.()}
                  >
                    <Ionicons name="add-circle-outline" size={20} color={BRAND_BROWN} />
                    <Text style={styles.emptyAddressText}>Add a delivery address</Text>
                  </TouchableOpacity>
                ) : (
                  addresses.map((addr) => {
                    const isSelected = addr.id === selectedAddress?.id;
                    const fullName = [addr.firstName, addr.lastName].filter(Boolean).join(" ") || user?.name || "Customer";
                    const line = [addr.address1, addr.address2, addr.city, addr.province, addr.zip]
                      .filter(Boolean)
                      .join(", ");
                    return (
                      <TouchableOpacity
                        key={addr.id}
                        style={[
                          styles.addressCard,
                          isSelected ? styles.addressCardSelected : styles.addressCardIdle,
                        ]}
                        onPress={() => setSelectedAddressId(addr.id)}
                        activeOpacity={0.85}
                      >
                        <View style={styles.radioOuter}>
                          {isSelected && <View style={styles.radioInner} />}
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                              <Text style={styles.addressName} numberOfLines={1}>{fullName}</Text>
                              {addr.isDefault && (
                                <View style={styles.defaultPill}>
                                  <Text style={styles.defaultPillText}>Default</Text>
                                </View>
                              )}
                            </View>
                            <TouchableOpacity
                              onPress={() => addressSheetRef.current?.open?.(addr)}
                              hitSlop={8}
                            >
                              <Text style={styles.editAddrText}>Edit</Text>
                            </TouchableOpacity>
                          </View>
                          <Text style={styles.addressLine}>{line}</Text>
                          {Boolean(addr.phone) && (
                            <Text style={styles.addressPhone}>{addr.phone}</Text>
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>
            ) : (
              <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.cardTitle}>Pickup Store</Text>
                  <TouchableOpacity onPress={() => storeSheetRef.current?.open?.()} hitSlop={8}>
                    <Text style={styles.addNewText}>
                      {selectedStore ? "Change store" : "Select store"}
                    </Text>
                  </TouchableOpacity>
                </View>
                {selectedStore ? (
                  <View style={[styles.addressCard, styles.addressCardSelected]}>
                    <Ionicons name="storefront" size={18} color={BRAND_BROWN} style={{ marginTop: 2 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.addressName}>{getStoreName(selectedStore)}</Text>
                      <Text style={styles.addressLine}>
                        {[selectedStore.address || selectedStore.address1, selectedStore.city, selectedStore.zip]
                          .filter(Boolean)
                          .join(", ")}
                      </Text>
                    </View>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.emptyAddressBtn}
                    onPress={() => storeSheetRef.current?.open?.()}
                  >
                    <Ionicons name="storefront-outline" size={20} color={BRAND_BROWN} />
                    <Text style={styles.emptyAddressText}>Choose a Lucira store for pickup</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Summary Card */}
            <View style={styles.card}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Jewelry Value</Text>
                <Text style={styles.summaryVal}>₹{formatInr(currentPrice)}</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Balance ({tenureMonths} installments)</Text>
                <Text style={styles.summaryVal}>₹{formatInr(balance)}</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={[styles.summaryRow, { marginBottom: 0 }]}>
                <Text style={styles.summaryBoldLabel}>10% Advance Today</Text>
                <Text style={styles.summaryBoldVal}>₹{formatInr(advanceAmount)}</Text>
              </View>
            </View>

            {/* DGRP Terms Checkbox */}
            <Pressable
              style={styles.consentCard}
              onPress={() => setAgreedToTerms((v) => !v)}
            >
              <View style={[styles.checkbox, agreedToTerms && styles.checkboxChecked]}>
                {agreedToTerms && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
              </View>
              <Text style={styles.consentText}>
                I agree to the DGRP Terms &amp; Conditions, including 48-hour free cancellation,
                10% cancellation fee after 48 hours, and exchange-only policy after delivery.
              </Text>
            </Pressable>
          </ScrollView>
        )}

        {/* STEP 3: SUCCESS */}
        {step === 3 && (
          <View style={styles.successWrap}>
            <View style={styles.successIconWrap}>
              <Ionicons name="checkmark-circle" size={64} color="#15803D" />
            </View>
            <Text style={styles.successTitle}>Gold Rate Locked!</Text>
            <Text style={styles.successSub}>
              Your Double Gold Rate Protection plan for {productData.title} is active.
            </Text>
            <View style={[styles.card, { width: "100%", marginTop: 20 }]}>
              {Boolean(successPlan?.plan_code) && (
                <View style={styles.breakdownRow}>
                  <Text style={styles.breakdownLabel}>Plan Code</Text>
                  <Text style={styles.breakdownValue}>{successPlan.plan_code}</Text>
                </View>
              )}
              <View style={styles.breakdownRow}>
                <Text style={styles.breakdownLabel}>Advance Paid (10%)</Text>
                <Text style={styles.breakdownValue}>₹{formatInr(advanceAmount)}</Text>
              </View>
              <View style={styles.breakdownRow}>
                <Text style={styles.breakdownLabel}>Monthly Installment</Text>
                <Text style={styles.breakdownValue}>
                  ₹{formatInr(monthlyEmi)} × {tenureMonths}
                </Text>
              </View>
              {firstDue && (
                <View style={[styles.breakdownRow, { marginBottom: 0 }]}>
                  <Text style={styles.breakdownLabel}>First Installment Due</Text>
                  <Text style={styles.breakdownValue}>{formatDgrpDate(firstDue.dueDate)}</Text>
                </View>
              )}
            </View>

            <TouchableOpacity
              style={styles.successPrimaryBtn}
              onPress={() => router.replace("/my-dgrp")}
              activeOpacity={0.85}
            >
              <Text style={styles.successPrimaryBtnText}>View My DGRP Plans</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.successSecondaryBtn}
              onPress={() => router.replace("/(tabs)")}
              activeOpacity={0.75}
            >
              <Text style={styles.successSecondaryBtnText}>Continue Shopping</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* STICKY BOTTOM CTA */}
        {step !== 3 && (
          <View style={[styles.stickyBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <View style={styles.stickyTopRow}>
              <View>
                <Text style={styles.stickySub}>
                  {step === 1 ? "Pay Today (10%)" : "10% Advance"}
                </Text>
                <Text style={styles.stickyPrice}>₹{formatInr(advanceAmount)}</Text>
              </View>

              {step === 1 ? (
                <TouchableOpacity
                  style={styles.primaryCta}
                  onPress={handleContinueFromStep1}
                  activeOpacity={0.88}
                >
                  <Text style={styles.primaryCtaText}>Continue →</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.primaryCta,
                    (!agreedToTerms || submitting) && styles.primaryCtaDisabled,
                  ]}
                  onPress={handlePayWithRazorpay}
                  disabled={!agreedToTerms || submitting}
                  activeOpacity={0.88}
                >
                  {submitting ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="lock-closed" size={15} color="#FFFFFF" style={{ marginRight: 8 }} />
                      <Text style={styles.primaryCtaText}>Pay with Razorpay</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.trustFooterRow}>
              <Ionicons name="shield-checkmark" size={14} color="#15803D" />
              <Text style={styles.trustFooterText}>
                {step === 1
                  ? "0% interest · 48h free cancellation · Secured by Razorpay"
                  : "UPI, Cards, Netbanking & Wallets via Razorpay"}
              </Text>
            </View>
          </View>
        )}

        {/* SHEETS & RAZORPAY MODAL */}
        <AddressFormSheet
          ref={addressSheetRef}
          token={accessToken}
          reload={loadAddresses}
        />
        <StoreSelectionSheet
          ref={storeSheetRef}
          selectedId={selectedStore?.id || selectedStore?._id}
          onSelect={(store) => setSelectedStore(store)}
        />
        <DgrpRazorpayModal
          visible={razorpayVisible}
          options={razorpayOptions}
          title="Complete DGRP Advance Payment"
          onSuccess={handleRazorpaySuccess}
          onDismiss={handleRazorpayDismiss}
          onError={handleRazorpayError}
        />
      </SafeAreaView>
    </BottomSheetModalProvider>
  );
}

const CARD_SHADOW = Platform.select({
  ios: {
    shadowColor: "#270F05",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.045,
    shadowRadius: 10,
  },
  android: {
    elevation: 1,
  },
  default: {},
});

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: THEME.pageBg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    gap: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F4F2F0",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    ...CART_TYPE.pageTitle,
    fontSize: 15,
  },
  stepPill: {
    backgroundColor: "#F4F2F0",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  stepPillText: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 11,
    fontWeight: "600",
    color: THEME.brand,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
  },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 16,
    padding: 18,
    ...CARD_SHADOW,
  },
  planTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  thumbWrap: {
    width: 72,
    height: 72,
    borderRadius: 12,
    backgroundColor: "#FAFAFA",
    borderWidth: 1,
    borderColor: "#F1ECE9",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumb: {
    width: 72,
    height: 72,
  },
  planOverline: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 1,
    color: CART_INK.secondary,
    marginBottom: 2,
  },
  planMonthly: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 20,
    fontWeight: "700",
    color: CART_INK.primary,
    fontVariant: ["tabular-nums"],
  },
  planPerMonth: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 12,
    fontWeight: "500",
    color: CART_INK.secondary,
    marginLeft: 2,
  },
  planSub: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 11.5,
    color: CART_INK.secondary,
    marginTop: 2,
  },
  planProductName: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 11.5,
    color: CART_INK.tertiary,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: THEME.border,
    marginVertical: 14,
  },
  breakdownRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    gap: 12,
  },
  breakdownLabel: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 12,
    color: CART_INK.secondary,
  },
  breakdownValue: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 12.5,
    fontWeight: "600",
    color: CART_INK.primary,
    fontVariant: ["tabular-nums"],
  },
  freeText: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 12.5,
    fontWeight: "600",
    color: CART_INK.success,
  },
  sectionTitle: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 14,
    fontWeight: "600",
    color: CART_INK.primary,
    marginTop: 4,
  },
  sectionSub: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 11.5,
    color: CART_INK.secondary,
    marginTop: -8,
  },
  simRow: {
    flexDirection: "row",
    gap: 12,
  },
  simCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 13,
    ...CARD_SHADOW,
  },
  simHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 10,
  },
  simHeading: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 11.5,
    fontWeight: "600",
    flexShrink: 1,
  },
  simBoxWarm: {
    backgroundColor: "#F6F4F2",
    borderRadius: 11,
    paddingVertical: 10,
    paddingHorizontal: 11,
  },
  simBoxGreen: {
    backgroundColor: "#E9F7EF",
    borderRadius: 11,
    paddingVertical: 10,
    paddingHorizontal: 11,
  },
  simBoxLabel: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 11,
    color: CART_INK.secondary,
    marginBottom: 3,
  },
  simBoxValueDark: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 12.5,
    fontWeight: "600",
    color: CART_INK.primary,
  },
  simBoxValueGreen: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 12.5,
    fontWeight: "600",
    color: CART_INK.success,
  },
  termsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    overflow: "hidden",
    ...CARD_SHADOW,
  },
  termsHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  termsIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: THEME.warmTint,
    alignItems: "center",
    justifyContent: "center",
  },
  termsTitle: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 13,
    fontWeight: "600",
    color: CART_INK.primary,
  },
  termsSub: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 11,
    color: CART_INK.tertiary,
    marginTop: 2,
  },
  termsBody: {
    paddingHorizontal: 15,
    paddingBottom: 15,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    gap: 7,
  },
  termBulletRow: {
    flexDirection: "row",
    gap: 8,
  },
  termDot: {
    color: THEME.brand,
    fontSize: 12,
    lineHeight: 17,
  },
  termText: {
    flex: 1,
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 11.5,
    lineHeight: 17,
    color: CART_INK.secondary,
  },
  segmentWrap: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 5,
    gap: 6,
    ...CARD_SHADOW,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 12,
    borderRadius: 10,
  },
  segmentBtnActive: {
    backgroundColor: THEME.brand,
  },
  segmentText: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 12.5,
    fontWeight: "600",
    color: CART_INK.primary,
  },
  segmentTextActive: {
    color: "#FFFFFF",
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  cardTitle: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 13.5,
    fontWeight: "600",
    color: CART_INK.primary,
  },
  addNewText: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 12,
    fontWeight: "600",
    color: CART_INK.link,
  },
  editAddrText: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 11.5,
    fontWeight: "600",
    color: CART_INK.link,
    marginLeft: 8,
  },
  addressCard: {
    flexDirection: "row",
    gap: 12,
    padding: 14,
    borderRadius: 13,
    marginBottom: 10,
  },
  addressCardSelected: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1.4,
    borderColor: THEME.brand,
  },
  addressCardIdle: {
    backgroundColor: "#F7F6F5",
    borderWidth: 1,
    borderColor: "#ECE8E5",
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.6,
    borderColor: THEME.brand,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: THEME.brand,
  },
  addressName: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 13,
    fontWeight: "600",
    color: CART_INK.primary,
  },
  defaultPill: {
    backgroundColor: "#F2EFED",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  defaultPillText: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 10,
    fontWeight: "600",
    color: THEME.brand,
  },
  addressLine: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 12,
    lineHeight: 17,
    color: CART_INK.secondary,
  },
  addressPhone: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 11.5,
    color: CART_INK.tertiary,
    marginTop: 4,
  },
  emptyAddressBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: THEME.warmSurface,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: THEME.inputBorder,
  },
  emptyAddressText: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 14,
    fontWeight: "600",
    color: THEME.brand,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 7,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: THEME.border,
    marginVertical: 4,
  },
  summaryLabel: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 12.5,
    color: CART_INK.secondary,
  },
  summaryVal: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 13,
    fontWeight: "600",
    color: CART_INK.primary,
    fontVariant: ["tabular-nums"],
  },
  summaryBoldLabel: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 13.5,
    fontWeight: "600",
    color: CART_INK.primary,
  },
  summaryBoldVal: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 14.5,
    fontWeight: "700",
    color: CART_INK.primary,
    fontVariant: ["tabular-nums"],
  },
  consentCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    ...CARD_SHADOW,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: THEME.checkboxOff,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: THEME.brand,
    borderColor: THEME.brand,
  },
  consentText: {
    flex: 1,
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 11.5,
    lineHeight: 17,
    color: CART_INK.secondary,
  },
  stickyBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    paddingHorizontal: 16,
    paddingTop: 12,
    ...Platform.select({
      ios: { shadowColor: "#270F05", shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.06, shadowRadius: 10 },
      android: { elevation: 10 },
      default: {},
    }),
  },
  stickyTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  stickySub: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 11,
    color: CART_INK.secondary,
  },
  stickyPrice: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 17.5,
    fontWeight: "700",
    color: CART_INK.primary,
    marginTop: 1,
    fontVariant: ["tabular-nums"],
  },
  primaryCta: {
    flex: 1,
    height: 46,
    borderRadius: 13,
    backgroundColor: THEME.brand,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryCtaDisabled: {
    backgroundColor: BRAND_BROWN_DISABLED,
  },
  primaryCtaText: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 13.5,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  trustFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    marginTop: 8,
  },
  trustFooterText: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 10.5,
    color: CART_INK.secondary,
  },
  successWrap: {
    flex: 1,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  successIconWrap: {
    marginBottom: 12,
  },
  successTitle: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 24,
    fontWeight: "700",
    color: CART_INK.primary,
  },
  successSub: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 14,
    color: CART_INK.secondary,
    textAlign: "center",
    marginTop: 6,
  },
  successPrimaryBtn: {
    width: "100%",
    height: 50,
    borderRadius: 14,
    backgroundColor: THEME.brand,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 22,
  },
  successPrimaryBtnText: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  successSecondaryBtn: {
    marginTop: 14,
    paddingVertical: 10,
  },
  successSecondaryBtnText: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 14,
    fontWeight: "600",
    color: THEME.brand,
  },
});
