import React, { useState, useEffect, useRef, useMemo } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator, Platform, Modal, Pressable, StatusBar, Linking, AppState } from "react-native";
import { Image } from "expo-image";
import { useRouter, useFocusEffect, Redirect } from "expo-router";
import AppHeader from "@/components/AppHeader";
import CheckoutHeader from "@/components/CheckoutHeader";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, FontAwesome5, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSelector, useDispatch } from "react-redux";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { clearCart, setCartData, applyCoupon, removeCoupon, applyPoints, removePoints } from "@/store/slices/cartSlice";
import { API_BASE_URL, getCartSessionId, fetchCartApi } from "@/lib/api";
import { WebView } from 'react-native-webview';
import { PaymentSkeleton } from "@/components/CheckoutSkeletons";
import { formatAddressLines } from "@/lib/formatAddress";
import { COLORS } from "@/constants/colors";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import Toast from "react-native-toast-message";
import CouponSheet from "@/components/CouponSheet";
import { calculateCouponDiscount, isCouponApplicable } from "@/lib/coupons";
import { getCartItemDispatchText } from "@/lib/dispatch";
import { isFreeGiftItem } from "@/lib/freeGifts";
import {
  pushPageView,
  pushPromoClick,
  logAddPaymentInfo,
  pushPaymentFailure,
  mapCartLine,
} from "@/lib/analytics";

function buildCouponPayloadItems(items = []) {
  return (items || []).map((line) => ({
    id: line?.merchandise?.id,
    variantId: line?.merchandise?.id,
    productId: line?.merchandise?.product?.id,
    shopifyId: line?.merchandise?.product?.id,
    price: Number(line?.merchandise?.price?.amount || 0),
    quantity: Number(line?.quantity || 1),
    handle: line?.merchandise?.product?.handle,
    title: line?.merchandise?.product?.title,
    type: line?.merchandise?.product?.productType || line?.merchandise?.product?.type,
    category: line?.merchandise?.product?.productType || line?.merchandise?.product?.type,
    tags: line?.merchandise?.product?.tags || line?.tags || [],
    properties: line?.properties || line?.customAttributes || {},
    diamondTotalPcs: line?.diamondTotalPcs || 0,
    diamondCharges: line?.diamondCharges || 0,
    makingCharges: line?.makingCharges || 0,
    merchandise: line?.merchandise
  }));
}

export default function CheckoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  // Default: Pay with UPI via Razorpay (falls back to full Razorpay options above ₹1,00,000).
  const [selectedGateway, setSelectedGateway] = useState("upi");
  const [shippingData, setShippingData] = useState(null);
  const [loadingPayment, setLoadingPayment] = useState(false);
  const [priceProtectionSeconds, setPriceProtectionSeconds] = useState(600);
  const [showPriceProtection, setShowPriceProtection] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setPriceProtectionSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };
  const [checkoutValidated, setCheckoutValidated] = useState(false);
  const [loadingSync, setLoadingSync] = useState(false);
  const scrollRef = useRef(null);
  const summaryYRef = useRef(0);
  const [razorpayOptions, setRazorpayOptions] = useState(null);
  const [isRazorpayModalVisible, setIsRazorpayModalVisible] = useState(false);
  // Razorpay: server-side order check while the sheet is open / after returning from a UPI app.
  const razorpayOptionsRef = useRef(null);
  const razorpayPollRef = useRef(null);
  const razorpayCheckingRef = useRef(false);
  const razorpayDoneRef = useRef(false);
  const couponRef = useRef(null);
  const [pointsData, setPointsData] = useState(null);
  const [loadingPoints, setLoadingPoints] = useState(false);

  const cartItems = useSelector((s) => s.cart.items) || [];
  const user = useSelector((s) => s.auth?.user);
  const userToken = useSelector((s) => s.auth?.accessToken);
  const isLoggedIn = useSelector((s) => s.auth?.isLoggedIn);
  const coupon = useSelector((s) => s.cart?.coupon);
  const nectorPoints = useSelector((s) => s.cart?.nectorPoints);

  // Route Guard: Redirect unauthenticated users immediately to homepage
  useEffect(() => {
    if (!isLoggedIn && !userToken && !user?.id) {
      router.replace("/");
    }
  }, [isLoggedIn, userToken, user?.id, router]);

  useEffect(() => {
    pushPageView({
      page_name: "Payment",
      location_id: "payment",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  const isInsuranceLine = (item) => {
    const vid = String(item?.merchandise?.id || item?.variantId || "").replace(/.*ProductVariant\//i, "").trim();
    return vid === "47709366026458";
  };

  const productItems = cartItems.filter(
    (item) => !isInsuranceLine(item) && !isFreeGiftItem(item),
  );

  const freeGiftItem = cartItems.find((item) => isFreeGiftItem(item));

  const freeGiftDisplayTitle = useMemo(() => {
    if (!freeGiftItem) return "Free 100 mg gold coin (1)";
    const raw = String(
      freeGiftItem.title ||
      freeGiftItem.merchandise?.product?.title ||
      freeGiftItem.merchandise?.title ||
      "100 mg gold coin"
    ).trim();
    const titleWithFree = raw.toLowerCase().startsWith("free") ? raw : `Free ${raw}`;
    const qty = Number(freeGiftItem.quantity || freeGiftItem.qty || 1);
    return `${titleWithFree} (${qty})`;
  }, [freeGiftItem]);

  const subtotal = cartItems.reduce((acc, line) => {
    if (isFreeGiftItem(line)) return acc;
    const price = Number(line?.merchandise?.price?.amount || line?.price) || 0;
    return acc + price * line.quantity;
  }, 0);

  const productSubtotal = shippingData?.productSubtotal || subtotal - (shippingData?.insuranceAmount || 0);
  const fallbackDiscount = coupon ? calculateCouponDiscount(coupon, buildCouponPayloadItems(productItems), productSubtotal) : 0;
  const fallbackPointsDiscount = nectorPoints ? Number(nectorPoints.fiat_value || 0) : 0;
  
  // Partial COD limits
  const insuranceAmount = shippingData?.insuranceAmount || 0;
  const finalTotal = Math.max(0, productSubtotal - fallbackDiscount - fallbackPointsDiscount) + insuranceAmount;
  const isPartialCodEligible = finalTotal > 0 && finalTotal <= 50000;
  const partialCodPrepaid = isPartialCodEligible ? Math.round(finalTotal * 0.2) : 0;
  const partialCodAmount = isPartialCodEligible ? finalTotal - partialCodPrepaid : 0;
  // UPI full payment only up to ₹1,00,000.
  const isUpiEligible = finalTotal > 0 && finalTotal <= 100000;

  const getDispatchText = (item) => getCartItemDispatchText(item);

  const effectiveGateway =
    finalTotal <= 0
      ? selectedGateway
      : selectedGateway === "partial_cod" && !isPartialCodEligible
        ? isUpiEligible
          ? "upi"
          : "razorpay"
        : selectedGateway === "upi" && !isUpiEligible
          ? "razorpay"
          : selectedGateway;

  const stopRazorpayPolling = () => {
    if (razorpayPollRef.current) {
      clearInterval(razorpayPollRef.current);
      razorpayPollRef.current = null;
    }
  };

  const concludeRazorpaySuccess = async ({ paymentId, orderId, shopifyOrderId, shopifyOrderName }) => {
    if (razorpayDoneRef.current) return;
    razorpayDoneRef.current = true;
    stopRazorpayPolling();
    setIsRazorpayModalVisible(false);
    setRazorpayOptions(null);
    razorpayOptionsRef.current = null;
    dispatch(clearCart());
    await AsyncStorage.setItem("checkout_payment_result", JSON.stringify({
      status: "success",
      paymentId: paymentId || "",
      orderId: orderId || "",
      shopifyOrderId: shopifyOrderId || "",
      shopifyOrderName: shopifyOrderName || "",
      totalAmount: finalTotal,
      items: (cartItems || []).map(mapCartLine),
      coupon: coupon?.code || "",
    }));
    router.replace("/checkout/success");
  };

  // Ask the backend whether this Razorpay order is paid (and let it finalize the Shopify order).
  // Returns "COMPLETED" | "PENDING" | "BUSY" | "DONE".
  const checkRazorpayOrder = async (opts) => {
    if (!opts?.order_id || razorpayDoneRef.current) return "DONE";
    if (razorpayCheckingRef.current) return "BUSY";
    razorpayCheckingRef.current = true;
    try {
      const res = await fetch(`${API_BASE_URL}/api/checkout/razorpay/check-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpayOrderId: opts.order_id,
          userId: opts.userId,
          sessionId: opts.sessionId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success && data?.state === "COMPLETED") {
        await concludeRazorpaySuccess({
          paymentId: data.paymentId,
          orderId: opts.order_id,
          shopifyOrderId: data.shopifyOrderId,
          shopifyOrderName: data.shopifyOrderName,
        });
        return "COMPLETED";
      }
      return "PENDING";
    } catch (_e) {
      return "PENDING";
    } finally {
      razorpayCheckingRef.current = false;
    }
  };

  // Back from the UPI app → check right away (timers pause while the app is in the background).
  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (next !== "active") return;
      if (razorpayOptionsRef.current?.order_id && !razorpayDoneRef.current) {
        checkRazorpayOrder(razorpayOptionsRef.current);
      }
    });
    return () => {
      sub.remove();
      if (razorpayPollRef.current) clearInterval(razorpayPollRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    razorpayOptionsRef.current = razorpayOptions;
  }, [razorpayOptions]);

  // While the Razorpay sheet is open, ask the server every few seconds whether the order
  // is already paid (the server finalizes the Shopify order itself, even if the sheet's
  // JS callback is lost after switching to a UPI app).
  useEffect(() => {
    if (!isRazorpayModalVisible || !razorpayOptions?.order_id) return undefined;
    if (razorpayPollRef.current) clearInterval(razorpayPollRef.current);
    razorpayPollRef.current = setInterval(() => {
      checkRazorpayOrder(razorpayOptionsRef.current);
    }, 4000);
    return () => {
      if (razorpayPollRef.current) {
        clearInterval(razorpayPollRef.current);
        razorpayPollRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRazorpayModalVisible, razorpayOptions?.order_id]);

  const currentUserId = user?.id;
  useFocusEffect(
    React.useCallback(() => {
      const syncCart = async () => {
        try {
          setLoadingSync(true);
          const sessionId = await getCartSessionId();
          if (sessionId || currentUserId) {
            const data = await fetchCartApi({ userId: currentUserId, sessionId });
            dispatch(setCartData(data));
            const payloadCart = data?.data?.cart || data?.cart || data || {};
            const rawItems = payloadCart.lines?.edges?.map(edge => edge.node) || payloadCart.lines?.nodes || payloadCart.items || [];
            
            // Only redirect if it's truly empty
            if (!rawItems || rawItems.length === 0) {
              router.replace("/checkout/cart");
            }
          }
        } catch (error) {
          console.error("Failed to sync cart on payment screen", error);
        } finally {
          setLoadingSync(false);
        }
      };
      syncCart();
    }, [currentUserId, dispatch, router])
  );

  useEffect(() => {
    if (productItems.length === 0) {
      if (coupon) dispatch(removeCoupon());
      if (nectorPoints) dispatch(removePoints());
    } else if (coupon) {
      if (!isCouponApplicable(coupon, buildCouponPayloadItems(productItems))) {
        dispatch(removeCoupon());
        Toast.show({
          type: "error",
          text1: "Coupon removed",
          text2: "This coupon is no longer applicable to items in your cart"
        });
      }
    }
  }, [productItems, coupon, nectorPoints, dispatch]);

  useEffect(() => {
    if (!user?.id && coupon) {
      dispatch(removeCoupon());
    }
    if (!user?.id && nectorPoints) {
      dispatch(removePoints());
    }
  }, [user?.id, coupon, nectorPoints]);

  useEffect(() => {
    const loadShipping = async () => {
      if (productItems.length === 0) {
        router.replace("/checkout/cart");
        return;
      }

      try {
        const data = await AsyncStorage.getItem("checkout_shipping_address");
        const parsed = data ? JSON.parse(data) : null;
        const hasShippingAddress = Boolean(parsed?.shippingAddress);
        const hasBillingAddress = Boolean(parsed?.billingAddress);

        if (!hasShippingAddress || !hasBillingAddress) {
          router.replace("/checkout/shipping");
          return;
        }

        setShippingData(parsed);
        setCheckoutValidated(true);
      } catch (error) {
        router.replace("/checkout/shipping");
      }
    };
    loadShipping();
  }, [router]);

  const hasDiamondJewellery = React.useMemo(() => {
    return cartItems.reduce((acc, item) => {
      const type = (item?.merchandise?.product?.productType || "").toLowerCase();
      const productTitle = (item?.merchandise?.product?.title || "").toLowerCase();
      const variantTitle = (item?.merchandise?.title || "").toLowerCase();
      const hasDiamondCharges = !!item.diamondCharges;
      
      const isDiamond = type.includes("diamond") || productTitle.includes("diamond") || variantTitle.includes("diamond") ||
                        type.includes("solitaire") || productTitle.includes("solitaire") || variantTitle.includes("solitaire") ||
                        type.includes("gemstone") || productTitle.includes("gemstone") || variantTitle.includes("gemstone") ||
                        hasDiamondCharges;

      const variantId = item?.merchandise?.id;
      const isGoldCoin = variantId === "gid://shopify/ProductVariant/47661824082138";
      const isInsurance = variantId === "gid://shopify/ProductVariant/47709366026458";

      if (isDiamond && !isGoldCoin && !isInsurance) {
        return acc + (Number(item?.merchandise?.price?.amount || 0) * Number(item.quantity || 1));
      }
      return acc;
    }, 0) > 0;
  }, [cartItems]);

  useEffect(() => {
    const fetchPoints = async () => {
      if (!user?.id) return;
      try {
        setLoadingPoints(true);
        const data = await fetch(`${API_BASE_URL}/api/customer/nector-checkout`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: user.id, amount: Math.max(subtotal || 0, 1) })
        }).then(res => res.json());

        const points = data?.data || data;
        if (data?.meta?.code === 200 || points?.points_balance !== undefined) {
          setPointsData(points);
        }
      } catch (e) {
        console.error("Error fetching nector points:", e);
      } finally {
        setLoadingPoints(false);
      }
    };
    if (subtotal > 0 && !pointsData) {
      fetchPoints();
    }
  }, [user?.id, subtotal]);

  const handleApplyPoints = () => {
    if (!hasDiamondJewellery) {
      Toast.show({ type: "info", text1: "Loyalty points can only be applied to Diamond Jewellery." });
      return;
    }
    if (!pointsData?.promotions?.[0]) {
      Toast.show({ type: "info", text1: "No available promotions to apply" });
      return;
    }
    if (coupon) {
      dispatch(removeCoupon());
      Toast.show({ type: "info", text1: "Coupon removed. Only one discount applies." });
    }
    const promotion = pointsData.promotions[0];
    dispatch(applyPoints({
      id: promotion.id || `nector_${Date.now()}`,
      coin_value: promotion.coin_value,
      fiat_value: promotion.fiat_value,
      points_label: pointsData.points_label || "Lucira Coins"
    }));
    pushPromoClick({
      creative_name: "Payment Apply Loyalty Points",
      promo_id: String(promotion.id || "nector_points"),
      promo_name: pointsData?.points_label || "Lucira Coins",
      location_id: "payment",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    Toast.show({ type: "success", text1: "Coins applied", text2: `₹${Number(promotion.fiat_value || 0).toLocaleString("en-IN")} off using ${Number(promotion.coin_value || 0).toLocaleString("en-IN")} Lucira Coins` });
  };

  const handleApplyCoupon = async (code) => {
    const normalizedCode = String(code || "").trim();
    if (!normalizedCode) return false;
    try {
      const response = await fetch(`${API_BASE_URL}/api/cart/coupon/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ couponCode: normalizedCode, items: buildCouponPayloadItems(productItems) })
      });
      const data = await response.json();
      if (response.ok) {
        if (nectorPoints) dispatch(removePoints());
        dispatch(applyCoupon(data));
        pushPromoClick({
          creative_name: "Payment Apply Coupon",
          promo_id: normalizedCode,
          promo_name: normalizedCode,
          location_id: "payment",
          source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
        });
        Toast.show({ type: "success", text1: "Coupon applied" });
        return true;
      } else {
        Toast.show({ type: "error", text1: "Coupon not applied", text2: data?.error || "Invalid coupon" });
        return false;
      }
    } catch (err) {
      Toast.show({ type: "error", text1: "Coupon failed" });
      return false;
    }
  };

  // UPI app links from the Razorpay page (upi://, phonepe://, tez://, gpay://, paytmmp://, intent://…)
  // must open outside the WebView.
  const openUpiAppUrl = async (url) => {
    let target = url;
    let fallback = null;
    if (url.startsWith("intent://")) {
      const hashIndex = url.indexOf("#Intent;");
      const path = url.slice("intent://".length, hashIndex > -1 ? hashIndex : undefined);
      const params = hashIndex > -1 ? url.slice(hashIndex + "#Intent;".length) : "";
      const scheme = params.match(/(?:^|;)scheme=([^;]+)/)?.[1];
      const fallbackParam = params.match(/(?:^|;)S\.browser_fallback_url=([^;]+)/)?.[1];
      if (fallbackParam) fallback = decodeURIComponent(fallbackParam);
      target = scheme ? `${scheme}://${path}` : fallback || url;
    }
    try {
      await Linking.openURL(target);
    } catch (_e) {
      if (fallback) {
        try {
          await Linking.openURL(fallback);
          return;
        } catch (_e2) {
          // fall through to the message
        }
      }
      Alert.alert("UPI app not found", "Install a UPI app such as PhonePe, Google Pay or Paytm, or pay with a UPI ID or QR code on this page.");
    }
  };

  const handleRazorpayNavigation = (request) => {
    const url = String(request?.url || "");
    if (!url || /^javascript:/i.test(url)) return false;
    if (/^(https?|about|data|blob):/i.test(url)) return true;
    openUpiAppUrl(url);
    return false;
  };

  const handleCloseRazorpayModal = async () => {
    const currentOpts = razorpayOptionsRef.current || razorpayOptions;
    setIsRazorpayModalVisible(false);
    stopRazorpayPolling();
    const state = await checkRazorpayOrder(currentOpts);
    if (state === "COMPLETED" || razorpayDoneRef.current) return;
    setLoadingPayment(false);
    setRazorpayOptions(null);
    razorpayOptionsRef.current = null;
  };

  const handlePayNow = async () => {
    try {
      if (!isLoggedIn && !userToken && !user?.id) {
        Alert.alert("Login Required", "Please sign in to complete payment.");
        router.replace("/");
        return;
      }

      if (Platform.OS === 'web') {
        Alert.alert(
          "Environment Not Supported",
          "Razorpay native checkout does not support Web. Please test on an iOS or Android device/emulator.",
          [{ text: "OK" }]
        );
        return;
      }

      const promoName =
        effectiveGateway === "upi"
          ? "Razorpay UPI"
          : effectiveGateway === "partial_cod"
            ? "Partial COD"
            : "Razorpay Secure";
      const analyticsPaymentMethod =
        effectiveGateway === "upi"
          ? "Razorpay UPI"
          : effectiveGateway === "partial_cod"
            ? "Partial COD"
            : "Razorpay";

      pushPromoClick({
        creative_name: "Payment Place Order CTA",
        promo_id: "pay_now",
        promo_name: promoName,
        location_id: "payment",
        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
      });

      // Website add_payment_info items are every cart line (insurance and free gifts too).
      const normalizedItems = (cartItems || []).map(mapCartLine);

      logAddPaymentInfo({
        paymentMethod: analyticsPaymentMethod,
        totalAmount: finalTotal,
        items: normalizedItems,
        coupon: coupon?.code || "",
        currency: "INR",
        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
      });

      setLoadingPayment(true);
      await AsyncStorage.removeItem("checkout_payment_result");
      const sessionId = await getCartSessionId();
      const userId = user?.id || await AsyncStorage.getItem("userId");

      const apiPaymentType = effectiveGateway === "partial_cod" ? "partial_cod" : "razorpay";

      const response = await fetch(`${API_BASE_URL}/api/checkout/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          sessionId,
          shippingAddress: shippingData?.shippingAddress || null,
          billingAddress: shippingData?.billingAddress || null,
          deliveryType: shippingData?.deliveryType || "ship",
          selectedStore: shippingData?.selectedStore || null,
          customer: user,
          appliedCoupon: coupon,
          nectorPoints,
          paymentMethod: { type: apiPaymentType },
          orderSource: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
          order_source: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
        }),
      });

      const data = await response.json();
      
      if (!response.ok) {
         throw new Error(data.error || "Payment initialization failed");
      }

      const allowUpi = effectiveGateway !== "razorpay";
      const methodConfig =
        effectiveGateway === "upi"
          ? { upi: true, upi_intent: true, qr: true, card: false, netbanking: false, wallet: false, emi: false, paylater: false }
          : effectiveGateway === "partial_cod"
            ? { upi: true, upi_intent: true, qr: true, card: true, netbanking: true, wallet: true, emi: false }
            : { upi: false, upi_intent: false, qr: false, card: true, netbanking: true, wallet: true, emi: true };

      const options = {
        key: data.key,
        amount: data.amount,
        currency: "INR",
        name: "Lucira",
        order_id: data.orderId,
        theme: { color: COLORS.checkoutRazorpayTheme },
        // Only enable UPI intent in the WebView when UPI is allowed; Full payment disables UPI completely.
        ...(allowUpi
          ? { webview_intent: true }
          : {
              config: {
                display: {
                  hide: [{ method: "upi" }],
                  preferences: { show_default_blocks: true },
                },
              },
            }),
        method: methodConfig,
        prefill: {
          email: user?.email || "",
          contact: user?.phone || shippingData?.shippingAddress?.phone || ""
        }
      };

      setRazorpayOptions({
        ...options,
        draftId: data.draftId,
        sessionId,
        userId,
        paymentMethod: data.paymentMethod
      });
      razorpayDoneRef.current = false;
      setIsRazorpayModalVisible(true);
    } catch (err) {
      Alert.alert("Error", err.message || "Failed to start payment");
      setLoadingPayment(false);
    }
  };

  const handleWebViewMessage = async (event) => {
    try {
      const { event: rzpEvent, data } = JSON.parse(event.nativeEvent.data);
      if (rzpEvent === 'success') {
        if (razorpayDoneRef.current) return;
        stopRazorpayPolling();
        const opts = razorpayOptions || razorpayOptionsRef.current || {};
        setIsRazorpayModalVisible(false);
        setLoadingPayment(true);

        let verifyRes = null;
        let verifyData = {};
        try {
          verifyRes = await fetch(`${API_BASE_URL}/api/checkout/verify-payment`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              userId: opts.userId,
              sessionId: opts.sessionId,
              razorpayOrderId: data.razorpay_order_id,
              razorpayPaymentId: data.razorpay_payment_id,
              razorpaySignature: data.razorpay_signature,
              draftId: opts.draftId,
              paymentMethod: opts.paymentMethod || { type: effectiveGateway === "partial_cod" ? "partial_cod" : "razorpay" },
              shippingAddress: shippingData?.shippingAddress,
              billingAddress: shippingData?.billingAddress,
              deliveryType: shippingData?.deliveryType || "ship",
              selectedStore: shippingData?.selectedStore || null,
              customer: user,
              nectorPoints,
              orderSource: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
              order_source: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
            }),
          });
          verifyData = await verifyRes.json().catch(() => ({}));
        } catch (_networkErr) {
          verifyRes = null;
        }

        if (verifyRes?.ok && verifyData?.success !== false) {
          await concludeRazorpaySuccess({
            paymentId: data.razorpay_payment_id,
            orderId: data.razorpay_order_id,
            shopifyOrderId: verifyData?.shopifyOrderId,
            shopifyOrderName: verifyData?.shopifyOrderName,
          });
          return;
        }

        // Verify call failed or the network dropped: the server finalizes paid orders on its
        // own, so ask it a few times before showing a failure.
        for (let i = 0; i < 4; i += 1) {
          const state = await checkRazorpayOrder({ ...opts, order_id: data.razorpay_order_id || opts.order_id });
          if (state === "COMPLETED" || razorpayDoneRef.current) return;
          await new Promise((resolve) => setTimeout(resolve, 2500));
        }

        setRazorpayOptions(null);
        await AsyncStorage.setItem("checkout_payment_result", JSON.stringify({
          status: "failure",
          paymentId: data.razorpay_payment_id,
          orderId: data.razorpay_order_id,
          totalAmount: finalTotal,
          items: (cartItems || []).map(mapCartLine),
        }));
        router.replace("/checkout/failure");
      } else if (rzpEvent === 'error') {
        // Website "Payment failure" dataLayer event (GTM does not send it to GA4).
        pushPaymentFailure({
          currency: "INR",
          value: finalTotal,
          error_message: data?.description || data?.reason || data?.message || "Payment failed. Please try again.",
          coupon: coupon?.code || "NA",
          items: (cartItems || []).map(mapCartLine),
        });
        // WebEngage "Payment Failure for COD order" (backend re-checks with Razorpay).
        const failedPaymentId = data?.metadata?.payment_id;
        if (effectiveGateway === "partial_cod" && failedPaymentId) {
          fetch(`${API_BASE_URL}/api/order-events/payment-failure`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              paymentId: failedPaymentId,
              paymentMethod: "partial_cod",
              orderTotal: finalTotal,
              source: Platform.OS === "ios" ? "iOS" : "Android",
            }),
          }).catch(() => {});
        }
        stopRazorpayPolling();
        setIsRazorpayModalVisible(false);
        Alert.alert("Payment Failed", data?.description || data?.message || "Payment cancelled");
        setLoadingPayment(false);
        setRazorpayOptions(null);
        razorpayOptionsRef.current = null;
      } else if (rzpEvent === 'dismiss') {
        setIsRazorpayModalVisible(false);
        stopRazorpayPolling();
        // One last check: the payment may have succeeded right as the sheet was closed.
        const state = await checkRazorpayOrder(razorpayOptionsRef.current);
        if (state === "COMPLETED" || razorpayDoneRef.current) return;
        setLoadingPayment(false);
        setRazorpayOptions(null);
      }
    } catch (e) {
      console.error("WebView Message Error:", e);
      setIsRazorpayModalVisible(false);
      setLoadingPayment(false);
    }
  };

  const hasSession = Boolean((isLoggedIn && userToken) || user?.id);
  if (!hasSession) {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.replace("/");
    }
    return <Redirect href="/" />;
  }

  if (!checkoutValidated || loadingSync) {
    return (
      <SafeAreaView edges={["top"]} style={styles.safeArea}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <CheckoutHeader title="Payment" badgeText="Step 3/3" />
        <PaymentSkeleton insets={insets} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <CheckoutHeader
        title="Payment"
        badgeText="Step 3/3"
      />

      <View style={styles.container}>
        <ScrollView ref={scrollRef} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* DELIVERING TO + PRICE PROTECTION */}
        <View style={styles.deliveringCard}>
          <View style={styles.deliveringStrip}>
            <View style={styles.deliveringIconCircle}>
              <Ionicons
                name={shippingData?.deliveryType === "pickup" ? "storefront-outline" : "location-outline"}
                size={20}
                color="#000000"
              />
            </View>
            <View style={{ flex: 1, minWidth: 0, paddingTop: 4 }}>
              <Text style={styles.deliveringTitle} numberOfLines={1}>
                {shippingData?.deliveryType === "pickup"
                  ? `Pickup from ${shippingData?.selectedStore?.name || "Lucira Store"}`
                  : `Delivering to ${shippingData?.selectedAddress?.firstName || user?.firstName || "Customer"}`}
              </Text>
              <Text style={styles.deliveringSubtitle} numberOfLines={1}>
                {(() => {
                  const { street, locality } = formatAddressLines(
                    shippingData?.deliveryType === "pickup" ? shippingData?.selectedStore : shippingData?.selectedAddress,
                  );
                  return [street, locality].filter(Boolean).join(", ");
                })()}
              </Text>
            </View>
            <TouchableOpacity onPress={() => router.back()} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.deliveringChange}>Change</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={styles.priceProtectionBar}
            onPress={() => setShowPriceProtection(true)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="About price protection"
          >
            <Text style={styles.priceProtectionText}>
              Price Protection active for{" "}
              <Text style={styles.priceProtectionTimer}>{formatTimer(priceProtectionSeconds)}</Text> mins
            </Text>
            <Ionicons name="information-circle-outline" size={16} color="rgba(61, 43, 40, 0.8)" />
          </TouchableOpacity>
        </View>

        {/* PAYMENT OPTIONS */}
        <View style={styles.paymentOptionsSection}>
          <Text style={styles.sectionTitle}>PAYMENT OPTIONS</Text>

          <View style={styles.radioGroup}>
            {[
              {
                id: "upi",
                show: isUpiEligible,
                heading: "Pay with UPI",
                amount: `₹${finalTotal.toLocaleString("en-IN")}`,
                sub: "PhonePe, Google Pay, Paytm & any UPI app",
                upiLogo: true,
                promoName: "Razorpay UPI",
              },
              {
                id: "razorpay",
                show: true,
                heading: "Full payment",
                amount: `₹${finalTotal.toLocaleString("en-IN")}`,
                sub: "Cards, net banking & EMI",
                logos: true,
                promoName: "Razorpay Secure",
              },
              {
                id: "partial_cod",
                show: isPartialCodEligible,
                heading: "Partial COD",
                amount: `₹${partialCodPrepaid.toLocaleString("en-IN")}`,
                amountNote: "now",
                sub: `Pay the remaining ₹${partialCodAmount.toLocaleString("en-IN")} at delivery`,
                promoName: "Partial COD",
              },
            ]
              .filter((g) => g.show)
              .map((g) => {
                const isSelected = effectiveGateway === g.id;
                return (
                  <TouchableOpacity
                    key={g.id}
                    activeOpacity={0.8}
                    style={[styles.radioOptionCard, isSelected && styles.radioOptionCardSelected]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => {
                      setSelectedGateway(g.id);
                      setRazorpayOptions(null);
                      razorpayOptionsRef.current = null;
                      pushPromoClick({
                        creative_name: "Payment Gateway Selected",
                        promo_id: g.id,
                        promo_name: g.promoName,
                        location_id: "payment",
                        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                      });
                    }}
                  >
                    <View style={[styles.radioRing, isSelected && styles.radioRingSelected]}>
                      {isSelected && <View style={styles.radioDot} />}
                    </View>
                    <View style={styles.optionBody}>
                      <View style={styles.optionTopRow}>
                        <Text style={styles.radioOptionHeading} numberOfLines={1}>{g.heading}</Text>
                        <Text style={styles.optionAmount}>
                          {g.amount}
                          {!!g.amountNote && <Text style={styles.optionAmountNote}> {g.amountNote}</Text>}
                        </Text>
                      </View>
                      <Text style={styles.radioOptionSub}>{g.sub}</Text>
                      {g.upiLogo && (
                        <View style={styles.optionLogos}>
                          <View style={styles.optionLogoBox}>
                            <Image source={{ uri: UPI_LOGO.uri }} style={styles.optionLogoImg} contentFit="contain" accessibilityLabel={UPI_LOGO.name} />
                          </View>
                        </View>
                      )}
                      {g.logos && (
                        <View style={styles.optionLogos}>
                          {PAYMENT_LOGOS.map((pm) => (
                            <View key={pm.name} style={styles.optionLogoBox}>
                              <Image source={{ uri: pm.uri }} style={styles.optionLogoImg} contentFit="contain" accessibilityLabel={pm.name} />
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
          </View>
        </View>

        {/* ORDER SUMMARY (website compact breakdown: flat rows, no items, no savings banner) */}
        <View style={styles.summaryFlat} onLayout={(e) => { summaryYRef.current = e.nativeEvent.layout.y; }}>
          <Text style={styles.summaryTitle}>Order Summary</Text>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>₹ {(shippingData?.productSubtotal || subtotal).toLocaleString("en-IN")}</Text>
          </View>

          {coupon && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Coupon Discount</Text>
              <Text style={styles.summaryValueGreen}>- ₹ {fallbackDiscount.toLocaleString("en-IN")}</Text>
            </View>
          )}

          {nectorPoints && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabelGreen}>Redeemed {nectorPoints.coin_value} coins</Text>
              <Text style={styles.summaryValueGreen}>- ₹ {fallbackPointsDiscount.toLocaleString("en-IN")}</Text>
            </View>
          )}

          {Boolean(freeGiftItem) && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{freeGiftDisplayTitle}</Text>
              <Text style={styles.summaryValueGreen}>Free</Text>
            </View>
          )}

          {shippingData?.insuranceAmount > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Insurance</Text>
              <Text style={styles.summaryValue}>₹ {shippingData.insuranceAmount.toLocaleString("en-IN")}</Text>
            </View>
          )}

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Shipping</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={styles.summaryValueGreen}>Free</Text>
              <Text style={styles.summaryStrike}>₹ 500</Text>
            </View>
          </View>

          <View style={styles.summaryTotalRow}>
            <Text style={styles.grandTotalLabel}>Grand Total</Text>
            <Text style={styles.grandTotalValue}>₹ {finalTotal.toLocaleString("en-IN")}</Text>
          </View>
        </View>

      </ScrollView>

      {/* FOOTER (MATCHING CART SIDE-BY-SIDE BAR) */}
      <View style={[styles.footer, { paddingBottom: Platform.OS === "android" ? Math.max(20, insets.bottom + 12) : Math.max(16, insets.bottom + 8) }]}>
        <View style={styles.bottomSideBySideRow}>
          <View style={styles.bottomPriceCol}>
            <Text style={styles.bottomTotal}>
              ₹{(effectiveGateway === "partial_cod" ? partialCodPrepaid : finalTotal).toLocaleString("en-IN")}
            </Text>
            <TouchableOpacity
              onPress={() => scrollRef.current?.scrollTo({ y: summaryYRef.current, animated: true })}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
            >
              <Text style={styles.viewSummaryText}>View Order Summary</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.payBtn, { flex: 1, maxWidth: 210 }]}
            onPress={handlePayNow}
            disabled={loadingPayment}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            {loadingPayment ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.payText}>Pay Now</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* PRICE PROTECTION INFO MODAL */}
      <Modal
        visible={showPriceProtection}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPriceProtection(false)}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setShowPriceProtection(false)}
          />
          <View
            style={{
              backgroundColor: "#FFFFFF",
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              paddingHorizontal: 24,
              paddingTop: 24,
              paddingBottom: Math.max(24, insets.bottom + 16),
            }}
          >
            <View style={{ alignItems: "center", marginBottom: 20 }}>
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 28,
                  backgroundColor: "#FBEFDD",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 14,
                }}
              >
                <Ionicons name="shield-checkmark-outline" size={28} color="#5A413F" />
              </View>
              <Text
                style={{
                  fontFamily: "Figtree",
                  fontSize: 16,
                  fontWeight: "600",
                  color: "#000000",
                  textAlign: "center",
                  marginBottom: 6,
                }}
              >
                A Promise to Protect Your Price
              </Text>
              <Text
                style={{
                  fontFamily: "Figtree",
                  fontSize: 12.5,
                  color: "rgba(34, 34, 34, 0.7)",
                  textAlign: "center",
                  lineHeight: 20,
                }}
              >
                Your Final Price won&apos;t fluctuate as per the market for{" "}
                <Text style={{ fontWeight: "600", color: "#000000" }}>
                  {formatTimer(priceProtectionSeconds)} mins
                </Text>
              </Text>
            </View>

            <View style={{ gap: 16, marginBottom: 24 }}>
              {[
                {
                  icon: "cash-outline",
                  title: "Rates captured at checkout",
                  description: "Gold and other rates are fixed at the time you reach checkout",
                },
                {
                  icon: "trending-up-outline",
                  title: "Protected from market fluctuations",
                  description: "Your price won't change if rates move during the 10 minutes",
                },
                {
                  icon: "checkmark-circle-outline",
                  title: "Complete your purchase with confidence",
                  description: "The protected price remains unchanged while you checkout",
                },
              ].map((item) => (
                <View key={item.title} style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      backgroundColor: "#FBEFDD",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ionicons name={item.icon} size={17} color="#5A413F" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontFamily: "Figtree",
                        fontSize: 13.5,
                        fontWeight: "600",
                        color: "#000000",
                        marginBottom: 3,
                      }}
                    >
                      {item.title}
                    </Text>
                    <Text
                      style={{
                        fontFamily: "Figtree",
                        fontSize: 12,
                        color: "rgba(34, 34, 34, 0.65)",
                        lineHeight: 17,
                      }}
                    >
                      {item.description}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            <Text
              style={{
                fontFamily: "Figtree",
                fontSize: 12,
                color: "rgba(34, 34, 34, 0.5)",
                textAlign: "center",
                marginBottom: 12,
              }}
            >
              Complete your Payment to secure your Luxury
            </Text>

            <TouchableOpacity
              onPress={() => setShowPriceProtection(false)}
              activeOpacity={0.85}
              style={{
                backgroundColor: "#5A413F",
                paddingVertical: 14,
                borderRadius: 6,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  fontFamily: "Figtree",
                  fontSize: 15,
                  fontWeight: "500",
                  color: "#FFFFFF",
                }}
              >
                Got It
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* RAZORPAY WEBVIEW MODAL */}
      <Modal
        visible={isRazorpayModalVisible}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={handleCloseRazorpayModal}
      >
        <View style={{ flex: 1, backgroundColor: COLORS.white, paddingTop: insets.top, paddingBottom: insets.bottom }}>
          <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />
          <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.checkoutBorder, flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity onPress={handleCloseRazorpayModal}>
              <Ionicons name="close" size={24} color={COLORS.checkoutTextDark} />
            </TouchableOpacity>
            <Text style={{ fontSize: 16, fontWeight: '600', marginLeft: 16 }}>Complete Payment</Text>
          </View>
          {razorpayOptions && (
            <WebView
              key={razorpayOptions.order_id}
              originWhitelist={['*']}
              javaScriptEnabled
              domStorageEnabled
              thirdPartyCookiesEnabled
              sharedCookiesEnabled
              setSupportMultipleWindows={false}
              onShouldStartLoadWithRequest={handleRazorpayNavigation}
              source={{ baseUrl: "https://lucirajewelry.com", html: `
                <!DOCTYPE html>
                <html>
                <head>
                  <meta name="viewport" content="width=device-width, initial-scale=1.0">
                  <style>
                    body { margin: 0; padding: 0; display: flex; justify-content: center; align-items: center; height: 100vh; background: ${COLORS.white}; font-family: sans-serif; }
                    .loader { border: 4px solid ${COLORS.checkoutProductBorder}; border-top: 4px solid ${COLORS.checkoutRazorpayTheme}; border-radius: 50%; width: 40px; height: 40px; animation: spin 1s linear infinite; }
                    @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
                  </style>
                </head>
                <body>
                  <div class="loader"></div>
                  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
                  <script>
                    var options = ${JSON.stringify(razorpayOptions)};
                    options.handler = function (response){
                        window.ReactNativeWebView.postMessage(JSON.stringify({event: 'success', data: response}));
                    };
                    options.modal = {
                        ondismiss: function() {
                            window.ReactNativeWebView.postMessage(JSON.stringify({event: 'dismiss'}));
                        }
                    };
                    var rzp1 = new Razorpay(options);
                    rzp1.on('payment.failed', function (response){
                        window.ReactNativeWebView.postMessage(JSON.stringify({event: 'error', data: response.error}));
                    });
                    rzp1.open();
                  </script>
                </body>
                </html>
              `}}
              onMessage={handleWebViewMessage}
              style={{ flex: 1 }}
            />
          )}
        </View>
      </Modal>

      <CouponSheet
        ref={couponRef}
        appliedCouponCode={coupon?.code}
        items={buildCouponPayloadItems(productItems)}
        onApply={handleApplyCoupon}
        onRemove={() => dispatch(removeCoupon())}
      />
      </View>
    </SafeAreaView>
  );
}

const PAYMENT_LOGOS = [
  { name: "VISA", uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Icon_visa.svg" },
  { name: "Mastercard", uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Icon_mastercard.svg" },
  { name: "RuPay", uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Icons_rupay.svg" },
];

// Shown only on the "Pay with UPI" option (the shared list above has no UPI logo).
const UPI_LOGO = { name: "UPI", uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Icon_upi.svg" };

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  container: {
    flex: 1,
    backgroundColor: "#F8F8F8",
  },
  secureHeaderBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#48352C",
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 14,
  },
  secureHeaderText: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
    color: "#F1D098",
    includeFontPadding: false,
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  webviewContainer: {
    flex: 1
  },
  content: {
    paddingTop: 12,
    paddingBottom: 32,
  },
  deliveringCard: {
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 12,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  deliveringStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: "#FFFFFF",
  },
  priceProtectionBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    backgroundColor: "#F5F5F5",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  priceProtectionText: {
    ...CART_TYPE.label,
    color: CART_INK.primary,
    flexShrink: 1,
  },
  priceProtectionTimer: {
    fontWeight: "600",
    color: CART_INK.brand,
  },
  deliveringIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  deliveringTitle: {
    ...CART_TYPE.heading,
    marginBottom: 4,
  },
  deliveringSubtitle: {
    ...CART_TYPE.body,
  },
  deliveringChange: {
    ...CART_TYPE.link,
  },
  sectionHeader: {
    marginBottom: 10,
  },
  sectionTitle: {
    ...CART_TYPE.overline,
    marginBottom: 16,
  },
  couponCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  couponLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F5F5F5",
    justifyContent: "center",
    alignItems: "center",
  },
  iconCircleApplied: {
    backgroundColor: "#E6F4EA",
  },
  couponText: {
    ...CART_TYPE.heading,
  },
  couponSubtext: {
    ...CART_TYPE.body,
    marginTop: 2,
  },
  couponSavedPill: {
    backgroundColor: "#E6F4EA",
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  couponSavedPillText: {
    ...CART_TYPE.badge,
    color: CART_INK.success,
  },
  arrowCircle: {
    width: 24,
    height: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  arrowCircleApplied: {},
  pointsActionBtnApply: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 6,
  },
  pointsActionBtnText: {
    ...CART_TYPE.buttonSmall,
    letterSpacing: 0.4,
  },
  pointsActionBtnRemove: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 6,
  },
  pointsActionBtnTextRemove: {
    ...CART_TYPE.buttonSmall,
    color: CART_INK.brand,
    letterSpacing: 0.4,
  },
  sectionSubtitle: {
    ...CART_TYPE.body,
  },
  radioGroup: {
    gap: 12,
  },
  radioOptionCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#ECECEE",
    backgroundColor: "#FFFFFF",
  },
  radioOptionCardSelected: {
    borderColor: CART_INK.brand,
    backgroundColor: "#FFFFFF",
  },
  radioOptionHeading: {
    ...CART_TYPE.title,
    fontWeight: "600",
    flexShrink: 1,
  },
  radioOptionSub: {
    ...CART_TYPE.body,
    marginTop: 3,
  },
  optionBody: {
    flex: 1,
    minWidth: 0,
  },
  optionTopRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 10,
  },
  optionAmount: {
    ...CART_TYPE.title,
    fontWeight: "600",
  },
  optionAmountNote: {
    ...CART_TYPE.caption,
    color: CART_INK.tertiary,
  },
  optionLogos: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
  },
  optionLogoBox: {
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: "#ECECEE",
    alignItems: "center",
    justifyContent: "center",
  },
  optionLogoImg: {
    width: 28,
    height: 14,
  },
  iconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconBox: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: "#E4E4E7",
    borderRadius: 5,
    backgroundColor: "#FFFFFF",
  },
  iconText: {
    ...CART_TYPE.micro,
    color: CART_INK.secondary,
  },
  plus18: {
    fontFamily: "Figtree",
    fontSize: 10,
    fontWeight: '700',
    color: "#9CA3AF",
    marginLeft: 4,
  },
  codText: {
    ...CART_TYPE.metaValue,
    color: CART_INK.secondary,
  },

  summaryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 16,
    marginVertical: 14,
  },
  summaryTitle: {
    fontFamily: "Figtree",
    fontWeight: "600",
    fontSize: 17,
    lineHeight: 22,
    color: "#270F05",
    marginBottom: 2,
  },
  productSummarySection: {
    marginBottom: 12,
  },
  productCard: {
    backgroundColor: "#FAFAFA",
    borderRadius: 14,
    paddingTop: 12,
    paddingHorizontal: 12,
    paddingBottom: 0,
    marginBottom: 10,
    overflow: "hidden",
  },
  productMainRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  productImageBox: {
    width: 74,
    height: 74,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  productImage: {
    width: "100%",
    height: "100%",
  },
  productInfo: {
    flex: 1,
    marginLeft: 12,
  },
  productTitle: {
    ...CART_TYPE.title,
    marginBottom: 4,
  },
  productMetal: {
    ...CART_TYPE.metaValue,
    marginBottom: 4,
  },
  productQuantity: {
    ...CART_TYPE.meta,
    marginBottom: 6,
  },
  productPrice: {
    ...CART_TYPE.price,
  },
  dispatchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    marginHorizontal: -12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dispatchBoxInStock: {
    backgroundColor: "#E6F4EA",
  },
  dispatchBoxMto: {
    backgroundColor: "#FFFAEB",
  },
  dispatchText: {
    ...CART_TYPE.meta,
    fontWeight: "500",
    flex: 1,
  },
  dispatchTextInStock: {
    color: "#15803D",
  },
  dispatchTextMto: {
    color: "#3D2A05",
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  summaryLabel: {
    ...CART_TYPE.label,
    flexShrink: 1,
  },
  summaryValue: {
    ...CART_TYPE.value,
  },
  summaryLabelGreen: {
    ...CART_TYPE.label,
    color: CART_INK.success,
    flexShrink: 1,
  },
  summaryValueGreen: {
    ...CART_TYPE.value,
    fontWeight: "600",
    color: CART_INK.success,
  },
  summaryGiftLabel: {
    ...CART_TYPE.label,
    fontWeight: "600",
    color: CART_INK.success,
  },
  summaryGiftValue: {
    ...CART_TYPE.value,
    fontWeight: "600",
    color: CART_INK.success,
  },
  divider: {
    height: 1,
    backgroundColor: "#EFE8E4",
    marginVertical: 14,
  },
  grandTotalLabel: {
    ...CART_TYPE.total,
  },
  grandTotalValue: {
    ...CART_TYPE.total,
  },

  infoCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 10,
  },
  infoRow: {
    flexDirection: 'row',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#EAEAEA",
    alignItems: 'center',
  },
  infoLabel: {
    ...CART_TYPE.label,
    width: 72,
  },
  infoValueBlock: {
    flex: 1,
    paddingRight: 12,
  },
  infoValue: {
    ...CART_TYPE.value,
    flex: 1,
  },
  infoAddressText: {
    ...CART_TYPE.value,
  },
  changeText: {
    ...CART_TYPE.link,
  },

  paymentOptionsSection: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    overflow: "hidden",
  },
  radioRing: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#C4B8B4",
    alignItems: "center",
    justifyContent: "center",
  },
  radioRingSelected: {
    borderColor: "#5A413F",
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#5A413F",
  },
  coinsSection: {
    marginHorizontal: 16,
    marginBottom: 12,
  },
  summaryFlat: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    gap: 14,
    overflow: "hidden",
  },
  summaryStrike: {
    ...CART_TYPE.label,
    color: CART_INK.tertiary,
    textDecorationLine: "line-through",
  },
  summaryTotalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#EFE8E4",
    paddingTop: 16,
    marginTop: 2,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#EEEEEE",
    gap: 12,
  },
  bottomSideBySideRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  bottomPriceCol: {
    flex: 1,
    justifyContent: "center",
  },
  bottomTotal: {
    ...CART_TYPE.totalLarge,
  },
  viewSummaryText: {
    ...CART_TYPE.value,
    color: CART_INK.primary,
  },
  footerPaySecurelyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 2,
  },
  paySecurelyLabel: {
    ...CART_TYPE.value,
    fontWeight: "600",
  },
  footerPaymentLogos: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  footerPaymentLogoImg: {
    width: 34,
    height: 12,
  },
  footerMoreCount: {
    ...CART_TYPE.caption,
  },
  coinsCard: {
    borderRadius: 8,
    padding: 16,
    overflow: "hidden",
  },
  coinsTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
  },
  coinsInfoCol: {
    flex: 1,
  },
  coinsHeading: {
    ...CART_TYPE.title,
    marginBottom: 4,
  },
  coinsSubtext: {
    ...CART_TYPE.body,
  },
  coinsClaimable: {
    ...CART_TYPE.body,
    fontWeight: "500",
    color: CART_INK.success,
    marginTop: 8,
  },
  coinsBalancePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    flexShrink: 0,
  },
  coinsCardImg: {
    width: 18,
    height: 18,
  },
  coinsBalanceText: {
    ...CART_TYPE.heading,
    fontSize: CART_TYPE.heading.fontSize + 0.5,
  },
  coinsFullBtnApply: {
    marginTop: 14,
    width: "100%",
    height: 42,
    borderRadius: 12,
    backgroundColor: "#594340",
    alignItems: "center",
    justifyContent: "center",
  },
  coinsFullBtnApplyText: {
    ...CART_TYPE.buttonSmall,
  },
  coinsFullBtnRemove: {
    marginTop: 14,
    width: "100%",
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#594340",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  coinsFullBtnRemoveText: {
    ...CART_TYPE.buttonSmall,
    color: CART_INK.brand,
  },
  payBtn: {
    backgroundColor: "#594340",
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: 18,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
  },
  payText: {
    ...CART_TYPE.buttonCaps,
    letterSpacing: 0.6,
  }
});
