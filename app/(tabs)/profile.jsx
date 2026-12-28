import React, { useRef, useState, useEffect, useCallback } from "react";
import { Platform, StyleSheet, Text, View, ScrollView, TouchableOpacity, Alert, Animated, Dimensions, Linking } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useDispatch, useSelector } from "react-redux";
import { useIsFocused } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import * as WebBrowser from "expo-web-browser";
import { useFocusStatusBar } from "@/hooks/useFocusStatusBar";
import Constants from "expo-constants";
import { LoginBottomSheet } from "@/components/LoginBottomSheet";

import { logout } from "@/store/slices/authSlice";
import { COLORS } from "@/constants/colors";
import { clearCart } from "@/store/slices/cartSlice";
import { clearWishlist } from "@/store/slices/wishlistSlice";
import { persistor } from "@/store";
import { performFullLogout } from "@/utils/logoutHelper";
import { fetchNotificationsHistory, fetchCustomerDashboardStats, fetchCustomerOrders, fetchNectorPoints, deleteCustomerAccount } from "@/lib/api";
import { fetchServerProgress } from "@/lib/rewardsApi";
import { isProfileCompleteFromProgress, mergeProfileForms, normalizeProgress, readProfileCache } from "@/lib/profileCompletion";
import { pushPageView, pushPromoClick, pushToDataLayer, trackContactUsClicked } from "@/lib/analytics";
import { openWhatsApp } from "@/utils/whatsapp";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { THEME, THEME_UI } from "@/constants/appTheme";

const NPS_SURVEY_URLS = {
  buyer: "https://survey.webengage.com/ws/1qa0k91",
  nonBuyer: "https://survey.webengage.com/ws/~2kn51g5",
};

const MENU_ITEMS = [
  { id: "profile", label: "My Profile", subtext: "Update your profile details", icon: "person-outline", route: "/account", iconColor: "#594340", iconBg: "#F5EFEA" },
  { id: "addresses", label: "Saved Addresses", subtext: "Manage delivery addresses", icon: "location-outline", route: "/addresses", iconColor: "#0F766E", iconBg: "#EDF9F7" },
  { id: "rewards", label: "Rewards", subtext: "Earn and manage Lucira coins", icon: "gift-outline", route: "/rewards", iconColor: "#B8821E", iconBg: "#FBF5E6" },
  { id: "wishlist", label: "Wishlist", subtext: "Your most loved jewellery", icon: "heart-outline", route: "/wishlist", iconColor: "#BE185D", iconBg: "#FDF0F6" },
  { id: "schemes", label: "My Schemes", subtext: "Manage your schemes", icon: "ticket-outline", route: "/my-scheme", iconColor: "#6D28D9", iconBg: "#F4F0FF" },
  { id: "dgrp", label: "My DGRP Plans", subtext: "Track locked gold rate & installments", icon: "shield-checkmark-outline", route: "/my-dgrp", iconColor: "#8A6A3A", iconBg: "#FBF3EA" },
];

export default function ProfileMenuPage() {
  const dispatch = useDispatch();
  const user = useSelector((s) => s.auth?.user);
  const token = useSelector((s) => s.auth?.accessToken);
  const loginSheetRef = useRef(null);

  const [notificationCount, setNotificationCount] = useState(0);
  const [stats, setStats] = useState({ orders: 0, points: 0 });
  const statsLoadedRef = useRef(false);
  const [serverProgress, setServerProgress] = useState(null);

  const loadStats = useCallback(async () => {
    if (!token) return;
    try {
      const [sData, oData, nData, progData, cachedProfile] = await Promise.all([
        fetchCustomerDashboardStats(token).catch(() => ({ points: 0 })),
        // null (not an empty list) on failure, so a failed call is never read as "0 orders"
        fetchCustomerOrders(token, null, 250).catch(() => null),
        user?.id ? fetchNectorPoints(user?.id).catch(() => null) : Promise.resolve(null),
        user?.id ? fetchServerProgress(user?.id, token).catch(() => null) : Promise.resolve(null),
        user?.id ? readProfileCache(user?.id) : Promise.resolve(null),
      ]);

      const nectarPoints = nData?.data?.points_balance ?? nData?.points_balance;
      if (progData || cachedProfile) {
        const normalized = progData ? normalizeProgress(progData) : { profileComplete: false, rewardGranted: false, formData: {} };
        setServerProgress({
          profileComplete: Boolean(normalized.profileComplete || cachedProfile?.profileComplete),
          rewardGranted: Boolean(normalized.rewardGranted),
          formData: mergeProfileForms(normalized.formData, cachedProfile?.formData || {}),
        });
      }

      // Only a successful orders call counts as loaded; otherwise Send Feedback re-checks
      // before choosing the buyer / non-buyer survey.
      statsLoadedRef.current = Boolean(oData);
      setStats({
        points: nectarPoints ?? sData?.points ?? 0,
        orders: oData?.orders?.length || 0
      });
    } catch (e) {
      console.log("Failed to load stats", e);
    }
  }, [token, user?.id]);

  const loadNotificationsCount = useCallback(async () => {
    try {
      const notifications = await fetchNotificationsHistory();
      const storedRead = await AsyncStorage.getItem("readNotificationIds");
      const storedDeleted = await AsyncStorage.getItem("deletedNotificationIds");

      let readIds = new Set();
      let deletedIds = new Set();

      if (storedRead) readIds = new Set(JSON.parse(storedRead));
      if (storedDeleted) deletedIds = new Set(JSON.parse(storedDeleted));

      const unreadCount = notifications.filter(n => !readIds.has(n.id || n._id) && !deletedIds.has(n.id || n._id)).length;
      setNotificationCount(unreadCount);
    } catch (error) {
      console.error("Failed to load notifications count", error);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      pushPageView({
        page_name: "Profile",
        location_id: "profile_tab",
        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
      });
      if (!user) {
        setTimeout(() => {
          loginSheetRef.current?.open();
        }, 100);
      } else {
        loadNotificationsCount();
        loadStats();
      }
    }, [user, loadNotificationsCount, loadStats])
  );

  useEffect(() => {
    let subscription;
    try {
      const isExpoGo = Constants.appOwnership === 'expo' || Constants.executionEnvironment === 'storeClient';
      const { requireOptionalNativeModule } = require("expo-modules-core");
      const hasExpoApplication = Boolean(requireOptionalNativeModule?.("ExpoApplication"));
      if (!isExpoGo && Platform.OS !== 'web' && hasExpoApplication) {
        const Notifications = require("expo-notifications");
        subscription = Notifications.addNotificationReceivedListener(notification => {
          // Optimistically increment the count immediately for a snappy UX, 
          // then fetch the latest history in the background to ensure consistency
          setNotificationCount(prev => prev + 1);
          loadNotificationsCount();
        });
      }
    } catch (e) {
      console.log("Push notifications not supported on this platform", e);
    }

    return () => {
      if (subscription) subscription.remove();
    };
  }, [loadNotificationsCount]);

  const fName = user?.firstName || user?.first_name || "";
  const lName = user?.lastName || user?.last_name || "";
  const displayName = (user ? `${fName} ${lName}`.trim() : "User") || "User";

  let filledFields = 0;
  const totalFields = 9;

  if (fName) filledFields++;
  if (lName) filledFields++;
  if (user?.email) filledFields++;
  if (user?.phone || user?.mobile) filledFields++;

  const fd = serverProgress?.formData || {};
  if (fd.date_of_birth) filledFields++;
  if (fd.gender) filledFields++;
  if (fd.pincode) filledFields++;
  if (fd.profession) filledFields++;
  if (fd.marital_status) filledFields++;

  // Prompt visibility follows the website rule (lib/profileCompletion); the % is just the progress bar.
  const isProfileComplete = isProfileCompleteFromProgress(serverProgress ? normalizeProgress(serverProgress) : null, user);
  let profileCompletion = user ? Math.round((filledFields / totalFields) * 100) : 0;
  if (profileCompletion > 99 && !isProfileComplete) {
    profileCompletion = 99; // cap at 99% until the profile counts as complete
  }
  if (isProfileComplete) {
    profileCompletion = 100;
  }

  const scrollY = useRef(new Animated.Value(0)).current;
  const [isDarkStatusBar, setIsDarkStatusBar] = useState(false);
  const isDarkStatusBarRef = useRef(false);
  const insets = useSafeAreaInsets();
  const [headerHeight, setHeaderHeight] = useState(150);
  const isFocused = useIsFocused();
  const statusBarStyle = !user || isDarkStatusBar ? "dark" : "light";
  useFocusStatusBar(statusBarStyle);

  useEffect(() => {
    const threshold = Math.max(0, headerHeight - insets.top - 10);
    const listener = scrollY.addListener(({ value }) => {
      const shouldBeDark = value > threshold;
      if (shouldBeDark !== isDarkStatusBarRef.current) {
        isDarkStatusBarRef.current = shouldBeDark;
        setIsDarkStatusBar(shouldBeDark);
      }
    });
    return () => {
      scrollY.removeListener(listener);
    };
  }, [headerHeight, insets.top, scrollY]);

  const headerTranslateY = scrollY.interpolate({
    inputRange: [0, 100],
    outputRange: [0, -40],
    extrapolate: "clamp",
  });

  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 80],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  const stickyStatusBarOpacity = scrollY.interpolate({
    inputRange: [Math.max(0, headerHeight - insets.top - 20), Math.max(1, headerHeight - insets.top)],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const handleLogout = () => {
    if (Platform.OS === "web") {
      const confirmed = typeof window !== "undefined" ? window.confirm("Are you sure you want to sign out?") : true;
      if (confirmed) {
        performFullLogout(dispatch, router);
      }
      return;
    }
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: () => performFullLogout(dispatch, router),
      },
    ]);
  };

  const handleDeleteAccount = () => {
    const proceedDelete = async () => {
      try {
        if (token) {
          await deleteCustomerAccount(token);
        }
      } catch (error) {
        console.log("Delete account API error:", error);
        Alert.alert("Error", "Could not delete your account. Please try again or contact support.");
        return;
      }
      await performFullLogout(dispatch, router);
      setTimeout(() => {
        Alert.alert("Account Deleted", "Your account and data have been successfully deleted.");
      }, 500);
    };

    if (Platform.OS === "web") {
      const confirmed = typeof window !== "undefined"
        ? window.confirm("Are you sure you want to permanently delete your account? This action cannot be undone and all your data will be removed.")
        : true;
      if (confirmed) {
        proceedDelete();
      }
      return;
    }

    Alert.alert(
      "Delete Account",
      "Are you sure you want to permanently delete your account? This action cannot be undone and all your data will be removed.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: proceedDelete,
        },
      ]
    );
  };

  if (!user) {
    return (
      <View style={styles.loggedOut}>
        {isFocused && <StatusBar style={statusBarStyle} />}
        <View style={styles.loggedOutIcon}>
          <Ionicons name="person-outline" size={28} color={THEME.brand} />
        </View>
        <Text style={styles.loggedOutTitle}>Your Lucira account</Text>
        <Text style={styles.loggedOutText}>Please login to view your profile</Text>
        <TouchableOpacity
          onPress={() => loginSheetRef.current?.open()}
          style={[THEME_UI.primaryBtn, styles.loggedOutBtn]}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <Text style={THEME_UI.primaryBtnText}>Login Now</Text>
        </TouchableOpacity>
        <LoginBottomSheet ref={loginSheetRef} onSuccess={() => { }} />
      </View>
    );
  }

  const track = (promo_id, promo_name, creative_name = "Profile Quick Card") =>
    pushPromoClick({
      creative_name,
      promo_id,
      promo_name,
      location_id: "profile_tab",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });

  const QUICK_CARDS = [
    { id: "orders", name: "Orders", title: `Orders (${stats.orders})`, sub: "View your orders", icon: <Ionicons name="bag-handle-outline" size={20} color="#B45309" />, iconBg: "#FEF3E6", route: "/orders" },
    { id: "schemes", name: "9+1 Scheme", title: "9+1 Scheme", sub: "Start saving for jewellery", icon: <Ionicons name="diamond-outline" size={20} color="#7C3AED" />, iconBg: "#F5F0FF", route: "/(tabs)/schemes" },
    {
      id: "rewards",
      name: "Rewards",
      title: `${stats.points} Lucira Points`,
      sub: "Earn more points",
      icon: (
        <Image
          source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/lucira-coin.png?v=1786602463" }}
          style={{ width: 24, height: 24 }}
          contentFit="contain"
        />
      ),
      iconBg: "#FBF4E6",
      route: "/rewards",
      gold: true,
    },
    { id: "notifications", name: "Notifications", title: "Notifications", sub: "View updates & offers", icon: <Ionicons name="notifications-outline" size={20} color="#2563EB" />, iconBg: "#EFF6FF", route: "/notifications", badge: notificationCount },
  ];

  return (
    <View style={styles.container}>
      {isFocused && <StatusBar style={statusBarStyle} />}

      {/* Sticky White Background for Status Bar */}
      <Animated.View
        style={[
          styles.stickyStatusBar,
          {
            height: insets.top > 0 ? insets.top : 40,
            opacity: stickyStatusBarOpacity,
          },
        ]}
      />

      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 12) + 96 }}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
        scrollEventThrottle={16}
        style={styles.scrollView}
      >
        {/* Brand header — inside the scroll view so its Complete button receives taps. */}
        <View style={styles.brandHeader} onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}>
          <SafeAreaView edges={["top"]}>
            <Animated.View style={[styles.headerContent, { opacity: headerOpacity, transform: [{ translateY: headerTranslateY }] }]}>
              <View style={styles.headerLeft}>
                <Text style={styles.headerOverline}>My Account</Text>
                <Text style={styles.headerTitle} numberOfLines={1}>Hi, {displayName}</Text>
                {profileCompletion < 100 && (
                  <Text style={styles.headerSubtitle}>
                    Complete your profile and get 500 Lucira coins
                  </Text>
                )}
                <View style={styles.progressRow}>
                  <View style={styles.progressBarContainer}>
                    <View style={[styles.progressBarFill, { width: `${profileCompletion}%` }]} />
                  </View>
                  <Text style={styles.progressText}>{profileCompletion}%</Text>
                </View>
              </View>
              {profileCompletion < 100 && (
                <TouchableOpacity style={styles.completeBtn} onPress={() => router.push("/rewards")} activeOpacity={0.85}>
                  <Text style={styles.completeBtnText}>Complete</Text>
                </TouchableOpacity>
              )}
            </Animated.View>
          </SafeAreaView>
        </View>

        <View style={styles.scrollContent}>

          {/* Quick cards (2 x 2) */}
          <View style={styles.quickGrid}>
            {QUICK_CARDS.map((c) => (
              <TouchableOpacity
                key={c.id}
                style={styles.actionCard}
                activeOpacity={0.85}
                onPress={() => {
                  track(c.id, c.name);
                  router.push(c.route);
                }}
              >
                <View
                  style={[
                    styles.actionIconWrapper,
                    c.iconBg && { backgroundColor: c.iconBg },
                  ]}
                >
                  {c.icon}
                  {c.badge > 0 && (
                    <View style={styles.notificationBadge}>
                      <Text style={styles.notificationBadgeText}>
                        {c.badge > 99 ? '99+' : c.badge}
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={styles.actionCardTitle} numberOfLines={1}>{c.title}</Text>
                <Text style={styles.actionCardSubtext} numberOfLines={1}>{c.sub}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Account */}
          <Text style={styles.groupLabel}>Account</Text>
          <View style={styles.menuCard}>
            {MENU_ITEMS.map((item, idx) => (
              <MenuRow
                key={item.id}
                icon={item.icon}
                iconColor={item.iconColor}
                iconBg={item.iconBg}
                title={item.label}
                sub={item.subtext}
                last={idx === MENU_ITEMS.length - 1}
                onPress={() => {
                  track(item.id, item.label, "Profile Menu Click");
                  router.push(item.route);
                }}
              />
            ))}
          </View>

          {/* Help & legal */}
          <Text style={styles.groupLabel}>Help & legal</Text>
          <View style={styles.menuCard}>
            <MenuRow
              icon="mail-outline"
              iconColor="#0284C7"
              iconBg="#EEF8FE"
              title="Send Feedback"
              sub="Let us know how we can improve"
              onPress={async () => {
                let orderCount = stats.orders;
                if (token && !statsLoadedRef.current) {
                  try {
                    const oData = await fetchCustomerOrders(token, null, 1);
                    orderCount = oData?.orders?.length || 0;
                  } catch {}
                }
                const isBuyer = orderCount > 0;
                const surveyUrl = isBuyer ? NPS_SURVEY_URLS.buyer : NPS_SURVEY_URLS.nonBuyer;
                track("send_feedback", isBuyer ? "NPS Survey Buyer" : "NPS Survey Non-Buyer", "Profile Menu Click");
                if (Platform.OS === "web") {
                  Linking.openURL(surveyUrl);
                } else {
                  WebBrowser.openBrowserAsync(surveyUrl).catch(() => Linking.openURL(surveyUrl));
                }
              }}
            />
            <MenuRow icon="shield-checkmark-outline" iconColor="#15803D" iconBg="#EEF9F1" title="Privacy Policy" sub="How we protect your data" onPress={() => router.push('/privacy-policy')} />
            <MenuRow icon="document-text-outline" iconColor="#475569" iconBg="#F1F5F9" title="Terms of Use" sub="Our terms and conditions" onPress={() => router.push('/terms-of-use')} last />
          </View>

          {/* Session */}
          <View style={[styles.menuCard, { marginTop: 16 }]}>
            <MenuRow icon="log-out-outline" title="Sign Out" sub="Log out from your account" onPress={handleLogout} danger />
            <MenuRow icon="trash-outline" iconColor="#9F1239" iconBg="#FFF1F2" title="Delete Account" sub="Permanently delete your account and data" onPress={handleDeleteAccount} last />
          </View>

          {/* Support */}
          <View style={styles.footerSection}>
            <Text style={styles.supportTitle}>Need help?</Text>
            <View style={styles.supportRow}>
              <TouchableOpacity
                onPress={() => {
                  trackContactUsClicked("WhatsApp");
                  openWhatsApp("Hi, I want to get more information about Lucira");
                }}
                style={[THEME_UI.outlineBtn, styles.supportBtn]}
                activeOpacity={0.85}
              >
                <Ionicons name="logo-whatsapp" size={18} color={COLORS.whatsapp} />
                <Text style={styles.supportBtnText}>Chat on WhatsApp</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  trackContactUsClicked("Call");
                  Linking.openURL('tel:+919004436052');
                }}
                style={[THEME_UI.outlineBtn, styles.supportBtn]}
                activeOpacity={0.85}
              >
                <Ionicons name="call-outline" size={17} color={THEME.brand} />
                <Text style={styles.supportBtnText}>Talk to experts</Text>
              </TouchableOpacity>
            </View>

            {/* Version comes from app.json (expo.version), so it stays right after each bump */}
            <Text style={styles.versionText}>
              App Version {Constants.expoConfig?.version || ""}
            </Text>
          </View>
        </View>
      </Animated.ScrollView>
    </View>
  );
}

const { height: SCREEN_HEIGHT } = Dimensions.get("window");
// One row in a menu card (module scope so rows are not remounted each render)
const MenuRow = ({ icon, iconColor, iconBg, title, sub, onPress, last, danger }) => (
  <>
    <TouchableOpacity style={styles.menuListItem} onPress={onPress} activeOpacity={0.7} accessibilityRole="button">
      <View
        style={[
          styles.menuIconWrapper,
          danger
            ? styles.menuIconDanger
            : iconBg && { backgroundColor: iconBg },
        ]}
      >
        <Ionicons name={icon} size={20} color={danger ? DANGER : iconColor || THEME.brand} />
      </View>
      <View style={styles.menuTextContainer}>
        <Text style={[styles.menuTitle, danger && { color: DANGER }]}>{title}</Text>
        {!!sub && <Text style={styles.menuSubtext}>{sub}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={18} color={danger ? DANGER : CART_INK.tertiary} />
    </TouchableOpacity>
    {!last && <View style={styles.menuDivider} />}
  </>
);

const DANGER = "#B42318";
// Home header palette (components/AppHeader.jsx): deep brown bar, gold labels.
const HEADER_BG = "#270F05";
const HEADER_GOLD = "#E8C48A";
const HEADER_ACCENT = "#FFFFFF";

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.pageBg },

  /* Logged out */
  loggedOut: { flex: 1, backgroundColor: THEME.pageBg, justifyContent: "center", alignItems: "center", padding: 24 },
  loggedOutIcon: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: THEME.warmTint,
    justifyContent: "center", alignItems: "center",
    marginBottom: 16,
  },
  loggedOutTitle: { ...CART_TYPE.pageTitle, marginBottom: 4 },
  loggedOutText: { ...CART_TYPE.body, marginBottom: 20 },
  loggedOutBtn: { alignSelf: "stretch", maxWidth: 280, width: "100%", marginHorizontal: "auto" },

  /* Brand header */
  // Same dark brand header as Home (AppHeader #270F05), with the page curving up over it.
  brandHeader: {
    backgroundColor: HEADER_BG,
    paddingBottom: 40,
  },
  headerOverline: { ...CART_TYPE.badge, color: HEADER_GOLD, marginBottom: 2 },
  stickyStatusBar: {
    position: "absolute", top: 0, left: 0, right: 0,
    backgroundColor: "#FFFFFF",
    zIndex: 2, elevation: 2,
  },
  scrollView: { flex: 1, zIndex: 1 },
  headerContent: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingTop: 16,
    alignItems: "center",
    gap: 12,
  },
  headerLeft: { flex: 1 },
  headerTitle: { ...CART_TYPE.pageTitle, color: "#FFFFFF", marginBottom: 2 },
  headerSubtitle: { ...CART_TYPE.body, color: "rgba(255,255,255,0.82)", marginBottom: 8 },
  progressRow: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  progressBarContainer: {
    width: 120, height: 4,
    backgroundColor: "rgba(255,255,255,0.25)",
    borderRadius: 2,
    marginRight: 8,
    overflow: "hidden",
  },
  progressBarFill: { height: "100%", backgroundColor: HEADER_GOLD, borderRadius: 2 },
  progressText: { ...CART_TYPE.badge, color: "#FFFFFF" },
  completeBtn: {
    alignSelf: "flex-end",
    backgroundColor: HEADER_ACCENT,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  completeBtnText: { ...CART_TYPE.badge, color: HEADER_BG },

  scrollContent: {
    backgroundColor: THEME.pageBg,
    minHeight: SCREEN_HEIGHT,
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 140 : 100,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -24, // curve up over the dark header, like Home
  },

  /* Quick cards */
  quickGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10, marginBottom: 8 },
  actionCard: {
    width: "48.6%",
    backgroundColor: "#FFFFFF",
    padding: 14,
    borderRadius: 16,
  },
  actionIconWrapper: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: "#F7F1EC",
    justifyContent: "center", alignItems: "center",
    marginBottom: 12,
  },
  actionIconGold: { backgroundColor: "#FBF4E6" },
  actionCardTitle: { ...CART_TYPE.heading },
  actionCardSubtext: { ...CART_TYPE.caption, marginTop: 2 },
  notificationBadge: {
    position: 'absolute', top: -5, right: -5,
    backgroundColor: DANGER,
    borderRadius: 10,
    minWidth: 18, height: 18,
    justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 2, borderColor: "#FFFFFF",
  },
  notificationBadgeText: { ...CART_TYPE.micro, color: '#FFFFFF' },

  /* Menu */
  groupLabel: { ...CART_TYPE.overline, color: CART_INK.secondary, marginTop: 16, marginBottom: 8, marginLeft: 4 },
  menuCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  menuListItem: { flexDirection: "row", alignItems: "center", paddingVertical: 13 },
  menuDivider: { height: 1, backgroundColor: THEME.border, marginLeft: 52 },
  menuIconWrapper: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: "#F7F1EC",
    justifyContent: "center", alignItems: "center",
    marginRight: 14,
  },
  menuIconDanger: { backgroundColor: "#FDF2F2" },
  menuTextContainer: { flex: 1, paddingRight: 12 },
  menuTitle: { ...CART_TYPE.heading },
  menuSubtext: { ...CART_TYPE.caption, marginTop: 2 },

  /* Support */
  footerSection: { alignItems: "center", paddingTop: 24 },
  supportTitle: { ...CART_TYPE.heading, marginBottom: 12 },
  supportRow: { flexDirection: "row", gap: 10, alignSelf: "stretch" },
  supportBtn: { flex: 1, paddingHorizontal: 10, minHeight: 46 },
  supportBtnText: { ...CART_TYPE.buttonSmall, color: THEME.brand },
  versionText: { ...CART_TYPE.caption, marginTop: 24 },
});
