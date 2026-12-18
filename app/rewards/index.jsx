import React, { useState, useEffect, useCallback, useRef } from "react";
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Alert, Animated, Dimensions, Platform, KeyboardAvoidingView, useWindowDimensions } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useDispatch, useSelector } from "react-redux";
import { useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFocusStatusBar } from "@/hooks/useFocusStatusBar";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";
import * as Location from "expo-location";
import { fetchNectorPoints, fetchCustomerAddresses, fetchCustomerProfile, updateCustomerProfile } from "@/lib/api";
import { fetchServerProgress, savePersonalInfoCloud, syncWebEngageProfile, completeProfileReward, listOccasions, createOccasion, deleteOccasion } from "@/lib/rewardsApi";
import { isProfileFormComplete, isProfileCompleteFromProgress, markProfileCompleteCache, mergeProfileForms, normalizeProfileFormData, normalizeProgress, readProfileCache, saveProfileDraftCache, withUserBasics, PROFILE_REWARD_COINS } from "@/lib/profileCompletion";
import { updateUser } from "@/store/slices/authSlice";
import OccasionSheet from "@/components/rewards/OccasionSheet";
import DeleteOccasionModal from "@/components/rewards/DeleteOccasionModal";
import SlideUpModal from "@/components/SlideUpModal";
import { LinearGradient } from "expo-linear-gradient";
import Shimmer from "@/components/Shimmer";
import DateField from "@/components/DateField";
import { pushPageView, pushPromoClick, trackProfileUpdated } from "@/lib/analytics";
import { CART_TYPE, CART_INK } from "@/constants/cartType";

// Home header palette (components/AppHeader.jsx) — same as My Account.
const HEADER_BG = "#270F05";
const HEADER_GOLD = "#E8C48A";

function AccordionItem({ title, subtext, icon, iconBg, iconColor, isExpanded, onToggle, children }) {
  return (
    <View style={styles.accordionContainer}>
      <TouchableOpacity style={styles.accordionHeader} onPress={onToggle} activeOpacity={0.7}>
        <View style={styles.accordionHeaderLeft}>
          <View style={[styles.accordionIconWrap, { backgroundColor: iconBg }]}>
            <Ionicons name={icon} size={22} color={iconColor} />
          </View>
          <View style={styles.accordionTitleCol}>
            <Text style={styles.accordionTitle}>{title}</Text>
            {!!subtext && <Text style={styles.accordionSubtext}>{subtext}</Text>}
          </View>
        </View>
        <View style={styles.chevronWrap}>
          <Ionicons name={isExpanded ? "chevron-up" : "chevron-down"} size={18} color="#888" />
        </View>
      </TouchableOpacity>
      {isExpanded && <View style={styles.accordionContent}>{children}</View>}
    </View>
  );
}

function formatDate(ds) {
  if (!ds) return "";
  const parts = ds.split("-");
  if (parts.length !== 3) return ds;
  const date = new Date(parts[0], parts[1]-1, parts[2]);
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
}

export default function RewardsPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const user = useSelector((s) => s.auth?.user);
  const token = useSelector((s) => s.auth?.accessToken);
  const customerId = user?.id;

  const [loading, setLoading] = useState(true);
  const [coins, setCoins] = useState(0);
  const [profileComplete, setProfileComplete] = useState(false);
  const [completing, setCompleting] = useState(false);

  // 📊 Analytics: Page View
  useEffect(() => {
    pushPageView({
      page_name: "Rewards",
      location_id: "rewards_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);
  
  const [expandedSection, setExpandedSection] = useState("personal"); // personal | occasions
  const [occasions, setOccasions] = useState([]);
  const [isOccasionSheetOpen, setIsOccasionSheetOpen] = useState(false);
  const [occasionToDelete, setOccasionToDelete] = useState(null);
  const [isProfessionSheetOpen, setIsProfessionSheetOpen] = useState(false);

  const scrollY = useRef(new Animated.Value(0)).current;
  const scrollViewRef = useRef(null);
  const currentScrollYRef = useRef(0);
  const focusedInputRef = useRef(null);
  const firstNameRef = useRef(null);
  const lastNameRef = useRef(null);
  const mobileRef = useRef(null);
  const pincodeRef = useRef(null);
  const emailRef = useRef(null);
  const keyboardHeight = useKeyboardHeight();
  const keyboardHeightRef = useRef(0);
  const { height: windowHeight } = useWindowDimensions();

  const [isDarkStatusBar, setIsDarkStatusBar] = useState(false);
  const insets = useSafeAreaInsets();
  const [headerHeight, setHeaderHeight] = useState(250);
  const isFocused = useIsFocused();
  useFocusStatusBar(isDarkStatusBar ? "dark" : "light");

  const isDarkStatusBarRef = useRef(false);

  const scrollNodeIntoView = useCallback((node) => {
    if (!node || typeof node.measureInWindow !== "function") return;
    node.measureInWindow((_, y, __, h) => {
      const kb = keyboardHeightRef.current;
      if (!kb) return;
      const visibleBottom = windowHeight - kb - 36;
      if (y + h > visibleBottom) {
        const delta = y + h - visibleBottom + 24;
        scrollViewRef.current?.scrollTo({
          y: Math.max(0, currentScrollYRef.current + delta),
          animated: true,
        });
      }
    });
  }, [windowHeight]);

  useEffect(() => {
    keyboardHeightRef.current = keyboardHeight;
    if (keyboardHeight > 0 && focusedInputRef.current) {
      const t = setTimeout(() => scrollNodeIntoView(focusedInputRef.current), 60);
      return () => clearTimeout(t);
    }
  }, [keyboardHeight, scrollNodeIntoView]);

  const handleFieldFocus = useCallback((inputRef) => {
    focusedInputRef.current = inputRef.current;
    setTimeout(() => scrollNodeIntoView(inputRef.current), 220);
  }, [scrollNodeIntoView]);

  useEffect(() => {
    const threshold = Math.max(0, headerHeight - insets.top - 10);
    const listener = scrollY.addListener(({ value }) => {
      currentScrollYRef.current = value;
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
    inputRange: [0, 250],
    outputRange: [0, -80],
    extrapolate: "clamp",
  });

  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 180],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  const stickyStatusBarOpacity = scrollY.interpolate({
    inputRange: [Math.max(0, headerHeight - insets.top - 20), Math.max(1, headerHeight - insets.top)],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const [formData, setFormData] = useState({
    first_name: user?.firstName || "",
    last_name: user?.lastName || "",
    email: user?.email || "",
    mobile_number: user?.phone || "",
    gender: "",
    marital_status: "",
    date_of_birth: "",
    anniversary_date: "",
    pincode: "",
    profession: "",
  });

  const loadData = useCallback(async () => {
    if (!token || !customerId) {
      setLoading(false);
      return;
    }
    try {
      const [ptsData, progData, occData, addrData, profData, cached] = await Promise.all([
        fetchNectorPoints(customerId).catch(() => null),
        fetchServerProgress(customerId, token).catch(() => null),
        listOccasions(user?.id, token).catch(() => []),
        fetchCustomerAddresses(token).catch(() => null),
        fetchCustomerProfile(token).catch(() => null),
        readProfileCache(customerId),
      ]);
      
      setCoins(ptsData?.data?.points_balance ?? ptsData?.points_balance ?? 0);
      setOccasions(occData || []);
      
      const defAddress = addrData?.data?.customer?.defaultAddress || addrData?.addresses?.find(a => a.default) || addrData?.addresses?.[0] || {};
      const zip = defAddress.zip || "";
      const profileInfo = profData?.customer || profData?.data?.customer || {};
      const cachedForm = cached?.formData || {};

      const progress = progData ? normalizeProgress(progData) : { profileComplete: false, rewardGranted: false, formData: {} };
      if (cached?.profileComplete) progress.profileComplete = true;

      // Merge server metafields with local cache so neither website-filled details nor locally saved details are lost
      const combinedSaved = mergeProfileForms(progress.formData, cachedForm);
      const mergedWithBasics = withUserBasics(
        { ...combinedSaved, pincode: combinedSaved.pincode || zip },
        { ...user, ...profileInfo }
      );

      const completeNow = isProfileCompleteFromProgress({ ...progress, formData: mergedWithBasics }, { ...user, ...profileInfo });
      setProfileComplete(completeNow);

      setFormData(prev => {
        const prevNormalized = normalizeProfileFormData(prev);
        const nextForm = {
          ...prev,
          ...combinedSaved,
          gender: combinedSaved.gender || prevNormalized.gender || "",
          marital_status: combinedSaved.marital_status || prevNormalized.marital_status || "",
          date_of_birth: combinedSaved.date_of_birth || prevNormalized.date_of_birth || "",
          anniversary_date:
            (combinedSaved.marital_status || prevNormalized.marital_status) === "Unmarried"
              ? ""
              : combinedSaved.anniversary_date || prevNormalized.anniversary_date || "",
          pincode: combinedSaved.pincode || prevNormalized.pincode || zip || "",
          profession: combinedSaved.profession || prevNormalized.profession || "",
          first_name: combinedSaved.first_name || prev.first_name || profileInfo.firstName || user?.firstName || "",
          last_name: combinedSaved.last_name || prev.last_name || profileInfo.lastName || user?.lastName || "",
          email: combinedSaved.email || prev.email || profileInfo.email || user?.email || "",
          mobile_number: combinedSaved.mobile_number || prev.mobile_number || profileInfo.phone || user?.phone || "",
        };
        return nextForm;
      });

      if (completeNow) {
        markProfileCompleteCache(customerId, mergedWithBasics);
      } else if (Object.values(combinedSaved).some(Boolean)) {
        saveProfileDraftCache(customerId, mergedWithBasics);
      }
    } catch (e) {
      console.log("Rewards page load error", e);
    } finally {
      setLoading(false);
    }
  }, [token, customerId, user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleChange = (field, value) => {
    setFormData(prev => {
      const next = { ...prev, [field]: value };
      if (field === "marital_status" && value === "Unmarried") {
        next.anniversary_date = "";
      }
      if (customerId) {
        saveProfileDraftCache(customerId, next);
      }
      return next;
    });
  };

  const handleUseLocation = async () => {
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Please grant location permission to use this feature.');
        return;
      }

      let location = await Location.getCurrentPositionAsync({});
      let geocode = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      if (geocode && geocode.length > 0) {
        const postalCode = geocode[0].postalCode;
        if (postalCode) {
          handleChange("pincode", postalCode);
        } else {
          Alert.alert('Location Error', 'Could not determine pincode from your location.');
        }
      }
    } catch (error) {
      Alert.alert('Location Error', 'There was an error fetching your location.');
    }
  };

  // Same required fields as the website: name, birthday, gender, pincode, marital status (+ anniversary if married).
  const isFormValid = isProfileFormComplete(formData);

  const handleCompleteProfile = async () => {
    if (!isFormValid) {
      Alert.alert("Required Fields", "Please fill in all required fields.");
      return;
    }

    const normalizedSubmission = {
      ...formData,
      ...normalizeProfileFormData(formData),
      first_name: String(formData.first_name || "").trim(),
      last_name: String(formData.last_name || "").trim(),
      email: String(formData.email || "").trim(),
      mobile_number: String(formData.mobile_number || "").trim(),
    };

    pushPromoClick({
      creative_name: "Rewards Complete Profile Submit CTA",
      promo_id: "rewards_complete_profile_submit",
      promo_name: "Complete Profile Submit",
      location_id: "rewards",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    setCompleting(true);
    setFormData(normalizedSubmission);
    // user.id can be a number (numeric Shopify id) or a gid string.
    const simpleId = String(customerId ?? "").split("/").pop();
    if (!simpleId) {
      setCompleting(false);
      Alert.alert("Please log in again", "We couldn't find your account. Log in and try again.");
      return;
    }

    await markProfileCompleteCache(customerId, normalizedSubmission);

    await Promise.allSettled([
      savePersonalInfoCloud(normalizedSubmission, simpleId),
      syncWebEngageProfile(normalizedSubmission),
      completeProfileReward(normalizedSubmission, simpleId, token),
      normalizedSubmission.first_name && token
        ? updateCustomerProfile(token, {
            firstName: normalizedSubmission.first_name,
            lastName: normalizedSubmission.last_name || "",
            email: normalizedSubmission.email || undefined,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);

    if (normalizedSubmission.first_name) {
      dispatch(
        updateUser({
          firstName: normalizedSubmission.first_name,
          lastName: normalizedSubmission.last_name || "",
          ...(normalizedSubmission.email ? { email: normalizedSubmission.email } : {}),
        })
      );
    }

    trackProfileUpdated({
      step_1_date_of_birth: normalizedSubmission.date_of_birth || "",
      step_1_anniversary_date: normalizedSubmission.anniversary_date || "",
      step_1_gender: normalizedSubmission.gender || "",
      step_1_is_married: String(normalizedSubmission.marital_status || "").toLowerCase() === "married",
    });
    
    setProfileComplete(true);
    setCompleting(false);
    Alert.alert("Success", "Profile completed successfully!");
    loadData();
  };

  const handleAddOccasion = async (form) => {
    try {
      const created = await createOccasion(form, user?.id, token);
      setOccasions([created, ...occasions.filter(o => o.occasion_id !== created.occasion_id)]);
      setIsOccasionSheetOpen(false);
      Alert.alert("Success", "Occasion added!");
    } catch (e) {
      Alert.alert("Error", "Could not add occasion.");
    }
  };

  const handleDeleteOccasion = async () => {
    if (!occasionToDelete) return;
    try {
      await deleteOccasion(occasionToDelete.id || occasionToDelete.occasion_id, user?.id, token);
      setOccasions(prev => prev.filter(o => o.occasion_id !== occasionToDelete.occasion_id));
      setOccasionToDelete(null);
    } catch (e) {
      Alert.alert("Error", "Could not delete occasion.");
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar style="light" />
        {/* Mirrors the loaded layout: dark header with left-aligned coins block, curved
            sheet, "Personal details" accordion open (default) and "Occasion reminders" closed */}
        <View style={[styles.absoluteHeader, { position: 'relative' }]}>
          <SafeAreaView edges={["top"]}>
            <View style={styles.headerTop}>
              <View style={styles.headerIconBtn}><Shimmer width={24} height={24} radius={12} /></View>
              <Shimmer width={90} height={18} radius={4} />
              <View style={{ width: 40 }} />
            </View>

            <View style={styles.headerContent}>
              <View style={styles.avatarSection}>
                <Shimmer width={120} height={11} radius={4} style={{ marginBottom: 8 }} />
                <Shimmer width={160} height={26} radius={4} style={{ marginBottom: 8 }} />
                <Shimmer width="90%" height={14} radius={4} />
                <Shimmer width="60%" height={14} radius={4} style={{ marginTop: 6 }} />
              </View>
            </View>
          </SafeAreaView>
        </View>

        <View style={[styles.scrollContent, { minHeight: undefined, flex: 1 }]}>
          {[
            { titleW: 130, subW: 220, open: true },
            { titleW: 150, subW: 200, open: false },
          ].map((row, idx) => (
            <View key={idx} style={styles.accordionContainer}>
              <View style={styles.accordionHeader}>
                <View style={styles.accordionHeaderLeft}>
                  <Shimmer width={44} height={44} radius={22} style={{ marginRight: 15 }} />
                  <View style={styles.accordionTitleCol}>
                    <Shimmer width={row.titleW} height={16} radius={4} style={{ marginBottom: 6 }} />
                    <Shimmer width={row.subW} height={12} radius={4} />
                  </View>
                </View>
                <Shimmer width={32} height={32} radius={16} style={{ marginLeft: 10 }} />
              </View>
              {row.open && (
                <View style={styles.accordionContent}>
                  {[0, 1, 2].map((f) => (
                    <View key={f}>
                      <Shimmer width={90} height={11} radius={4} style={{ marginBottom: 8, marginTop: f ? 18 : 0 }} />
                      <Shimmer width="100%" height={Platform.OS === 'ios' ? 64 : 46} radius={10} />
                    </View>
                  ))}
                  <Shimmer width={80} height={11} radius={4} style={{ marginBottom: 8, marginTop: 18 }} />
                  <View style={styles.pillRow}>
                    {[0, 1, 2].map((p) => (
                      <Shimmer key={p} width={84} height={Platform.OS === 'ios' ? 46 : 38} radius={8} />
                    ))}
                  </View>
                </View>
              )}
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {isFocused && <StatusBar style={isDarkStatusBar ? "dark" : "light"} />}

      <Animated.View
        style={[
          styles.stickyStatusBar,
          {
            height: insets.top > 0 ? insets.top : 40,
            opacity: stickyStatusBarOpacity,
          },
        ]}
      />

      {/* Fixed Header Top for Back Button (Tappable on Android) */}
      <Animated.View style={[styles.headerTopFixed, { opacity: headerOpacity, transform: [{ translateY: headerTranslateY }] }]}>
        <SafeAreaView edges={["top"]}>
          <View style={styles.headerTop}>
            <TouchableOpacity onPress={() => router.back()} style={styles.headerIconBtn}>
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Rewards</Text>
            <View style={{ width: 40 }} />
          </View>
        </SafeAreaView>
      </Animated.View>

      <View style={styles.absoluteHeader} onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}>
        <SafeAreaView edges={["top"]}>
          {/* Invisible spacer to maintain layout height exactly as before */}
          <View style={[styles.headerTop, { opacity: 0 }]}>
            <View style={styles.headerIconBtn} />
            <Text style={styles.headerTitle}>Rewards</Text>
            <View style={{ width: 40 }} />
          </View>

          <Animated.View style={[styles.headerContent, { opacity: headerOpacity, transform: [{ translateY: headerTranslateY }] }]}>
            
            <View style={styles.avatarSection}>
              <Text style={styles.headerOverline}>Your Lucira Coins</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Image
                  source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/lucira-coin.png?v=1786602463" }}
                  style={{ width: 26, height: 26 }}
                  contentFit="contain"
                />
                <Text style={styles.profileNameWhite}>{coins.toLocaleString("en-IN")} Coins</Text>
              </View>
              <Text style={styles.profileDesignation}>
                {profileComplete
                  ? "Welcome to your rewards! Enjoy exclusive offers and member benefits."
                  : `Free ${PROFILE_REWARD_COINS} Lucirá coins on completing your profile`}
              </Text>
            </View>
          </Animated.View>
        </SafeAreaView>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
      <Animated.ScrollView 
        ref={scrollViewRef}
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: Math.max(40, keyboardHeight + 60) }}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
        scrollEventThrottle={16}
      >
        <View style={{ height: headerHeight }} />
        <View style={styles.scrollContent}>
        {/* Personal Details Accordion */}
        <AccordionItem 
          title="Personal details"
          subtext="Keep your details current to personalise your rewards."
          icon="person-outline"
          iconBg="#F5EFEA"
          iconColor="#594340"
          isExpanded={expandedSection === "personal"} 
          onToggle={() => setExpandedSection(expandedSection === "personal" ? "" : "personal")}
        >
          <View style={styles.formGroup}>
            <Text style={styles.inputLabel}>FIRST NAME</Text>
            <TextInput
              ref={firstNameRef}
              style={styles.input}
              value={formData.first_name}
              onChangeText={t => handleChange("first_name", t)}
              onFocus={() => handleFieldFocus(firstNameRef)}
              onBlur={() => { if (focusedInputRef.current === firstNameRef.current) focusedInputRef.current = null; }}
            />
            
            <Text style={styles.inputLabel}>LAST NAME</Text>
            <TextInput
              ref={lastNameRef}
              style={styles.input}
              value={formData.last_name}
              onChangeText={t => handleChange("last_name", t)}
              onFocus={() => handleFieldFocus(lastNameRef)}
              onBlur={() => { if (focusedInputRef.current === lastNameRef.current) focusedInputRef.current = null; }}
            />
            
            <Text style={styles.inputLabel}>MOBILE NUMBER</Text>
            <View style={styles.mobileInputRow}>
              <Text style={styles.mobilePrefix}>IN +91</Text>
              <View style={styles.mobileDivider} />
              <TextInput
                ref={mobileRef}
                style={[styles.input, styles.mobileInput]}
                value={formData.mobile_number}
                onChangeText={t => handleChange("mobile_number", t)}
                keyboardType="phone-pad"
                onFocus={() => handleFieldFocus(mobileRef)}
                onBlur={() => { if (focusedInputRef.current === mobileRef.current) focusedInputRef.current = null; }}
              />
            </View>
            
            <Text style={styles.inputLabel}>GENDER *</Text>
            <View style={styles.pillRow}>
              {["Male", "Female", "Other"].map(g => (
                <TouchableOpacity key={g} style={[styles.pill, formData.gender === g && styles.pillActive]} onPress={() => handleChange("gender", g)}>
                  <Text style={[styles.pillText, formData.gender === g && styles.pillTextActive]}>{g}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.inputLabel}>MARITAL STATUS *</Text>
            <View style={styles.pillRow}>
              {["Married", "Unmarried"].map(s => (
                <TouchableOpacity key={s} style={[styles.pill, formData.marital_status === s && styles.pillActive]} onPress={() => handleChange("marital_status", s)}>
                  <Text style={[styles.pillText, formData.marital_status === s && styles.pillTextActive]}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.inputLabel}>BIRTHDAY *</Text>
            <DateField
              value={formData.date_of_birth}
              onChange={(v) => handleChange("date_of_birth", v)}
              format="YYYY-MM-DD"
              placeholder="Select your birthday"
              accessibilityLabel="Birthday"
              style={styles.dateField}
            />
            <Text style={styles.inputHelper}>Look out for a treat around your birthday</Text>

            {formData.marital_status === "Married" && (
              <>
                <Text style={styles.inputLabel}>ANNIVERSARY *</Text>
                <DateField
                  value={formData.anniversary_date}
                  onChange={(v) => handleChange("anniversary_date", v)}
                  format="YYYY-MM-DD"
                  placeholder="Select your anniversary"
                  accessibilityLabel="Anniversary"
                  style={styles.dateField}
                />
                <Text style={styles.inputHelper}>Look out for a treat around your anniversary</Text>
              </>
            )}

            <Text style={styles.inputLabel}>PINCODE *</Text>
            <View style={styles.inputWithIcon}>
              <Ionicons name="location-outline" size={20} color="#888" style={styles.inputLeftIcon} />
              <TextInput
                ref={pincodeRef}
                style={[styles.input, { flex: 1, marginBottom: 0, paddingLeft: 40 }]}
                placeholder="Enter pincode"
                value={formData.pincode}
                onChangeText={t => handleChange("pincode", t)}
                keyboardType="number-pad"
                maxLength={6}
                onFocus={() => handleFieldFocus(pincodeRef)}
                onBlur={() => { if (focusedInputRef.current === pincodeRef.current) focusedInputRef.current = null; }}
              />
              <TouchableOpacity style={styles.inputRightAction} onPress={handleUseLocation}>
                <Text style={styles.inputRightActionText}>USE LOCATION</Text>
              </TouchableOpacity>
            </View>
            
            <Text style={styles.inputLabel}>PROFESSION</Text>
            <TouchableOpacity style={styles.inputWithIcon} activeOpacity={0.7} onPress={() => setIsProfessionSheetOpen(true)}>
              <TextInput style={[styles.input, { flex: 1, marginBottom: 0, color: CART_INK.primary }]} placeholder="Select profession" placeholderTextColor="#A99D98" value={formData.profession} editable={false} pointerEvents="none" />
              <Ionicons name="chevron-down-outline" size={20} color="#8C7B75" style={styles.inputRightIcon} />
            </TouchableOpacity>
            <Text style={styles.inputHelper}>Optional — helps us recommend the right pieces</Text>

            <Text style={styles.inputLabel}>EMAIL ADDRESS</Text>
            <View style={styles.inputWithIcon}>
              <TextInput
                ref={emailRef}
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                value={formData.email}
                onChangeText={t => handleChange("email", t)}
                autoCapitalize="none"
                keyboardType="email-address"
                onFocus={() => handleFieldFocus(emailRef)}
                onBlur={() => { if (focusedInputRef.current === emailRef.current) focusedInputRef.current = null; }}
              />
              {!!formData.email && formData.email.includes("@") && (
                <Ionicons name="checkmark-circle" size={22} color="#10b981" style={styles.inputRightIcon} />
              )}
            </View>

            {!isFormValid && (
              <View style={styles.warningBanner}>
                <Ionicons name="alert-circle-outline" size={20} color="#d97706" />
                <Text style={styles.warningText}>Please fill out all required fields (*) to claim your coins.</Text>
              </View>
            )}

            <TouchableOpacity 
              style={[styles.saveBtn, !isFormValid && styles.saveBtnDisabled]} 
              onPress={handleCompleteProfile} 
              disabled={completing || !isFormValid}
            >
              {completing ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>SAVE DETAILS</Text>}
            </TouchableOpacity>
          </View>
        </AccordionItem>

        {/* Occasions Accordion */}
        <AccordionItem 
          title="Occasion reminders"
          subtext="Add the dates that matter for tailored offers."
          icon="calendar-outline"
          iconBg="#FBF5E6"
          iconColor="#B8821E"
          isExpanded={expandedSection === "occasions"} 
          onToggle={() => setExpandedSection(expandedSection === "occasions" ? "" : "occasions")}
        >
          <LinearGradient colors={["#d95b59", "#e28666"]} style={styles.promoCard}>
            <Text style={styles.promoCardTitle}>Personalised offers for your occasions!</Text>
            <Text style={styles.promoCardText}>
              We'll send a tailored offer 21 days before each occasion you add — never during the celebration itself.
            </Text>
          </LinearGradient>

          <Text style={styles.sectionHeading}>Occasions on file</Text>
          <Text style={styles.sectionSubHeading}>Manage your important dates to receive personalised offers.</Text>

          <TouchableOpacity style={styles.addOccBtn} onPress={() => setIsOccasionSheetOpen(true)}>
            <Ionicons name="add" size={18} color="#fff" />
            <Text style={styles.addOccText}>ADD OCCASION</Text>
          </TouchableOpacity>

          {occasions.length === 0 ? (
            <View style={styles.emptyOccasions}>
              <Text style={styles.emptyOccasionsTitle}>Save the moments that matter</Text>
              <Text style={styles.emptyText}>Add important occasions to help Lucirá make future gifting and reminders more relevant.</Text>
            </View>
          ) : (
            occasions.map(occ => (
              <View key={occ.occasion_id || occ.idempotency_key} style={styles.occasionRowWrap}>
                <View style={styles.occasionHeartWrap}>
                  <Ionicons name="heart-outline" size={20} color="#BE185D" />
                </View>
                <View style={styles.occasionCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.occTitle}>{occ.occasion_title}</Text>
                    <Text style={styles.occSub}>
                      {(occ.relationship_name || "").charAt(0).toUpperCase() + (occ.relationship_name || "").slice(1)} · {(occ.occasion_name || "").charAt(0).toUpperCase() + (occ.occasion_name || "").slice(1)}
                    </Text>
                    <View style={styles.occDateRow}>
                      <Ionicons name="calendar-outline" size={14} color="#8C6C63" />
                      <Text style={styles.occDate}> {formatDate(occ.event_date)}</Text>
                    </View>
                  </View>
                  <TouchableOpacity onPress={() => setOccasionToDelete(occ)} style={styles.delBtn}>
                    <Ionicons name="trash-outline" size={16} color="#999" />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </AccordionItem>

        </View>
      </Animated.ScrollView>
      </KeyboardAvoidingView>

      <OccasionSheet 
        visible={isOccasionSheetOpen} 
        onClose={() => setIsOccasionSheetOpen(false)} 
        onSave={handleAddOccasion}
      />
      <DeleteOccasionModal 
        visible={!!occasionToDelete} 
        occasion={occasionToDelete} 
        onConfirm={handleDeleteOccasion} 
        onCancel={() => setOccasionToDelete(null)}
      />

      <SlideUpModal visible={isProfessionSheetOpen} onClose={() => setIsProfessionSheetOpen(false)}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetHeaderTitle}>Select Profession</Text>
          <TouchableOpacity onPress={() => setIsProfessionSheetOpen(false)}>
            <Ionicons name="close" size={24} color="#333" />
          </TouchableOpacity>
        </View>
        <ScrollView style={{ maxHeight: 300 }}>
          {["Homemaker", "Student", "Salaried", "Business", "Other"].map(prof => (
            <TouchableOpacity 
              key={prof} 
              style={[styles.profOption, formData.profession === prof && styles.profOptionActive]}
              onPress={() => {
                handleChange("profession", prof);
                setIsProfessionSheetOpen(false);
              }}
            >
              <Text style={[styles.profOptionText, formData.profession === prof && styles.profOptionTextActive]}>{prof}</Text>
              {formData.profession === prof && <Ionicons name="checkmark" size={20} color="#fff" />}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </SlideUpModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F8F8" },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#F8F8F8" },

  absoluteHeader: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: HEADER_BG,
    paddingBottom: 40, // room for the page to curve up over the header
    zIndex: 0,
  },
  scrollContent: {
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -24, // curve up over the dark header, like Home / My Account
    minHeight: Dimensions.get("window").height,
    paddingTop: 16,
    paddingBottom: 40,
  },
  stickyStatusBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    zIndex: 20,
    elevation: 20,
  },
  headerTopFixed: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
    elevation: 30,
  },
  scrollView: {
    flex: 1,
    zIndex: 1,
  },
  headerContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: { ...CART_TYPE.pageTitle, color: "#FFFFFF" },
  avatarSection: {
    alignItems: "flex-start",
  },
  headerOverline: { ...CART_TYPE.badge, color: HEADER_GOLD, marginBottom: 4 },
  profileNameWhite: { ...CART_TYPE.pageTitle, fontSize: Platform.OS === 'ios' ? 26 : 24, lineHeight: Platform.OS === 'ios' ? 32 : 30, color: "#FFFFFF", marginBottom: 4 },
  profileDesignation: { ...CART_TYPE.body, fontSize: Platform.OS === 'ios' ? 15 : 13, lineHeight: Platform.OS === 'ios' ? 20 : 18, color: "rgba(255,255,255,0.82)" },

  /* Accordion styling */
  accordionContainer: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 16,
    marginBottom: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#EFEAE7",
    overflow: "hidden",
  },
  accordionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 18,
  },
  accordionHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  accordionIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  accordionTitleCol: {
    flex: 1,
  },
  accordionTitle: {
    fontSize: Platform.OS === 'ios' ? 17 : 15,
    fontFamily: "Figtree", fontWeight: "600",
    color: CART_INK.primary,
    marginBottom: 3,
  },
  accordionSubtext: {
    fontSize: Platform.OS === 'ios' ? 13 : 12,
    fontFamily: "Figtree", fontWeight: "400",
    color: CART_INK.secondary,
    lineHeight: 17,
  },
  chevronWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#EFEAE7",
    backgroundColor: "#FAF7F5",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 10,
  },
  accordionContent: {
    paddingHorizontal: 18,
    paddingBottom: 22,
    borderTopWidth: 1,
    borderTopColor: "#EFEAE7",
    paddingTop: 18,
  },

  /* Form Elements */
  formGroup: {},
  inputLabel: {
    fontSize: Platform.OS === 'ios' ? 12 : 11,
    fontFamily: "Figtree", fontWeight: "600",
    color: CART_INK.secondary,
    letterSpacing: 0.8,
    marginBottom: 7,
    marginTop: 16,
  },
  input: {
    borderWidth: 0,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 16 : 13,
    fontSize: Platform.OS === 'ios' ? 16 : 14,
    fontFamily: "Figtree", fontWeight: "500",
    color: CART_INK.primary,
    backgroundColor: "#FAFAFA",
    marginBottom: 4,
  },
  inputHelper: {
    fontSize: 12,
    fontFamily: "Figtree", fontWeight: "400",
    color: CART_INK.tertiary,
    marginTop: 4,
    marginBottom: 4,
  },
  // Same box as `input`, for the tap-to-pick birthday / anniversary fields.
  dateField: {
    borderWidth: 0,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 16 : 13,
    backgroundColor: "#FAFAFA",
    marginBottom: 4,
  },
  inputWithIcon: {
    flexDirection: "row",
    alignItems: "center",
    position: "relative",
  },
  inputLeftIcon: {
    position: "absolute",
    left: 12,
    zIndex: 1,
  },
  inputRightIcon: {
    position: "absolute",
    right: 12,
    zIndex: 1,
  },
  inputRightAction: {
    position: "absolute",
    right: 12,
    zIndex: 1,
  },
  inputRightActionText: {
    fontSize: Platform.OS === 'ios' ? 13 : 11,
    fontFamily: "Figtree", fontWeight: Platform.OS === 'ios' ? "600" : "700",
    color: "#5A413F",
    letterSpacing: 0.5,
  },
  mobileInputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 0,
    borderRadius: 12,
    backgroundColor: "#FAFAFA",
  },
  mobilePrefix: {
    paddingLeft: 14,
    paddingRight: 10,
    fontSize: Platform.OS === 'ios' ? 15 : 14,
    fontFamily: "Figtree", fontWeight: "500",
    color: CART_INK.secondary,
  },
  mobileDivider: {
    width: 1,
    height: 20,
    backgroundColor: "#E5DDD9",
  },
  mobileInput: {
    borderWidth: 0,
    flex: 1,
    marginBottom: 0,
    paddingVertical: Platform.OS === 'ios' ? 16 : 13,
    backgroundColor: "transparent",
  },
  pillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  pill: {
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#EFEAE7",
    backgroundColor: "#FAFAFA",
  },
  pillActive: {
    backgroundColor: "#594340",
    borderColor: "#594340",
  },
  pillText: {
    fontSize: 14,
    fontFamily: "Figtree", fontWeight: "500",
    color: CART_INK.secondary,
  },
  pillTextActive: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  
  /* Warning & Save Button */
  warningBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FBF5EA",
    borderWidth: 1,
    borderColor: "#EFE0C2",
    borderRadius: 12,
    padding: 12,
    marginTop: 22,
  },
  warningText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: "Figtree", fontWeight: "500",
    color: "#8A5A12",
    marginLeft: 10,
  },
  saveBtn: {
    backgroundColor: "#594340",
    minHeight: 50,
    paddingVertical: 14,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20,
  },
  saveBtnDisabled: {
    opacity: 0.45,
  },
  saveBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "Figtree", fontWeight: "600",
    letterSpacing: 0.8,
  },

  /* Occasions */
  promoCard: {
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
  },
  promoCardTitle: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Figtree", fontWeight: "700",
    marginBottom: 10,
  },
  promoCardText: {
    color: "#fff",
    fontSize: 13,
    fontFamily: "Figtree", fontWeight: "400",
    lineHeight: 20,
  },
  sectionHeading: {
    fontSize: 15,
    fontFamily: "Figtree", fontWeight: "700",
    color: "#333",
    marginBottom: 4,
  },
  sectionSubHeading: {
    fontSize: 13,
    fontFamily: "Figtree", fontWeight: "400",
    color: "#6b7280",
    marginBottom: 20,
    lineHeight: 18,
  },
  addOccBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#594340",
    minHeight: 48,
    paddingVertical: 13,
    borderRadius: 12,
    marginBottom: 20,
  },
  addOccText: {
    marginLeft: 8,
    color: "#FFFFFF",
    fontFamily: "Figtree", fontWeight: "600",
    fontSize: 13,
    letterSpacing: 0.8,
  },
  emptyOccasions: {
    borderWidth: 1,
    borderColor: "#E5DDD9",
    borderStyle: "dashed",
    borderRadius: 14,
    backgroundColor: "#FAFAFA",
    padding: 20,
    alignItems: "center",
  },
  emptyOccasionsTitle: {
    color: CART_INK.primary,
    fontFamily: "Figtree", fontWeight: "600",
    fontSize: 14,
    marginBottom: 6,
  },
  emptyText: {
    color: CART_INK.secondary,
    fontFamily: "Figtree", fontWeight: "400",
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
  },
  occasionRowWrap: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  occasionHeartWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#FDF0F6",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
    borderWidth: 1,
    borderColor: "#F7D1E2",
  },
  occasionCard: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    padding: 14,
    backgroundColor: "#FAFAFA",
    borderWidth: 1,
    borderColor: "#EFEAE7",
    borderRadius: 14,
  },
  occTitle: {
    fontSize: 15,
    fontFamily: "Figtree", fontWeight: "600",
    color: CART_INK.primary,
    marginBottom: 3,
  },
  occSub: {
    fontSize: 13,
    fontFamily: "Figtree", fontWeight: "400",
    color: CART_INK.secondary,
    marginBottom: 6,
  },
  occDateRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  occDate: {
    fontSize: 11.5,
    fontFamily: "Figtree", fontWeight: "600",
    color: "#8C6C63",
    letterSpacing: 0.4,
  },
  delBtn: {
    padding: 8,
    borderWidth: 1,
    borderColor: "#EFEAE7",
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
  },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#EFEAE7",
  },
  sheetHeaderTitle: {
    fontSize: 18,
    fontFamily: "Figtree", fontWeight: "600",
    color: CART_INK.primary,
  },
  profOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: Platform.OS === 'ios' ? 16 : 14,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginBottom: 6,
    backgroundColor: "#FAFAFA",
  },
  profOptionActive: {
    backgroundColor: "#594340",
  },
  profOptionText: {
    fontSize: 15,
    fontFamily: "Figtree", fontWeight: "500",
    color: CART_INK.primary,
  },
  profOptionTextActive: {
    color: "#FFFFFF",
    fontWeight: "600",
  }
});
