import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { COLORS } from "@/constants/colors";
import { TYPOGRAPHY } from "@/constants/typography";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { SCHEME, SCHEME_UI } from "@/constants/schemeTheme";
import { useSelector } from "react-redux";
import { handleReceiptDownload } from "@/lib/receiptPdf";
import Toast from "react-native-toast-message";
import { pushPageView, pushPromoClick, pushToDataLayer, trackSchemeEnrolled } from "@/lib/analytics";
import { Platform } from "react-native";

export default function PaymentSuccessScreen() {
  const router = useRouter();
  const { accessToken } = useSelector((state) => state.auth);
  const [enrollment, setEnrollment] = useState(null);
  const [successData, setSuccessData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      try {
        const stored = await AsyncStorage.getItem("scheme_enrollment");
        if (stored) {
          setEnrollment(JSON.parse(stored));
        }
        
        const storedSuccess = await AsyncStorage.getItem("scheme_payment_success_data");
        if (storedSuccess) {
          setSuccessData(JSON.parse(storedSuccess));
        }
      } catch (e) {
        console.error("Failed to parse data", e);
      } finally {
        setLoading(false);
      }
    };
    loadData();
    pushPageView({
      page_name: "Scheme Payment Success",
      location_id: "scheme_payment_success_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  const schemeTrackedRef = React.useRef(false);
  useEffect(() => {
    if ((successData || enrollment) && !schemeTrackedRef.current) {
      schemeTrackedRef.current = true;
      const source = Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web";
      pushToDataLayer({
        event: "scheme_purchase",
        transaction_id: String(successData?.payment_id || successData?.order_id || `SCHEME_${Date.now()}`),
        value: Number(enrollment?.amount || successData?.amount || 0),
        currency: "INR",
        source,
      });
      trackSchemeEnrolled({
        email: enrollment?.email || "",
        first_name: enrollment?.firstName || enrollment?.name || "",
        phone: enrollment?.phone || enrollment?.mobile || "",
        scheme_id: String(enrollment?.schemeId || enrollment?.id || ""),
        scheme_name: String(enrollment?.schemeName || enrollment?.title || "9+1 Monthly Scheme"),
        scheme_duration: String(enrollment?.duration || "10 months"),
        scheme_bonus_value: String(enrollment?.bonusAmount || enrollment?.amount || 0),
        monthly_amount: String(enrollment?.amount || successData?.amount || 0),
        total_amount: String(enrollment?.totalAmount || Number(enrollment?.amount || successData?.amount || 0) * 10),
        source,
      });
    }
  }, [successData, enrollment]);

  const handleViewSchemes = async () => {
    pushPromoClick({
      creative_name: "view schemes button",
      promo_id: "scheme_success_view_schemes",
      promo_name: "Scheme Success View Schemes CTA",
      location_id: "scheme_payment_success_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    await AsyncStorage.removeItem("scheme_enrollment");
    await AsyncStorage.removeItem("scheme_payment_success_data");
    router.replace("/my-scheme"); 
  };

  const handleFinish = async () => {
    pushPromoClick({
      creative_name: "finish scheme button",
      promo_id: "scheme_success_finish",
      promo_name: "Scheme Success Finish CTA",
      location_id: "scheme_payment_success_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    await AsyncStorage.removeItem("scheme_enrollment");
    await AsyncStorage.removeItem("scheme_payment_success_data");
    router.replace("/(tabs)"); 
  };

  const onDownloadReceipt = async () => {
    if (!successData || !accessToken) return;
    try {
      setDownloading(true);
      await handleReceiptDownload(successData, accessToken);
      Toast.show({
        type: 'success',
        text1: 'Receipt Downloaded',
        text2: 'Your scheme receipt has been saved successfully.'
      });
    } catch (e) {
      Toast.show({
        type: 'error',
        text1: 'Download Failed',
        text2: e.message || 'Unable to download receipt at this time.'
      });
    } finally {
      setDownloading(false);
    }
  };

  const formatINR = (val) => new Intl.NumberFormat("en-IN").format(val);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const NEXT_STEPS = [
    "Your first payment has been initiated.",
    "Pay your monthly installments on time.",
    "Complete 9 months and claim your 10th month bonus!",
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>

        <View style={styles.successHeader}>
          <View style={styles.successRing}>
            <View style={styles.successCircle}>
              <Ionicons name="checkmark" size={36} color="#FFFFFF" />
            </View>
          </View>
          <Text style={[SCHEME_UI.sectionTitle, styles.centerText, styles.successTitle]}>Enrollment Successful!</Text>
          <Text style={[SCHEME_UI.cardSub, styles.centerText]}>
            Your Vault of Dreams scheme enrollment has been completed successfully.
          </Text>
        </View>

        {enrollment && (
          <View style={SCHEME_UI.card}>
            <Text style={SCHEME_UI.overline}>Your enrollment details</Text>

            <View style={[SCHEME_UI.row, styles.rowGap]}>
              <Text style={SCHEME_UI.rowLabel}>Monthly Amount</Text>
              <Text style={SCHEME_UI.rowValue}>₹{formatINR(enrollment.amount)}</Text>
            </View>

            <View style={[SCHEME_UI.row, styles.rowGap]}>
              <Text style={SCHEME_UI.rowLabel}>Total Months</Text>
              <Text style={SCHEME_UI.rowValue}>9 Months</Text>
            </View>

            <View style={SCHEME_UI.row}>
              <Text style={SCHEME_UI.rowLabel}>Total Investment</Text>
              <Text style={SCHEME_UI.rowValue}>₹{formatINR(enrollment.amount * 9)}</Text>
            </View>

            <View style={[SCHEME_UI.divider, styles.dividerGap]} />

            <View style={SCHEME_UI.row}>
              <Text style={[SCHEME_UI.rowLabel, SCHEME_UI.success]}>Bonus Value</Text>
              <Text style={[SCHEME_UI.rowValue, SCHEME_UI.success]}>+₹{formatINR(enrollment.amount)}</Text>
            </View>

            <View style={[SCHEME_UI.divider, styles.dividerGap]} />

            <View style={SCHEME_UI.row}>
              <Text style={SCHEME_UI.rowLabelStrong}>Total Benefit</Text>
              <Text style={styles.totalValue}>₹{formatINR(enrollment.amount * 10)}</Text>
            </View>

            <View style={styles.nomineeBox}>
              <View style={SCHEME_UI.iconBadgeSmall}>
                <Ionicons name="person-outline" size={16} color={SCHEME.brand} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.nomineeLabel}>Nominee</Text>
                <Text style={styles.nomineeValue}>
                  {enrollment.nominee_name} (Age: {enrollment.nominee_age})
                </Text>
              </View>
            </View>
          </View>
        )}

        <View style={SCHEME_UI.card}>
          <Text style={[SCHEME_UI.cardTitle, styles.nextTitle]}>What's Next?</Text>
          {NEXT_STEPS.map((text, i) => (
            <View key={i} style={[styles.stepRow, i === NEXT_STEPS.length - 1 && { marginBottom: 0 }]}>
              <View style={styles.stepNum}>
                <Text style={styles.stepNumText}>{i + 1}</Text>
              </View>
              <Text style={styles.stepText}>{text}</Text>
            </View>
          ))}
        </View>

      </ScrollView>

      <View style={[SCHEME_UI.bottomBar, styles.footer]}>
        <TouchableOpacity
          style={SCHEME_UI.primaryBtn}
          activeOpacity={0.85}
          onPress={handleViewSchemes}
          accessibilityRole="button"
        >
          <Text style={SCHEME_UI.primaryBtnText}>View My Schemes</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[SCHEME_UI.outlineBtn, (!successData) && SCHEME_UI.btnDisabled]}
          activeOpacity={0.85}
          onPress={onDownloadReceipt}
          disabled={downloading || !successData}
          accessibilityRole="button"
        >
          {downloading ? (
            <ActivityIndicator size="small" color={SCHEME.brand} />
          ) : (
            <>
              <Ionicons name="download-outline" size={16} color={SCHEME.brand} />
              <Text style={SCHEME_UI.outlineBtnText}>Download Receipt PDF</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={SCHEME_UI.ghostBtn} onPress={handleFinish} accessibilityRole="button">
          <Text style={SCHEME_UI.ghostBtnText}>Back to Home</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: SCHEME.pageBg },
  content: { padding: 16 },
  centerText: { textAlign: "center" },

  successHeader: { alignItems: "center", marginTop: 16, marginBottom: 24, paddingHorizontal: 8 },
  successRing: {
    width: 96, height: 96, borderRadius: 48,
    backgroundColor: SCHEME.successSoft,
    justifyContent: "center", alignItems: "center",
    marginBottom: 16,
  },
  successCircle: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: CART_INK.success,
    justifyContent: "center", alignItems: "center",
  },
  successTitle: { marginBottom: 6 },

  rowGap: { marginBottom: 10 },
  dividerGap: { marginVertical: 12 },
  totalValue: { ...CART_TYPE.totalLarge },

  nomineeBox: {
    flexDirection: "row", alignItems: "center", gap: 10,
    marginTop: 14, padding: 12,
    backgroundColor: SCHEME.warmSurface,
    borderRadius: 12,
  },
  nomineeLabel: { ...CART_TYPE.caption, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.6 },
  nomineeValue: { ...CART_TYPE.value, marginTop: 2 },

  nextTitle: { marginBottom: 12 },
  stepRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 10 },
  stepNum: {
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: SCHEME.warmTint,
    justifyContent: "center", alignItems: "center",
  },
  stepNumText: { ...CART_TYPE.badge, color: SCHEME.brand },
  stepText: { ...CART_TYPE.body, flex: 1, marginTop: 2 },

  footer: { paddingBottom: 8, gap: 10 },
});
