import React, { useState, useEffect } from "react";
import { 
  View, Text, StyleSheet, TouchableOpacity, ScrollView, 
  ActivityIndicator, Alert, Modal, Platform, StatusBar
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { WebView } from "react-native-webview";
import { 
  createOrnaverseEnrollment, 
  fetchOrnaverseEnrollments, 
  createOrnaverseReceipt,
  fetchOrnaverseCustomer,
  createOrnaverseCustomer,
  API_BASE_URL,
} from "@/lib/api";
import { COLORS } from "@/constants/colors";
import { TYPOGRAPHY } from "@/constants/typography";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { SCHEME, SCHEME_UI } from "@/constants/schemeTheme";
import CheckoutHeader from "@/components/CheckoutHeader";
import { pushPageView, pushPromoClick, trackSchemeFailed, trackSchemeSuccess } from "@/lib/analytics";

const MAX_INSTALLMENT_AMOUNT = 19000;

const toTenDigitPhone = (raw) => {
  if (!raw) return "";
  const digits = String(raw).replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits.length > 10 ? digits.slice(-10) : digits;
};

export default function PaymentScreen() {
  const router = useRouter();
  const user = useSelector((s) => s.auth?.user);
  const token = useSelector((s) => s.auth?.accessToken || s.auth?.token);

  const [enrollment, setEnrollment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [razorpayOptions, setRazorpayOptions] = useState(null);
  // Read here (outside the Modal): a Modal is its own window on Android, so a
  // SafeAreaView inside it gets no insets and Razorpay ran under the status bar.
  const insets = useSafeAreaInsets();

  // 📊 Analytics: Page View
  useEffect(() => {
    pushPageView({
      page_name: "Scheme Payment",
      location_id: "scheme_payment_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  useEffect(() => {
    const loadDraft = async () => {
      try {
        const stored = await AsyncStorage.getItem("scheme_enrollment");
        if (stored) {
          setEnrollment(JSON.parse(stored));
        } else {
          Alert.alert("Error", "Enrollment data missing.");
          router.replace("/(tabs)/schemes");
        }
      } catch (err) {
        console.error(err);
      }
    };
    loadDraft();
  }, []);

  const savePaymentRecord = async (payload) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/schemes/payment-records`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: { ...user, party_id: enrollment?.party_id },
          payment_context: {
            amount: enrollment?.amount,
            tenure: 9,
            method: "upi", // simplified
            source: "mobile_app_payment_page",
          },
          ...payload,
        }),
      });
      return await res.json();
    } catch (error) {
      console.error("Payment record save failed:", error);
      return null;
    }
  };

  const handlePay = async () => {
    if (!enrollment) return;

    setLoading(true);
    try {
      // 1. Create Subscription
      const subRes = await fetch(`${API_BASE_URL}/api/schemes/razorpay/subscription`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: enrollment.amount,
          tenure: 9,
          customer_mobile: user?.mobile || user?.phone,
          customer_name: user?.name || user?.firstName,
          customer_email: user?.email,
          customer: {
            mobile: user?.mobile || user?.phone,
            name: user?.name || user?.firstName,
            email: user?.email,
          },
        }),
      });
      
      const subscriptionData = await subRes.json();
      if (!subscriptionData.subscription_id) throw new Error("No subscription created");

      const options = {
        key: subscriptionData.key_id,
        subscription_id: subscriptionData.subscription_id,
        name: "Lucira Jewelry",
        description: "Vault of Dreams Scheme",
        prefill: {
          name: user?.name || user?.firstName || "Customer",
          contact: user?.mobile || user?.phone,
          email: user?.email,
        },
        theme: { color: COLORS.checkoutRazorpayTheme }
      };

      // 2. Open Razorpay Native Checkout (Replaced with WebView)
      if (Platform.OS === 'web') {
        Alert.alert("Environment Not Supported", "Razorpay native checkout does not support Web. Please test on an iOS or Android device/emulator.");
        setLoading(false);
        return;
      }
      setRazorpayOptions(options);

    } catch (err) {
      setLoading(false);
      trackSchemeFailed({
        amount: enrollment?.amount || 0,
        scheme_id: enrollment?.schemeId || enrollment?.id || "",
        tenure: "9",
        failure_reason: err?.description || err?.message || "Failed to start payment",
      });
      Alert.alert("Payment Error", err.description || err.message || "Failed to start payment");
      console.error(err);
    }
  };

  const handleWebViewMessage = async (event) => {
    try {
      const { event: rzpEvent, data } = JSON.parse(event.nativeEvent.data);
      if (rzpEvent === 'error') {
        setRazorpayOptions(null);
        setLoading(false);
        trackSchemeFailed({
          amount: enrollment?.amount || 0,
          scheme_id: enrollment?.schemeId || enrollment?.id || "",
          tenure: "9",
          subscription_id: data?.metadata?.subscription_id || razorpayOptions?.subscription_id || "",
          failure_reason: data?.description || data?.reason || "Razorpay payment failed",
        });
        Alert.alert("Payment Failed", data.description || "The payment process was cancelled or failed.");
        return;
      }
      if (rzpEvent === 'dismiss') {
        setRazorpayOptions(null);
        setLoading(false);
        return;
      }
      if (rzpEvent === 'success') {
        setRazorpayOptions(null);
        setLoading(true);

        // 3. Verify Signature
        const verifyRes = await fetch(`${API_BASE_URL}/api/schemes/razorpay/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            razorpay_payment_id: data.razorpay_payment_id,
            razorpay_subscription_id: data.razorpay_subscription_id,
            razorpay_signature: data.razorpay_signature,
          }),
        });
        const verifyJson = await verifyRes.json().catch(() => ({}));
        if (!verifyRes.ok || !verifyJson?.success) {
          throw new Error(verifyJson?.error || "Payment verification failed");
        }

        // 4. Create Enrollment in Ornaverse
        const now = new Date();
        const tenure = 9;
        const amount = Number(enrollment.amount);
        const mobile10 = toTenDigitPhone(enrollment.mobile || enrollment.phone || user?.mobile || user?.phone);
        let partyId = enrollment.party_id;

        // Safety net: resolve party_id from Ornaverse if missing in AsyncStorage draft
        if (!partyId && mobile10) {
          const existingCust = await fetchOrnaverseCustomer(mobile10, token).catch(() => null);
          partyId = existingCust?.Entity?.party_id || existingCust?.Entities?.[0]?.party_id || null;
          if (!partyId) {
            const createdCust = await createOrnaverseCustomer({
              first_name: enrollment.firstName || user?.firstName || user?.name || mobile10,
              last_name: user?.lastName || "",
              email: enrollment.email || user?.email || `${mobile10}@lucira.internal`,
              phone: mobile10,
              address: enrollment.address || "",
              city: enrollment.city || "",
              state: enrollment.state || "",
              zip: enrollment.pincode || "",
            }, token);
            partyId = createdCust?.party_id || createdCust?.EntityId || null;
          }
        }
        if (!partyId) throw new Error("Customer profile (party_id) missing for scheme enrollment");

      const months = Array.from({ length: tenure }).map((_, i) => {
        const d = new Date(now);
        d.setMonth(d.getMonth() + i);
        return {
          month_id: d.getMonth() + 1,
          month_amount: amount,
          due_date: d.toISOString(),
        };
      });

      const enrollmentPayload = {
        document_date: now.toISOString(),
        party_id: String(partyId),
        scheme_id: 3,
        scheme_amount: amount,
        total_amount: amount * 10,
        scheme_bonus_value: amount,
        tenure,
        scheme_monthly_details: months,
        bonus_value: amount,
        mobile: mobile10,
        party_name: enrollment.party_name || user?.name || user?.firstName || mobile10,
        scheme_code: "9+1",
        max_installment_amount: MAX_INSTALLMENT_AMOUNT,
        nominee: !!enrollment.nominee_name,
        nominee_age: enrollment.nominee_age,
        subscription_id: data.razorpay_subscription_id
      };

      const ornaEnrollRes = await createOrnaverseEnrollment(enrollmentPayload, token);
      const ornaEnrollId = ornaEnrollRes?.EntityId;
      if (!ornaEnrollId) throw new Error("Failed to create scheme enrollment in Ornaverse");

      // 5. Get Enrolled Scheme to find next unpaid month
      const ornaSchemesRes = await fetchOrnaverseEnrollments(partyId, token);
      const ornaSchemes = ornaSchemesRes?.Entities ?? [];
      const matchedScheme = ornaSchemes.find(s => String(s.scheme_enrollment_id) === String(ornaEnrollId));
      
      if (!matchedScheme) throw new Error("Enrolled scheme not found in Ornaverse");
      const unpaidMonth = (matchedScheme.scheme_monthly_details || []).find(m => !m.payment_made);
      if (!unpaidMonth) throw new Error("No pending installment found");

      // 6. Create Receipt (company_id: 1 matches website & live Ornaverse HO online schemes)
      const receiptPayload = {
        Entity: {
          document_no: 123,
          document_date: new Date().toISOString(),
          document_id: 99,
          mobile: mobile10,
          party_id: String(partyId),
          party_name: enrollment.party_name || user?.name || user?.firstName || mobile10,
          email: enrollment.email || user?.email || "",
          phone_code: "91",
          pan_no: null,
          address: enrollment.address,
          scheme_enrollment_id: String(ornaEnrollId),
          month_ids: [String(unpaidMonth.month_id)],
          amount,
          gold_rate: 0,
          weight: 0,
          scheme_receipt_details: [{
            mode_id: 4,
            card_type: null,
            amount,
            cheque_no: null,
            cheque_date: null,
            ref_no: data.razorpay_payment_id,
            ledger_id: 154,
            bank_pos: 5,
            code: data.razorpay_payment_id,
            mode_name: "UPI",
            mode_type: 2,
          }],
          currency_id: "103",
          exchange_rate: 1,
          ledger_id: 154,
          company_id: 1,
          scheme_type: "1",
          scheme_unique_code: matchedScheme.scheme_unique_code || matchedScheme.document_no || "",
        }
      };

      const ornaReceiptRes = await createOrnaverseReceipt(receiptPayload, token);

      // 7. Save payment record in backend
      await savePaymentRecord({
        customer: { ...user, mobile: mobile10, phone: mobile10, party_id: partyId },
        payment_status: "success",
        payment_verified: true,
        subscription: { id: data.razorpay_subscription_id },
        razorpay_payment: data,
        enrollment_payload: enrollmentPayload,
        enrollment_result: ornaEnrollRes,
        enrolled_scheme: matchedScheme,
        receipt_create_payload: receiptPayload,
        receipt_create_result: ornaReceiptRes,
        receipt_entity_id: ornaReceiptRes?.EntityId || null,
      });

      // 8. Save success state
      await AsyncStorage.setItem("scheme_payment_success_data", JSON.stringify({
        customer: { ...user, mobile: mobile10, phone: mobile10, party_id: partyId },
        amount: enrollment.amount,
        enrollmentEntityId: ornaEnrollId,
        receiptEntityId: ornaReceiptRes?.EntityId || null,
        payment_id: data.razorpay_payment_id || "",
      }));

      trackSchemeSuccess({
        amount,
        scheme_id: enrollment?.schemeId || enrollment?.id || "",
        tenure,
        subscription_id: data?.razorpay_subscription_id || "",
        payment_id: data?.razorpay_payment_id || "",
      });

      // Changed route to root scheme
      router.replace("/scheme/payment-success");

      }
    } catch (err) {
      setLoading(false);
      trackSchemeFailed({
        amount: enrollment?.amount || 0,
        scheme_id: enrollment?.schemeId || enrollment?.id || "",
        tenure: "9",
        subscription_id: razorpayOptions?.subscription_id || "",
        failure_reason: err?.message || "Verification failed",
      });
      Alert.alert("Payment Error", err.message || "An error occurred during payment verification.");
      console.error(err);
    }
  };

  if (!enrollment) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const formatINR = (val) => new Intl.NumberFormat("en-IN").format(val);

  const closeRazorpay = () => { setRazorpayOptions(null); setLoading(false); };

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right", "bottom"]}>
      <CheckoutHeader
        title="Payment"
        badgeText="Step 2/2"
        onBackPress={() => { if (!loading) router.back(); }}
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* AMOUNT HERO */}
        <View style={[SCHEME_UI.card, styles.heroCard]}>
          <View style={styles.heroIcon}>
            <Ionicons name="shield-checkmark-outline" size={24} color={SCHEME.brand} />
          </View>
          <Text style={[SCHEME_UI.overline, styles.centerText]}>Monthly premium</Text>
          <Text style={styles.heroValue}>₹{formatINR(enrollment.amount)}</Text>
          <Text style={[SCHEME_UI.cardSub, styles.centerText]}>
            Charged today through secure Razorpay auto-debit subscription.
          </Text>
        </View>

        {/* DETAILS */}
        <View style={SCHEME_UI.card}>
          <Text style={SCHEME_UI.overline}>Payment details</Text>
          <View style={SCHEME_UI.row}>
            <Text style={SCHEME_UI.rowLabel}>Due Now</Text>
            <Text style={[SCHEME_UI.rowValue, styles.strong]}>₹{formatINR(enrollment.amount)}</Text>
          </View>
          <View style={[SCHEME_UI.divider, styles.dividerGap]} />
          <View style={SCHEME_UI.row}>
            <Text style={SCHEME_UI.rowLabel}>Payment Cycle</Text>
            <Text style={SCHEME_UI.rowValue}>Monthly Auto-renew</Text>
          </View>
        </View>

        <View style={SCHEME_UI.note}>
          <Ionicons name="information-circle-outline" size={16} color={CART_INK.secondary} style={{ marginTop: 1 }} />
          <Text style={SCHEME_UI.noteText}>
            Your monthly scheme amount stays fixed for this subscription and will be charged automatically each month.
          </Text>
        </View>

        <View style={styles.trustRow}>
          <Ionicons name="lock-closed-outline" size={13} color={CART_INK.tertiary} />
          <Text style={styles.trustText}>100% secure payments powered by Razorpay</Text>
        </View>
      </ScrollView>

      {/* STICKY FOOTER (matches the cart's checkout bar) */}
      <View style={SCHEME_UI.bottomBar}>
        <View style={SCHEME_UI.bottomBarSummary}>
          <View>
            <Text style={SCHEME_UI.bottomBarLabel}>Due now</Text>
            <Text style={SCHEME_UI.bottomBarValue}>₹{formatINR(enrollment.amount)}</Text>
          </View>
          <Text style={SCHEME_UI.bottomBarLabel}>Then monthly · 9 months</Text>
        </View>
        <TouchableOpacity
          style={[SCHEME_UI.primaryBtn, styles.payBtn, loading && SCHEME_UI.btnDisabled]}
          activeOpacity={0.85}
          onPress={handlePay}
          disabled={loading}
          accessibilityRole="button"
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="lock-closed" size={15} color="#FFFFFF" />
              <Text style={SCHEME_UI.primaryBtnText}>Pay Securely</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* RAZORPAY WEBVIEW MODAL */}
      <Modal
        visible={!!razorpayOptions}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={closeRazorpay}
      >
        {/* Same layout as the checkout Razorpay modal (app/checkout/payment.jsx) */}
        <View style={[styles.modalSafe, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
          <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={closeRazorpay} hitSlop={8} accessibilityLabel="Close payment">
              <Ionicons name="close" size={24} color={COLORS.checkoutTextDark} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Complete Subscription</Text>
          </View>
          {razorpayOptions && (
            <WebView
              originWhitelist={['*']}
              source={{ html: `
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: SCHEME.pageBg },
  content: { padding: 16 },
  centerText: { textAlign: "center" },
  heroCard: { alignItems: "center", paddingVertical: 24 },
  heroIcon: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: SCHEME.warmTint,
    justifyContent: "center", alignItems: "center",
    marginBottom: 14,
  },
  heroValue: {
    fontFamily: "Figtree",
    fontSize: Platform.OS === "ios" ? 36 : 34,
    lineHeight: Platform.OS === "ios" ? 44 : 42,
    fontWeight: "600",
    color: CART_INK.primary,
    includeFontPadding: false,
    marginBottom: 8,
  },
  strong: { fontWeight: "600" },
  dividerGap: { marginVertical: 12 },
  trustRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 16 },
  trustText: { ...CART_TYPE.caption },
  payBtn: { marginBottom: 12 },

  // Razorpay modal: same values as the checkout Razorpay modal.
  modalSafe: { flex: 1, backgroundColor: COLORS.white },
  modalHeader: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.checkoutBorder,
    flexDirection: "row",
    alignItems: "center",
  },
  modalTitle: { fontSize: 16, fontWeight: "600", marginLeft: 16 },
});
