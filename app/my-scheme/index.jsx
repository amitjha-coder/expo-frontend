import React, { useCallback, useEffect, useState } from "react";
import { Platform, StyleSheet, Text, View, FlatList, ActivityIndicator, TouchableOpacity, RefreshControl } from "react-native";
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

function cleanPhoneNumber(raw) {
  if (!raw) return "";
  const digits = String(raw).replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  if (digits.length === 10) return digits;
  if (digits.length > 10) return digits.slice(-10);
  return digits;
}

function fmtAmount(val) {
  if (val === null || val === undefined) return "0";
  return Number(val).toLocaleString("en-IN");
}

function fmtDate(str) {
  if (!str) return "—";
  const d = new Date(str);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

const StatusBadge = ({ status }) => {
  const isActive = status === 1;
  return (
    <View style={[styles.badge, isActive ? styles.badgeActive : styles.badgeInactive]}>
      <Text style={[styles.badgeText, isActive ? styles.badgeTextActive : styles.badgeTextInactive]}>
        {isActive ? "ACTIVE" : "INACTIVE"}
      </Text>
    </View>
  );
};

const PaymentBadge = ({ made }) => {
  return (
    <View style={[styles.badge, made ? styles.badgeActive : styles.badgePending]}>
      <Text style={[styles.badgeText, made ? styles.badgeTextActive : styles.badgeTextPending]}>
        {made ? "PAID" : "PENDING"}
      </Text>
    </View>
  );
};

const EnrollBar = ({ onPress }) => (
  <View style={styles.enrollBarContainer}>
    <TouchableOpacity style={styles.enrollBarBtn} onPress={onPress}>
      <Ionicons name="open-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
      <Text style={styles.enrollBarText}>ENROLL NEW SCHEME</Text>
    </TouchableOpacity>
  </View>
);

export default function MySchemesPage() {
  const [schemes, setSchemes] = useState([]);
  const [selectedScheme, setSelectedScheme] = useState(null);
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

  const onRefresh = () => {
    setRefreshing(true);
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
      keyExtractor={(s, i) => i.toString()}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={THEME.brand} colors={[THEME.brand]} />}
      contentContainerStyle={styles.listContent}
      ListFooterComponent={schemes.length > 0 ? <EnrollBar onPress={handleEnrollPress} /> : null}
      ListEmptyComponent={renderEmptyState}
      renderItem={({ item: s }) => (
        <TouchableOpacity 
          style={styles.schemeCard}
          onPress={() => setSelectedScheme(s)}
          activeOpacity={0.7}
        >
          <View style={styles.schemeCardHeader}>
            <View>
              <Text style={styles.schemeCardCodeLabel}>{s.scheme_code || s.scheme_unique_code || s.document_no}</Text>
              <Text style={styles.schemeCardName}>{s.party_name || "—"}</Text>
            </View>
            <View style={styles.schemeCardHeaderRight}>
              <StatusBadge status={s.scheme_status} />
              <Ionicons name="chevron-forward" size={16} color={CART_INK.tertiary} style={{ marginLeft: 4 }} />
            </View>
          </View>
          <View style={styles.schemeCardGrid}>
            <View style={styles.schemeCardCol}>
              <Text style={styles.schemeCardGridLabel}>Code</Text>
              <Text style={styles.schemeCardGridValue}>{s.scheme_unique_code || s.document_no || "—"}</Text>
            </View>
            <View style={styles.schemeCardCol}>
              <Text style={styles.schemeCardGridLabel}>Amount</Text>
              <Text style={styles.schemeCardGridValue}>₹{fmtAmount(s.scheme_amount)}</Text>
            </View>
          </View>
        </TouchableOpacity>
      )}
    />
  );

  const renderSchemeDetail = () => {
    const s = selectedScheme;
    const details = s.scheme_monthly_details || [];
    const displayName = s.scheme_display_name || `${s.scheme_unique_code || s.document_no || ""} | ${s.scheme_code || ""}`;

    return (
      <View style={styles.detailContainer}>
        <View style={styles.detailHeader}>
          <TouchableOpacity style={styles.backBtn} onPress={() => setSelectedScheme(null)}>
            <Ionicons name="arrow-back" size={20} color={COLORS.primary} />
          </TouchableOpacity>
          <View style={styles.detailHeaderTitleBox}>
            <Text style={styles.detailHeaderTitle}>{displayName}</Text>
            <Text style={styles.detailHeaderSubtext}>Monthly payment history</Text>
          </View>
        </View>

        {details.length > 0 ? (
          <FlatList
            data={details}
            keyExtractor={(d, i) => i.toString()}
            contentContainerStyle={styles.detailListContent}
            ListFooterComponent={<EnrollBar onPress={handleEnrollPress} />}
            renderItem={({ item: d, index: i }) => (
              <View style={styles.monthlyCard}>
                <View style={styles.monthlyCardHeader}>
                  <Text style={styles.monthlyCardTitle}>MONTH {i + 1}</Text>
                  <PaymentBadge made={d.payment_made} />
                </View>
                <View style={styles.monthlyGrid}>
                  <View style={styles.monthlyCol}>
                    <Text style={styles.monthlyLabel}>DUE DATE</Text>
                    <Text style={styles.monthlyValue}>{fmtDate(d.due_date)}</Text>
                  </View>
                  <View style={styles.monthlyCol}>
                    <Text style={styles.monthlyLabel}>AMOUNT</Text>
                    <Text style={styles.monthlyValue}>₹{fmtAmount(d.month_amount)}</Text>
                  </View>
                  <View style={styles.monthlyCol}>
                    <Text style={styles.monthlyLabel}>PAID ON</Text>
                    <Text style={styles.monthlyValue}>{fmtDate(d.paid_on_date)}</Text>
                  </View>
                  <View style={styles.monthlyCol}>
                    <Text style={styles.monthlyLabel}>DELAY</Text>
                    <Text style={styles.monthlyValue}>{d.delay_days ?? 0} days</Text>
                  </View>
                  <View style={styles.monthlyCol}>
                    <Text style={styles.monthlyLabel}>DAYS HELD</Text>
                    <Text style={styles.monthlyValue}>{d.days_held ?? "—"}</Text>
                  </View>
                  <View style={styles.monthlyCol}>
                    <Text style={styles.monthlyLabel}>APPLIED RATE</Text>
                    <Text style={styles.monthlyValue}>{d.applied_rate ?? "—"}</Text>
                  </View>
                </View>
              </View>
            )}
          />
        ) : (
          <View style={styles.noDetailsCard}>
            <Text style={styles.noDetailsText}>No monthly details available for this scheme.</Text>
            <EnrollBar onPress={handleEnrollPress} />
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <AccountHeader title="My Schemes" />
      
      {loading ? (
        // Skeleton of the scheme list cards (code + name | status, then Code / Amount grid)
        <View style={styles.listContent}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={styles.schemeCard}>
              <View style={styles.schemeCardHeader}>
                <View>
                  <Shimmer width={90} height={11} radius={4} style={{ marginBottom: 6 }} />
                  <Shimmer width={150} height={16} radius={4} />
                </View>
                <View style={styles.schemeCardHeaderRight}>
                  <Shimmer width={60} height={20} radius={999} />
                  <Shimmer width={16} height={16} radius={8} style={{ marginLeft: 4 }} />
                </View>
              </View>
              <View style={styles.schemeCardGrid}>
                {[0, 1].map((c) => (
                  <View key={c} style={styles.schemeCardCol}>
                    <Shimmer width={44} height={11} radius={4} style={{ marginBottom: 6 }} />
                    <Shimmer width={c ? 80 : 100} height={14} radius={4} />
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      ) : error ? (
        renderError()
      ) : selectedScheme ? (
        renderSchemeDetail()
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

  // Badges
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  badgeText: { ...CART_TYPE.badge, letterSpacing: 0.4 },
  badgeActive: { backgroundColor: THEME.successSoft },
  badgeTextActive: { color: CART_INK.success },
  badgeInactive: { backgroundColor: "#FBEAEA" },
  badgeTextInactive: { color: "#B42318" },
  badgePending: { backgroundColor: THEME.goldSoft },
  badgeTextPending: { color: CART_INK.warning },

  // List View
  listContent: { padding: 16, paddingBottom: 40 },
  schemeCard: { ...THEME_UI.card, marginBottom: 12 },
  schemeCardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 },
  schemeCardHeaderRight: { flexDirection: "row", alignItems: "center" },
  schemeCardCodeLabel: { ...CART_TYPE.overline, fontSize: CART_TYPE.caption.fontSize, color: THEME.brand, marginBottom: 2 },
  schemeCardName: { ...CART_TYPE.heading },
  schemeCardGrid: { flexDirection: "row", borderTopWidth: 1, borderTopColor: THEME.border, paddingTop: 12 },
  schemeCardCol: { flex: 1 },
  schemeCardGridLabel: { ...CART_TYPE.caption, marginBottom: 2 },
  schemeCardGridValue: { ...CART_TYPE.value },

  // Detail View
  detailContainer: { flex: 1 },
  detailHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 },
  backBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: THEME.warmTint, justifyContent: "center", alignItems: "center", marginRight: 12 },
  detailHeaderTitleBox: { flex: 1 },
  detailHeaderTitle: { ...CART_TYPE.pageTitle, fontSize: CART_TYPE.price.fontSize },
  detailHeaderSubtext: { ...CART_TYPE.caption, marginTop: 2 },
  detailListContent: { padding: 16, paddingBottom: 40 },
  monthlyCard: { ...THEME_UI.card, marginBottom: 12 },
  monthlyCardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingBottom: 12, marginBottom: 12, borderBottomWidth: 1, borderBottomColor: THEME.border },
  monthlyCardTitle: { ...CART_TYPE.overline, color: THEME.brand },
  monthlyGrid: { flexDirection: "row", flexWrap: "wrap" },
  monthlyCol: { width: "50%", marginBottom: 12 },
  monthlyLabel: { ...CART_TYPE.caption, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 2 },
  monthlyValue: { ...CART_TYPE.value },
  noDetailsCard: { ...THEME_UI.card, padding: 24, margin: 16, alignItems: "center" },
  noDetailsText: { ...CART_TYPE.body, textAlign: "center", marginBottom: 12 },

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
  enrollBarContainer: { alignItems: "stretch", marginTop: 8, marginBottom: 20 },
  enrollBarBtn: { ...THEME_UI.primaryBtn },
  enrollBarText: { ...THEME_UI.primaryBtnText },
});
