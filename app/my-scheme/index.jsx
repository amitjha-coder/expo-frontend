import React, { useCallback, useEffect, useState } from "react";
import { Platform, StyleSheet, Text, View, FlatList, TouchableOpacity, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import AccountHeader from "@/components/AccountHeader";
import Shimmer from "@/components/Shimmer";
import { COLORS } from "@/constants/colors";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { THEME, THEME_UI } from "@/constants/appTheme";
import { useSelector } from "react-redux";
import { fetchCustomerProfile, fetchCustomerSchemes } from "@/lib/api";
import { useFocusEffect, useRouter } from "expo-router";
import { pushPageView, pushPromoClick } from "@/lib/analytics";
import SchemeCard from "@/components/schemes/SchemeCard";

function cleanPhoneNumber(raw) {
  if (!raw) return "";
  const digits = String(raw).replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  if (digits.length === 10) return digits;
  if (digits.length > 10) return digits.slice(-10);
  return digits;
}

const EnrollBar = ({ onPress }) => (
  <View style={styles.enrollBarContainer}>
    <TouchableOpacity style={styles.enrollBarBtn} onPress={onPress}>
      <Ionicons name="add" size={18} color={THEME.brand} />
      <Text style={styles.enrollBarText}>ENROLL NEW SCHEME</Text>
    </TouchableOpacity>
  </View>
);

export default function MySchemesPage() {
  const [schemes, setSchemes] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  
  const { accessToken, user, mobile: authMobile } = useSelector((state) => state.auth);
  const router = useRouter();

  const loadData = useCallback(async () => {
    try {
      if (!accessToken && !user?.phone && !user?.mobile && !authMobile) {
        setLoading(false);
        router.push("/login");
        return;
      }

      let phone = user?.phone || user?.mobile || authMobile || "";
      if (accessToken) {
        try {
          const profileData = await fetchCustomerProfile(accessToken);
          if (profileData?.customer?.phone) {
            phone = profileData.customer.phone;
          }
        } catch (_profileErr) {
          // Fall back to Redux user phone/mobile if profile fetch fails
        }
      }

      if (!phone) {
        setError("A phone number is not linked to your account.\nPlease add your phone number in My Profile to view schemes.");
        setSchemes([]);
        return;
      }

      const cleanPhone = cleanPhoneNumber(phone);
      if (!cleanPhone || cleanPhone.length < 10) {
        setError("A valid phone number is not linked to your account.\nPlease update your phone number in My Profile to view schemes.");
        setSchemes([]);
        return;
      }
      const schemesData = await fetchCustomerSchemes(accessToken, cleanPhone);
      setSchemes(schemesData?.schemes || []);
      setError(null);
    } catch (err) {
      if (err.message?.includes("404") || err.message?.toLowerCase().includes("not found")) {
        setSchemes([]);
        setError(null);
      } else {
        setError(err.message || "Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [accessToken, user?.phone, user?.mobile, authMobile, router]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  useEffect(() => {
    pushPageView({
      page_name: "My Schemes",
      location_id: "my_schemes_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  const updateScheme = useCallback((fresh) => {
    setSchemes((list) => list.map((s) => (s.scheme_enrollment_id === fresh.scheme_enrollment_id ? fresh : s)));
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    setRefreshKey((k) => k + 1);
    loadData();
  };

  const handleEnrollPress = () => {
    pushPromoClick({
      creative_name: "enroll new scheme button",
      promo_id: "my_schemes_enroll_new",
      promo_name: "Enroll New Scheme CTA",
      location_id: "my_schemes_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    router.push("/(tabs)/schemes");
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconWrapper}>
        <Ionicons name="ticket-outline" size={30} color={COLORS.primary} />
      </View>
      <Text style={styles.emptyTitle}>No Enrolled Schemes</Text>
      <Text style={styles.emptySubtext}>
        You haven't enrolled in any savings scheme yet. Start your jewelry savings journey today!
      </Text>
      <TouchableOpacity style={styles.emptyEnrollBtn} onPress={handleEnrollPress}>
        <Ionicons name="open-outline" size={16} color="#fff" style={{ marginRight: 8 }} />
        <Text style={styles.emptyEnrollBtnText}>ENROLL NOW</Text>
      </TouchableOpacity>
    </View>
  );

  const renderError = () => (
    <View style={styles.errorContainer}>
      <View style={styles.errorIconWrapper}>
        <Ionicons name="warning-outline" size={28} color="#B42318" />
      </View>
      <Text style={styles.errorText}>{error}</Text>
      {error?.includes("phone") && (
        <TouchableOpacity style={styles.errorBtn} onPress={() => router.push("/account")}>
          <Text style={styles.errorBtnText}>UPDATE PROFILE</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderSchemeList = () => (
    <FlatList
      data={schemes}
      keyExtractor={(s) => String(s.scheme_enrollment_id)}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={THEME.brand} colors={[THEME.brand]} />}
      contentContainerStyle={styles.listContent}
      ListFooterComponent={schemes.length > 0 ? <EnrollBar onPress={handleEnrollPress} /> : null}
      ListEmptyComponent={renderEmptyState}
      renderItem={({ item }) => (
        <SchemeCard
          scheme={item}
          user={{ ...user, phone: user?.phone || user?.mobile || authMobile }}
          token={accessToken}
          onChange={updateScheme}
          refreshKey={refreshKey}
        />
      )}
    />
  );

  return (
    <SafeAreaView style={styles.container}>
      <AccountHeader title="My Schemes" />
      
      {loading ? (
        // Skeleton of SchemeCard: savings card, next installment card, month list
        <View style={styles.listContent}>
          <View style={THEME_UI.card}>
            <View style={[THEME_UI.row, { marginBottom: 18 }]}>
              <Shimmer width={130} height={18} radius={6} />
              <Shimmer width={56} height={20} radius={999} />
            </View>
            <Shimmer width={100} height={24} radius={6} />
            <Shimmer width="100%" height={4} radius={2} style={{ marginTop: 14, marginBottom: 18 }} />
            {[0, 1, 2].map((i) => (
              <View key={i} style={[THEME_UI.row, { marginTop: 10 }]}>
                <Shimmer width={120} height={13} radius={6} />
                <Shimmer width={56} height={13} radius={6} />
              </View>
            ))}
          </View>
          <View style={THEME_UI.card}>
            <Shimmer width={130} height={12} radius={6} style={{ marginBottom: 14 }} />
            <View style={THEME_UI.row}>
              <Shimmer width={70} height={16} radius={6} />
              <Shimmer width={64} height={16} radius={6} />
            </View>
            <Shimmer width={220} height={12} radius={6} style={{ marginTop: 8 }} />
          </View>
          <View style={THEME_UI.card}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={styles.skeletonMonth}>
                <Shimmer width={20} height={20} radius={10} />
                <View style={{ flex: 1 }}>
                  <Shimmer width={120} height={13} radius={6} />
                  <Shimmer width={150} height={11} radius={5} style={{ marginTop: 6 }} />
                </View>
                <Shimmer width={70} height={34} radius={10} />
              </View>
            ))}
          </View>
        </View>
      ) : error ? (
        renderError()
      ) : (
        renderSchemeList()
      )}
    </SafeAreaView>
  );
}

// Themed to match home / PLP / PDP / checkout (CART_TYPE + appTheme).
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.pageBg },
  centerContent: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { ...CART_TYPE.meta, marginTop: 14 },

  // List View
  listContent: { padding: 16, paddingBottom: 40 },
  skeletonMonth: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60 },

  // Empty / Error States
  emptyContainer: { ...THEME_UI.card, padding: 28, alignItems: "center", marginTop: 8 },
  emptyIconWrapper: { width: 64, height: 64, borderRadius: 32, backgroundColor: THEME.warmTint, justifyContent: "center", alignItems: "center", marginBottom: 16 },
  emptyTitle: { ...CART_TYPE.pageTitle, marginBottom: 6, textAlign: "center" },
  emptySubtext: { ...CART_TYPE.body, textAlign: "center", marginBottom: 20 },
  emptyEnrollBtn: { ...THEME_UI.primaryBtn, minWidth: 200 },
  emptyEnrollBtnText: { ...THEME_UI.primaryBtnText },

  errorContainer: { ...THEME_UI.card, padding: 28, margin: 16, alignItems: "center" },
  errorIconWrapper: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#FBEAEA", justifyContent: "center", alignItems: "center", marginBottom: 16 },
  errorText: { ...CART_TYPE.body, color: CART_INK.primary, textAlign: "center", marginBottom: 20 },
  errorBtn: { ...THEME_UI.primaryBtn, minWidth: 200 },
  errorBtnText: { ...THEME_UI.primaryBtnText },

  // Enroll Bar
  enrollBarContainer: { alignItems: "stretch", marginTop: 4, marginBottom: 20 },
  enrollBarBtn: { ...THEME_UI.outlineBtn },
  enrollBarText: { ...THEME_UI.outlineBtnText },
});
