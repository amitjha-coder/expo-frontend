import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert, Modal, Animated, Easing,
  LayoutAnimation, UIManager, Platform, BackHandler
} from "react-native";

// setLayoutAnimationEnabledExperimental is a no-op in the new architecture
import { useFocusEffect, useIsFocused, useRouter, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFocusStatusBar } from "@/hooks/useFocusStatusBar";
import { Image } from "expo-image";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector, useDispatch } from "react-redux";
import { Ionicons } from "@expo/vector-icons";
import PremiumSlider from "@/components/PremiumSlider";
import { COLORS, SIZES } from "@/constants/colors";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { createOrnaverseCustomer, fetchOrnaverseCustomer } from "@/lib/api";
import Toast from 'react-native-toast-message';
import * as WebBrowser from 'expo-web-browser';
import { BottomSheetModal, BottomSheetScrollView, BottomSheetBackdrop, BottomSheetView } from "@gorhom/bottom-sheet";
import AppHeader from "@/components/AppHeader";
import { LoginBottomSheet } from "@/components/LoginBottomSheet";
import { pushPageView, pushPromoClick } from "@/lib/analytics";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_BACKGROUND_STYLE,
  DRAWER_WRAPPER_STYLE,
  DRAWER_HEADER_STYLE,
  DRAWER_TITLE_STYLE,
  DRAWER_CLOSE_STYLE,
} from "@/constants/drawerStyles";

const PRESETS = [3000, 5000, 10000, 19000];

const HOW_IT_WORKS = [
  { icon: null, title: "Start Monthly Payments", desc: "Pay in 9 easy installments, simple and flexible." },
  { icon: "gift-outline", title: "Unlock Your Reward", desc: "Complete your payments and get the 10th installment on us." },
  { icon: "bag-handle-outline", title: "Redeem & Shop", desc: "Your reward is auto-applied. Shop online or in-store." },
];

const FEATURES = [
  { icon: "cash-outline", title: "Flexible Payments", desc: "Start with just ₹2,000/month and grow your savings effortlessly." },
  { icon: "calendar-outline", title: "Smart Planning", desc: "Perfect for weddings, gifts and the special milestones in your life." },
  { icon: "wallet-outline", title: "Extra Savings", desc: "Lucira pays your 10th installment completely free. A 100% bonus." },
  { icon: "shield-checkmark-outline", title: "Safe & Secure", desc: "Fully transparent scheme with no hidden charges or processing fees." },
];

const FAQ_ITEMS = [
  {
    question: "What is Vault of Dreams?",
    answer: "Vault of Dreams is Lucira Jewelry's savings scheme where you pay 9 monthly installments and Lucira adds the 10th installment, helping you plan your jewelry purchase with ease.",
  },
  {
    question: "How does the 10th installment benefit work?",
    answer: "After completing all 9 installments on time, Lucira contributes one additional installment amount, which is added to your redeemable balance.",
  },
  {
    question: "Who can enroll in Vault of Dreams?",
    answer: "Anyone aged 18 or above residing in India can enroll. All payments must be made in Indian Rupees (INR).",
  },
  {
    question: "What is the installment amount range?",
    answer: "You can choose a fixed monthly installment between ₹2,000 and ₹19,000 at the time of enrollment.",
  },
  {
    question: "Can I change my installment amount later?",
    answer: "No. The installment amount selected during enrollment remains fixed for the entire scheme duration.",
  },
  {
    question: "What payment methods are accepted?",
    answer: "Installments can be paid via Credit Card, Debit Card, UPI, Cash, or Post-Dated Cheques, subject to availability.",
  },
  {
    question: "Is there a grace period for late payments?",
    answer: "Yes. A grace period of up to 7 days is allowed for delayed installment payments.",
  },
  {
    question: "What happens if I miss or delay an installment?",
    answer: "Payments delayed beyond the grace period may reduce your scheme benefits, including Lucira's 10th installment. Delays of 30 days or more will result in automatic cancellation of the scheme.",
  },
  {
    question: "Can I close the scheme before completion?",
    answer: "Yes. You may opt for pre-closure after completing at least 6 months, but with reduced or no benefits, as applicable.",
  },
  {
    question: "When does the scheme mature?",
    answer: "The scheme matures after successful completion of all 9 installments as per the scheme terms.",
  },
  {
    question: "How long do I have to redeem my Vault of Dreams amount?",
    answer: "You must redeem your amount within 90 days from the date of scheme maturity.",
  },
  {
    question: "Where can I redeem the scheme amount?",
    answer: "The amount can be redeemed only against purchases of Lucira Jewelry products, online or at select offline stores.",
  },
  {
    question: "Are making charges and taxes applicable?",
    answer: "Yes. Making charges, taxes, and other applicable costs will be charged as per prevailing rates at the time of purchase.",
  },
  {
    question: "Can I add a nominee to my account?",
    answer: "Yes. You can add or update a nominee at the time of enrollment or later through your account.",
  },
  {
    question: "What happens in case of the customer's demise?",
    answer: "The nominee can redeem the scheme amount, subject to verification and Lucira Jewelry's policies.",
  },
  {
    question: "What happens if my scheme is cancelled?",
    answer: "If the scheme is cancelled, the amount paid till date (excluding benefits) will be refunded or credited to your Lucira Wallet as per policy.",
  },
  {
    question: "What is the Lucira Wallet?",
    answer: "Lucira Wallet credits can be used only for purchases on Lucira Jewelry platforms and cannot be transferred or redeemed for cash.",
  },
  {
    question: "What should I do if my payment fails?",
    answer: "You can retry the payment without penalty. Lucira Jewelry is not responsible for failures caused by banks or payment gateways.",
  },
  {
    question: "Can I track my payments and balance?",
    answer: "Yes. All transactions are recorded in a digital passbook and synced across Lucira Jewelry systems.",
  },
  {
    question: "Can Vault of Dreams be combined with other offers?",
    answer: "No. Vault of Dreams benefits are non-transferable and cannot be combined with other offers unless stated otherwise.",
  },
  {
    question: "Can Lucira Jewelry change or discontinue the scheme?",
    answer: "Lucira Jewelry may modify, suspend, or discontinue the scheme at any time, as permitted by law. Existing enrollments will follow the terms applicable at enrollment.",
  },
];

const GiftMilestone = ({ label, value, currentAmount, min, max, labelPosition, onPress }) => {
  const isActive = currentAmount >= value;
  const leftPercent = ((value - min) / (max - min)) * 100;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isActive) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(scaleAnim, { toValue: 1.15, duration: 800, useNativeDriver: true }),
          Animated.timing(scaleAnim, { toValue: 1, duration: 800, useNativeDriver: true })
        ])
      ).start();
    } else {
      scaleAnim.stopAnimation();
      scaleAnim.setValue(1);
    }
  }, [isActive]);

  return (
    <View
      pointerEvents="box-none"
      style={[
        { position: "absolute", left: `${leftPercent}%`, alignItems: "center", zIndex: 15, width: 100 },
        { top: "50%", marginTop: -13, marginLeft: -50 }
      ]}
    >
      {labelPosition === "top" && (
        <TouchableOpacity
          onPress={onPress}
          activeOpacity={0.8}
          style={styles.milestoneLabelContainerTop}
        >
          <View style={[styles.milestoneLabel, isActive ? styles.milestoneLabelActive : null]}>
            <Text style={[styles.milestoneLabelText, isActive ? styles.milestoneLabelTextActive : null]} numberOfLines={1}>{label}</Text>
          </View>
          <View style={[styles.milestoneLineTop, isActive ? styles.milestoneLineActive : null]} />
        </TouchableOpacity>
      )}

      <View pointerEvents="none">
        <Animated.View style={[
          styles.milestoneIconBox,
          isActive ? styles.milestoneIconBoxActive : null,
          { transform: [{ scale: scaleAnim }] }
        ]}>
          <Ionicons name="gift" size={13} color={isActive ? "#FFFFFF" : "#B5A6A1"} />
        </Animated.View>
      </View>

      {labelPosition === "bottom" && (
        <TouchableOpacity
          onPress={onPress}
          activeOpacity={0.8}
          style={styles.milestoneLabelContainerBottom}
        >
          <View style={[styles.milestoneLineBottom, isActive ? styles.milestoneLineActive : null]} />
          <View style={[styles.milestoneLabel, isActive ? styles.milestoneLabelActive : null]}>
            <Text style={[styles.milestoneLabelText, isActive ? styles.milestoneLabelTextActive : null]} numberOfLines={1}>{label}</Text>
          </View>
        </TouchableOpacity>
      )}
    </View>
  );
};

const FadeInCard = ({ children, delay = 0, style }) => {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Gentle entrance: short rise + fade, so cards settle rather than jump in.
    Animated.timing(anim, {
      toValue: 1,
      duration: 450,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [anim, delay]);

  return (
    <Animated.View style={[
      style,
      {
        opacity: anim,
        transform: [{
          translateY: anim.interpolate({
            inputRange: [0, 1],
            outputRange: [16, 0]
          })
        }]
      }
    ]}>
      {children}
    </Animated.View>
  );
};

export default function SchemesLandingScreen() {
  const isFocused = useIsFocused();
  useFocusStatusBar("dark");
  const insets = useSafeAreaInsets();
  const bottomBarPadding = Math.max(16, insets.bottom + 8);
  const router = useRouter();
  const params = useLocalSearchParams();
  const user = useSelector((s) => s.auth?.user);
  const token = useSelector((s) => s.auth?.accessToken || s.auth?.token);

  const userRef = useRef(user);
  const tokenRef = useRef(token);

  useEffect(() => {
    userRef.current = user;
    tokenRef.current = token;
  }, [user, token]);

  const [amount, setAmount] = useState(10000);
  const [isSliderDragging, setIsSliderDragging] = useState(false);
  const isSliderDraggingRef = useRef(false);
  const lastProcessedTs = useRef(null);

  // 📊 Analytics: Page View
  useEffect(() => {
    pushPageView({
      page_name: "Vault of Dreams Scheme",
      location_id: "schemes_tab",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  const [isAgreed, setIsAgreed] = useState(true);
  const [loading, setLoading] = useState(false);
  const [openFaq, setOpenFaq] = useState(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const scrollY = useRef(new Animated.Value(0)).current;
  const scrollViewRef = useRef(null);
  const [headerHeight, setHeaderHeight] = useState(250);
  const amountScale = useRef(new Animated.Value(1)).current;

  const handleSheetChanges = useCallback((index) => {
    setIsSheetOpen(index >= 0);
  }, []);

  const handleBackNavigation = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
    return true;
  };

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        if (isSheetOpen) {
          benefitsSheetRef.current?.dismiss();
          return true; // prevent default behavior
        }
        if (router.canGoBack()) {
          router.back();
          return true;
        }
        router.replace("/(tabs)");
        return true;
      };
      const backHandler = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => backHandler.remove();
    }, [isSheetOpen])
  );

  const handleSliderDragChange = useCallback((dragging) => {
    isSliderDraggingRef.current = dragging;
    setIsSliderDragging(dragging);
  }, []);

  // Animate amount change only on discrete taps (presets / milestones), never while dragging
  useEffect(() => {
    if (isSliderDraggingRef.current) return;
    amountScale.stopAnimation();
    Animated.sequence([
      Animated.timing(amountScale, { toValue: 1.06, duration: 110, useNativeDriver: true }),
      Animated.spring(amountScale, { toValue: 1, friction: 6, useNativeDriver: true })
    ]).start();
  }, [amount, amountScale]);

  const toggleFaq = (index) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenFaq(openFaq === index ? null : index);
  };

  useFocusEffect(
    useCallback(() => {
      // Scroll to top when this screen comes into focus
      if (scrollViewRef.current) {
        if (typeof scrollViewRef.current.scrollTo === 'function') {
          scrollViewRef.current.scrollTo({ y: 0, animated: false });
        } else if (scrollViewRef.current.getNode && typeof scrollViewRef.current.getNode().scrollTo === 'function') {
          scrollViewRef.current.getNode().scrollTo({ y: 0, animated: false });
        }
      }

      if (params.ts && params.ts !== lastProcessedTs.current) {
        const amt = parseInt(params.amount, 10);
        if (!isNaN(amt)) {
          setAmount(amt);
        }
        lastProcessedTs.current = params.ts;
      } else {
        setAmount(10000);
        lastProcessedTs.current = null;
      }
    }, [params.ts, params.amount])
  );

  const headerTranslateY = scrollY.interpolate({
    inputRange: [0, 300],
    outputRange: [0, -100],
    extrapolate: "clamp",
  });

  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 280],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  const appHeaderOpacity = scrollY.interpolate({
    inputRange: [250, 300],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const benefitsSheetRef = useRef(null);
  const loginSheetRef = useRef(null);

  const renderBackdrop = React.useCallback(
    (props) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="close"
        style={[props.style, DRAWER_BACKDROP_STYLE]}
      />
    ),
    []
  );

  const redemptionData = [
    { month: 7, discount: 25 },
    { month: 8, discount: 25 },
    { month: 9, discount: 25 },
    { month: 10, discount: 100 },
  ];

  const calculateGift = (amt) => {
    if (amt >= 3000 && amt <= 4500) return 5000;
    if (amt >= 5000 && amt <= 19000) return 10000;
    return 0;
  };

  const giftValue = calculateGift(amount);
  const totalInstallment = amount * 9;
  const bonus = amount;
  const totalReturns = totalInstallment + bonus + giftValue;

  const formatINR = (val) => new Intl.NumberFormat("en-IN").format(val);

  const get10DigitMobile = (raw) => {
    if (!raw) return "";
    let cleaned = raw.replace(/\D/g, "");
    return cleaned.length > 10 ? cleaned.slice(-10) : cleaned;
  };

  const handleContinue = async () => {
    const currentUser = userRef.current;
    const currentToken = tokenRef.current;

    if (!currentUser) {
      loginSheetRef.current?.open();
      return;
    }

    if (!isAgreed) return;

    pushPromoClick({
      creative_name: "scheme enroll continue cta",
      promo_id: "scheme_vault_of_dreams",
      promo_name: "Enroll in Vault of Dreams",
      location_id: "schemes_tab",
      price: Number(amount),
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });

    try {
      setLoading(true);
      const mobile10 = get10DigitMobile(currentUser.mobile || currentUser.phone);

      if (mobile10) {
        let ornaProfile = null;
        try {
          const ornaData = await fetchOrnaverseCustomer(mobile10, currentToken);
          ornaProfile = ornaData?.Entities?.[0];
        } catch (err) {
          console.log("[Scheme Flow] Customer not found, attempting to create one:", err.message);
        }

        if (!ornaProfile?.party_id) {
          await createOrnaverseCustomer({
            first_name: currentUser.firstName || currentUser.first_name || "User",
            last_name: currentUser.lastName || currentUser.last_name || "Customer",
            phone: mobile10,
            email: currentUser.email || `${mobile10}@lucira.internal`,
          }, currentToken);
        }
      }

      router.push({ pathname: "/scheme/enroll", params: { amount } });
    } catch (err) {
      console.error("[Scheme Flow] Ornaverse Error:", err);
      router.push({ pathname: "/scheme/enroll", params: { amount } });
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      {isFocused && <StatusBar style="dark" backgroundColor="#FFFFFF" />}
      <View style={{ flex: 1 }}>
        {/* App Header (Fades in) */}
        <Animated.View style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 110, opacity: appHeaderOpacity }}>
          <AppHeader
            title="Vault of Dreams"
            isListing={true}
            centerTitle={true}
            titleStyle={styles.appHeaderTitle}
            onBackPress={handleBackNavigation}
          />
        </Animated.View>

        {/* Back Button (Fades out) */}
        <Animated.View style={[styles.floatingBackWrap, { opacity: headerOpacity }]}>
          <TouchableOpacity
            style={styles.floatingBackBtn}
            onPress={handleBackNavigation}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={22} color={CART_INK.primary} />
          </TouchableOpacity>
        </Animated.View>

        {/* Absolute Animated Banner */}
        <View style={styles.absoluteHeader} onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}>
          <Animated.View
            style={[
              styles.bannerContainer,
              { opacity: headerOpacity, transform: [{ translateY: headerTranslateY }] }
            ]}
          >
            <Image
              source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Mobile_Banner_VOD_jpg_061377a3-58c7-4571-808e-0e0f28dd0919.jpg?v=1781521955" }}
              style={styles.bannerImage}
              contentFit="cover"
            />
          </Animated.View>
        </View>

        <Animated.ScrollView
          ref={scrollViewRef}
          scrollEnabled={!isSliderDragging}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true }
          )}
          scrollEventThrottle={16}
        >
          <View style={{ height: headerHeight }} />

          {/* CALCULATOR SECTION */}
          <View style={styles.calculatorCard}>
            <Text style={styles.overline}>Adjust your monthly premium</Text>
            <View style={styles.amountDisplay}>
              <Animated.Text style={[styles.amountText, { transform: [{ scale: amountScale }] }]}>
                ₹{formatINR(amount)}
              </Animated.Text>
              <Text style={styles.amountCaption}>per month · 9 months</Text>
            </View>

            <View style={styles.sliderWrapper}>
              <GiftMilestone
                label="Free Gift Worth 5k"
                value={3000}
                currentAmount={amount}
                min={2000} max={19000}
                labelPosition="top"
                onPress={() => setAmount(3000)}
              />
              <GiftMilestone
                label="Free Gift Worth 10k"
                value={5000}
                currentAmount={amount}
                min={2000} max={19000}
                labelPosition="bottom"
                onPress={() => setAmount(5000)}
              />

              <PremiumSlider
                style={styles.nativeSlider}
                minimumValue={2000}
                maximumValue={19000}
                step={500}
                value={amount}
                onValueChange={setAmount}
                onDragChange={handleSliderDragChange}
                minimumTrackTintColor={BRAND}
                maximumTrackTintColor={TRACK}
                thumbTintColor={BRAND}
              />
            </View>

            <View style={styles.sliderLabels}>
              <Text style={styles.sliderLabelText}>Min ₹2,000</Text>
              <Text style={styles.sliderLabelText}>Max ₹19,000</Text>
            </View>

            {/* PRESETS */}
            <View style={styles.presetsContainer}>
              {PRESETS.map((val) => {
                const isActive = amount === val;
                return (
                  <TouchableOpacity
                    key={val}
                    activeOpacity={0.85}
                    style={[styles.presetButton, isActive ? styles.presetActive : styles.presetInactive]}
                    onPress={() => setAmount(val)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isActive }}
                  >
                    <Text style={[styles.presetText, isActive ? styles.presetTextActive : styles.presetTextInactive]}>
                      ₹{formatINR(val)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* PREMIUM SUMMARY */}
          <View style={styles.card}>
            <Text style={[styles.overline, styles.overlineLeft]}>Estimated premium summary</Text>

            <FadeInCard delay={200} style={styles.summaryRow}>
              <View style={styles.summaryLabelCol}>
                <View style={[styles.dot, styles.dotBrand]} />
                <View style={{ flexShrink: 1 }}>
                  <Text style={styles.summaryRowLabel}>Total Contribution</Text>
                  <Text style={styles.summaryRowSub}>9 monthly payments</Text>
                </View>
              </View>
              <Text style={styles.summaryRowValue}>₹{formatINR(totalInstallment)}</Text>
            </FadeInCard>

            <FadeInCard delay={300} style={styles.summaryRow}>
              <View style={styles.summaryLabelCol}>
                <View style={[styles.dot, styles.dotGold]} />
                <View style={{ flexShrink: 1 }}>
                  <Text style={styles.summaryRowLabel}>Bonus of Final Month</Text>
                  <Text style={styles.summaryRowSub}>We cover your 10th payment</Text>
                </View>
              </View>
              <Text style={[styles.summaryRowValue, styles.valueSuccess]}>+₹{formatINR(bonus)}</Text>
            </FadeInCard>

            {giftValue > 0 && (
              <FadeInCard delay={400} style={styles.imageBannerWrapper}>
                <Image
                  source={{
                    uri: giftValue >= 10000
                      ? "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Web_Banner_10k.jpg"
                      : "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Web_Banner_5k.jpg"
                  }}
                  style={styles.giftBannerImage}
                  contentFit="contain"
                />
              </FadeInCard>
            )}

            <View style={styles.divider} />

            <FadeInCard delay={500} style={[styles.summaryRow, styles.summaryRowLast]}>
              <View style={{ flexShrink: 1 }}>
                <Text style={styles.summaryRowLabelTotal}>Total Benefit Value</Text>
                <Text style={styles.summaryRowSub}>After 10 months</Text>
              </View>
              <Text style={styles.summaryRowValueTotal}>₹{formatINR(totalReturns)}</Text>
            </FadeInCard>
          </View>

          {/* NEED FLEXIBILITY CARD */}
          <FadeInCard delay={300}>
            <TouchableOpacity
              style={[styles.card, styles.flexibilityCard]}
              activeOpacity={0.85}
              onPress={() => benefitsSheetRef.current?.present()}
              accessibilityRole="button"
              accessibilityLabel="View early redemption benefits"
            >
              <View style={styles.iconBadge}>
                <Ionicons name="time-outline" size={20} color={BRAND} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Need Flexibility?</Text>
                <Text style={styles.cardSub}>Redeem early after 6 months</Text>
              </View>
              <View style={styles.inlineLinkRow}>
                <Text style={styles.inlineLink}>View Benefits</Text>
                <Ionicons name="chevron-forward" size={14} color={CART_INK.link} />
              </View>
            </TouchableOpacity>
          </FadeInCard>

          {/* T&C CHECKBOX */}
          <FadeInCard delay={400} style={styles.tncWrapper}>
            <View style={styles.tncNoteBox}>
              <Ionicons name="information-circle-outline" size={16} color={CART_INK.secondary} />
              <Text style={styles.tncNote}>
                If your jewellery costs more than ₹{formatINR(totalReturns)}, you just pay the difference at the time of purchase.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.checkboxContainer}
              onPress={() => setIsAgreed(!isAgreed)}
              activeOpacity={0.8}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isAgreed }}
            >
              <Ionicons
                name={isAgreed ? "checkbox" : "square-outline"}
                size={22}
                color={isAgreed ? BRAND : "#B5A6A1"}
              />
              <Text style={styles.checkboxText}>
                I agree to the{" "}
                <Text
                  style={styles.linkText}
                  onPress={() => WebBrowser.openBrowserAsync("https://www.lucirajewelry.com/pages/terms-condition")}
                >
                  Terms & Conditions
                </Text>
                {" "}of Lucira Jewelry Savings Scheme.
              </Text>
            </TouchableOpacity>
          </FadeInCard>

          {/* HOW IT WORKS */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>How Does It Work</Text>

            <View style={[styles.card, styles.cardFlush]}>
              {HOW_IT_WORKS.map((step, index) => {
                const isLast = index === HOW_IT_WORKS.length - 1;
                return (
                  <FadeInCard key={step.title} delay={300 + index * 100} style={styles.timelineItem}>
                    <View style={styles.timelineRail}>
                      <View style={styles.timelineIconWrapper}>
                        {step.icon ? (
                          <Ionicons name={step.icon} size={18} color={BRAND} />
                        ) : (
                          <Text style={styles.timelineIconText}>₹</Text>
                        )}
                      </View>
                      {!isLast && <View style={styles.timelineLine} />}
                    </View>
                    <View style={[styles.timelineContent, !isLast && { paddingBottom: 20 }]}>
                      <Text style={styles.stepLabel}>Step {index + 1}</Text>
                      <Text style={styles.cardTitle}>{step.title}</Text>
                      <Text style={styles.cardSub}>{step.desc}</Text>
                    </View>
                  </FadeInCard>
                );
              })}
            </View>
          </View>

          {/* WHY CHOOSE VOD */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Why Choose Vault of Dreams?</Text>

            <View style={styles.featuresGrid}>
              {[FEATURES.slice(0, 2), FEATURES.slice(2, 4)].map((row, r) => (
                <View key={r} style={styles.featuresRow}>
                  {row.map((f, i) => (
                    <FadeInCard key={f.title} delay={200 + (r * 2 + i) * 100} style={styles.featureCard}>
                      <View style={styles.iconBadge}>
                        <Ionicons name={f.icon} size={20} color={BRAND} />
                      </View>
                      <Text style={styles.featureTitle}>{f.title}</Text>
                      <Text style={styles.featureDesc}>{f.desc}</Text>
                    </FadeInCard>
                  ))}
                </View>
              ))}
            </View>
          </View>

          {/* FAQ */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { marginBottom: 6 }]}>Frequently Asked Questions</Text>
            <Text style={styles.faqSub}>Everything you need to know about the Vault of Dreams jewelry savings scheme.</Text>

            <View style={[styles.card, styles.faqBox]}>
              {FAQ_ITEMS.map((item, index) => {
                const isOpen = openFaq === index;
                return (
                  <FadeInCard delay={Math.min(300 + index * 60, 900)} key={index}>
                    <TouchableOpacity
                      style={styles.faqItem}
                      onPress={() => toggleFaq(index)}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: isOpen }}
                    >
                      <View style={styles.faqRow}>
                        <Text style={[styles.faqQuestion, isOpen && styles.faqQuestionOpen]}>{item.question}</Text>
                        <Ionicons name={isOpen ? "remove" : "add"} size={20} color={BRAND} />
                      </View>
                      {isOpen && <Text style={styles.faqAnswer}>{item.answer}</Text>}
                    </TouchableOpacity>
                    {index < FAQ_ITEMS.length - 1 && <View style={styles.faqDivider} />}
                  </FadeInCard>
                );
              })}
            </View>
          </View>

        </Animated.ScrollView>

        {/* FIXED BOTTOM BAR (matches the cart's sticky checkout bar) */}
        <View style={[styles.bottomBar, { paddingBottom: bottomBarPadding }]}>
          <View style={styles.bottomBarSummary}>
            <View>
              <Text style={styles.bottomBarLabel}>Monthly premium</Text>
              <Text style={styles.bottomBarValue}>₹{formatINR(amount)}</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={styles.bottomBarLabel}>Total returns</Text>
              <Text style={[styles.bottomBarValue, styles.valueSuccess]}>₹{formatINR(totalReturns)}</Text>
            </View>
          </View>

          <TouchableOpacity
            disabled={!isAgreed || loading}
            activeOpacity={0.85}
            style={[styles.continueButton, (!isAgreed || loading) && styles.continueButtonDisabled]}
            onPress={handleContinue}
            accessibilityRole="button"
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.continueButtonText}>Continue</Text>
            )}
          </TouchableOpacity>
        </View>

        <BottomSheetModal
          ref={benefitsSheetRef}
          // Single snap point: opens straight to full height, no drag needed
          snapPoints={["85%"]}
          enableDynamicSizing={false}
          enablePanDownToClose
          enableOverDrag={false}
          handleComponent={null}
          containerStyle={DRAWER_CONTAINER_STYLE}
          backgroundStyle={styles.bottomSheetBackground}
          backdropComponent={renderBackdrop}
          onChange={handleSheetChanges}
        >
          <View style={DRAWER_WRAPPER_STYLE}>
            <View style={styles.bottomSheetHeader}>
              <Text style={styles.bottomSheetTitle}>Early Redemption Benefits</Text>
              <TouchableOpacity
                style={styles.bottomSheetCloseBtn}
                hitSlop={8}
                accessibilityLabel="Close Drawer"
                onPress={() => benefitsSheetRef.current?.dismiss()}
              >
                <Ionicons name="close" size={20} color={CART_INK.primary} />
              </TouchableOpacity>
            </View>

            <BottomSheetScrollView style={styles.bottomSheetScroll} contentContainerStyle={styles.bottomSheetScrollContent} showsVerticalScrollIndicator={false}>
              <Text style={styles.bottomSheetDesc}>
                Check what you get if you redeem your savings before the 10-month term, at ₹{formatINR(amount)}/month.
              </Text>
              {redemptionData.map((item) => {
                const installments = item.month - 1;
                const totalPayment = amount * installments;
                const daysArrayMap = {
                  7: [181, 150, 122, 91, 61, 30],
                  8: [212, 181, 150, 122, 91, 61, 30],
                  9: [242, 212, 181, 150, 122, 91, 61, 30],
                };

                let discountAmount;

                if (item.month === 10) {
                  discountAmount = amount;
                } else {
                  const daysArray = daysArrayMap[item.month] || [];
                  discountAmount = Math.ceil(
                    daysArray.reduce((sum, d) => sum + (d / 365) * (item.discount / 100) * amount, 0)
                  );
                }

                const totalValue = totalPayment + discountAmount + giftValue;
                const isFullTerm = item.month === 10;

                return (
                  <View key={item.month} style={[styles.benefitCard, isFullTerm && styles.benefitCardHighlight]}>
                    <View style={styles.benefitCardHeader}>
                      <Text style={styles.benefitCardTitle}>{item.month}th Month Redemption</Text>
                      {isFullTerm && (
                        <View style={styles.bestValuePill}>
                          <Text style={styles.bestValueText}>Best value</Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.benefitRow}>
                      <Text style={styles.benefitLabel}>Total Contribution ({installments} months)</Text>
                      <Text style={styles.benefitValue}>₹{formatINR(totalPayment)}</Text>
                    </View>

                    <View style={styles.benefitRow}>
                      <Text style={styles.benefitLabel}>{isFullTerm ? "Bonus Benefit" : "Interest Benefit"}</Text>
                      <Text style={[styles.benefitValue, styles.valueSuccess]}>+₹{formatINR(discountAmount)}</Text>
                    </View>

                    <View style={styles.benefitTotalRow}>
                      <Text style={styles.benefitTotalLabel}>Jewellery Value</Text>
                      <Text style={styles.benefitTotalValue}>₹{formatINR(totalValue)}</Text>
                    </View>
                  </View>
                );
              })}
            </BottomSheetScrollView>

            <View style={[styles.bottomSheetFooter, { paddingBottom: Math.max(20, insets.bottom + 8) }]}>
              <TouchableOpacity
                style={styles.continueButton}
                activeOpacity={0.85}
                onPress={() => benefitsSheetRef.current?.dismiss()}
              >
                <Text style={styles.continueButtonText}>Got it</Text>
              </TouchableOpacity>
            </View>
          </View>
        </BottomSheetModal>

        <LoginBottomSheet ref={loginSheetRef} onSuccess={handleContinue} />
      </View>
    </SafeAreaView>
  );
}

/* ================= THEME ================= */
// Same tokens as home / PLP / PDP / cart: CART_INK + CART_TYPE (Figtree 400/500/600),
// Abhaya Libre section headings, brand brown #594340, white 16px cards on #F8F8F8.
const BRAND = CART_INK.brand;
const TRACK = "#E8E1DC";
const BORDER = "#EFEAE7";
const WARM_TINT = "#F5EFEA";
const PAGE_BG = "#F8F8F8";
const GOLD = COLORS.accent; // #C59D5F — gift milestones only

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PAGE_BG },
  appHeaderTitle: { ...CART_TYPE.pageTitle },
  absoluteHeader: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 0 },
  scrollContent: { paddingBottom: Platform.OS === "ios" ? 230 : 200, zIndex: 1 },
  bannerContainer: { width: "100%", aspectRatio: 1245 / 1110, backgroundColor: "#F2EEEC" },
  bannerImage: { width: "100%", height: "100%" },

  floatingBackWrap: { position: "absolute", top: 16, left: 16, zIndex: 100 },
  floatingBackBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.92)",
    justifyContent: "center", alignItems: "center",
    shadowColor: "#270F05", shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },

  /* ---- Shared card / type ---- */
  card: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
  },
  cardFlush: { marginHorizontal: 0, marginBottom: 0 },
  overline: {
    ...CART_TYPE.overline,
    color: CART_INK.secondary,
    textAlign: "center",
    marginBottom: 14,
  },
  overlineLeft: { textAlign: "left" },
  cardTitle: { ...CART_TYPE.heading },
  cardSub: { ...CART_TYPE.body, marginTop: 2 },
  iconBadge: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: WARM_TINT,
    justifyContent: "center", alignItems: "center",
    flexShrink: 0,
  },
  valueSuccess: { color: CART_INK.success },

  /* ---- Calculator ---- */
  calculatorCard: {
    marginHorizontal: 16, marginTop: -40, marginBottom: 12,
    padding: 20,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    shadowColor: "#270F05", shadowOpacity: 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  amountDisplay: {
    backgroundColor: "#FAF7F5",
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: "center",
  },
  amountText: {
    fontFamily: "Figtree",
    fontSize: Platform.OS === "ios" ? 36 : 34,
    lineHeight: Platform.OS === "ios" ? 44 : 42,
    fontWeight: "600",
    color: CART_INK.primary,
    includeFontPadding: false,
  },
  amountCaption: { ...CART_TYPE.caption, marginTop: 2 },
  sliderWrapper: { width: "100%", height: 60, marginTop: 40, marginBottom: 40, position: "relative", justifyContent: "center" },
  nativeSlider: { width: "100%", height: 44, position: "absolute", zIndex: 12 },

  milestoneIconBox: {
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: TRACK,
    justifyContent: "center", alignItems: "center", zIndex: 10,
    shadowColor: "#270F05", shadowOpacity: 0.08, shadowRadius: 3, elevation: 2,
  },
  milestoneIconBoxActive: { backgroundColor: GOLD, borderColor: "#FFFFFF" },
  milestoneLabelContainerTop: { position: "absolute", bottom: 28, alignItems: "center" },
  milestoneLabelContainerBottom: { position: "absolute", top: 28, alignItems: "center" },
  milestoneLabel: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: 999, borderWidth: 1, borderColor: BORDER,
    minWidth: 84, alignItems: "center",
  },
  milestoneLabelActive: { backgroundColor: "#FBF5EA", borderColor: COLORS.accentSoft },
  milestoneLabelText: { ...CART_TYPE.micro, color: CART_INK.tertiary, textAlign: "center" },
  milestoneLabelTextActive: { color: CART_INK.warning },
  milestoneLineTop: { width: 1, height: 10, backgroundColor: TRACK, marginTop: -1, zIndex: -1 },
  milestoneLineBottom: { width: 1, height: 10, backgroundColor: TRACK, marginBottom: -1, zIndex: -1 },
  milestoneLineActive: { backgroundColor: COLORS.accentSoft },

  sliderLabels: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 6, marginTop: 4 },
  sliderLabelText: { ...CART_TYPE.caption, fontWeight: "500" },

  presetsContainer: { flexDirection: "row", marginTop: 20, gap: 8 },
  presetButton: { flex: 1, height: 42, borderRadius: 12, justifyContent: "center", alignItems: "center", borderWidth: 1 },
  presetActive: { backgroundColor: BRAND, borderColor: BRAND },
  presetInactive: { backgroundColor: "#FFFFFF", borderColor: "#E5DDD9" },
  presetText: { ...CART_TYPE.buttonSmall },
  presetTextActive: { color: "#FFFFFF" },
  presetTextInactive: { color: BRAND },

  /* ---- Summary ---- */
  summaryRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14, gap: 12 },
  summaryRowLast: { marginBottom: 0, alignItems: "center" },
  summaryLabelCol: { flexDirection: "row", alignItems: "flex-start", flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 10, marginTop: 5 },
  dotBrand: { backgroundColor: BRAND },
  dotGold: { backgroundColor: GOLD },
  summaryRowLabel: { ...CART_TYPE.value },
  summaryRowSub: { ...CART_TYPE.caption, marginTop: 2 },
  summaryRowValue: { ...CART_TYPE.value, fontWeight: "600" },
  divider: { height: 1, backgroundColor: BORDER, marginVertical: 14 },
  summaryRowLabelTotal: { ...CART_TYPE.total },
  summaryRowValueTotal: { ...CART_TYPE.totalLarge, color: CART_INK.success },
  imageBannerWrapper: { width: "100%", aspectRatio: 546 / 93, borderRadius: 12, overflow: "hidden", marginBottom: 2 },
  giftBannerImage: { width: "100%", height: "100%" },

  /* ---- Flexibility ---- */
  flexibilityCard: { flexDirection: "row", alignItems: "center", gap: 12 },
  inlineLinkRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  inlineLink: { ...CART_TYPE.link },

  /* ---- T&C ---- */
  tncWrapper: { marginHorizontal: 16, marginTop: 4, marginBottom: 8 },
  tncNoteBox: {
    flexDirection: "row", alignItems: "flex-start", gap: 8,
    backgroundColor: "#FFFFFF", borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 10,
    borderWidth: 1, borderColor: BORDER,
  },
  tncNote: { ...CART_TYPE.body, flex: 1 },
  checkboxContainer: { flexDirection: "row", alignItems: "flex-start", marginTop: 14, gap: 10, paddingHorizontal: 2 },
  checkboxText: { ...CART_TYPE.body, flex: 1, marginTop: 2 },
  linkText: { ...CART_TYPE.bodyStrong, color: CART_INK.link, textDecorationLine: "underline" },

  /* ---- Content sections ---- */
  section: { paddingHorizontal: 16, paddingTop: 24 },
  sectionTitle: {
    fontFamily: SIZES.headingFont,
    fontWeight: SIZES.sectionWeight,
    fontSize: 24,
    lineHeight: 32,
    color: SIZES.headingColor,
    marginBottom: 14,
  },

  timelineItem: { flexDirection: "row" },
  timelineRail: { alignItems: "center", marginRight: 14 },
  timelineIconWrapper: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: WARM_TINT,
    justifyContent: "center", alignItems: "center",
  },
  timelineIconText: { ...CART_TYPE.price, color: BRAND },
  timelineLine: { flex: 1, width: 1.5, backgroundColor: TRACK, marginVertical: 4 },
  timelineContent: { flex: 1, paddingTop: 1 },
  stepLabel: { ...CART_TYPE.caption, fontWeight: "600", color: CART_INK.link, marginBottom: 2 },

  featuresGrid: { gap: 12 },
  featuresRow: { flexDirection: "row", gap: 12 },
  featureCard: { flex: 1, padding: 14, borderRadius: 16, backgroundColor: "#FFFFFF" },
  featureTitle: { ...CART_TYPE.heading, marginTop: 12, marginBottom: 4 },
  featureDesc: { ...CART_TYPE.body },

  faqSub: { ...CART_TYPE.body, marginBottom: 14 },
  faqBox: { marginHorizontal: 0, paddingVertical: 4 },
  faqItem: { paddingVertical: 14 },
  faqRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  faqQuestion: { ...CART_TYPE.title, flex: 1 },
  faqQuestionOpen: { fontWeight: "600" },
  faqAnswer: { ...CART_TYPE.body, lineHeight: CART_TYPE.body.lineHeight + 2, marginTop: 8, paddingRight: 24 },
  faqDivider: { height: 1, backgroundColor: BORDER },

  /* ---- Sticky bottom bar ---- */
  bottomBar: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16, paddingTop: 12,
    borderTopWidth: 1, borderTopColor: "#EEEEEE",
  },
  bottomBarSummary: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  bottomBarLabel: { ...CART_TYPE.meta },
  bottomBarValue: { ...CART_TYPE.totalLarge, marginTop: 2 },
  continueButton: {
    backgroundColor: BRAND,
    minHeight: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  continueButtonDisabled: { opacity: 0.45 },
  continueButtonText: { ...CART_TYPE.buttonCaps, letterSpacing: 0.6 },

  /* ---- Benefits drawer ---- */
  bottomSheetBackground: DRAWER_BACKGROUND_STYLE,
  bottomSheetHeader: DRAWER_HEADER_STYLE,
  bottomSheetTitle: DRAWER_TITLE_STYLE,
  bottomSheetCloseBtn: DRAWER_CLOSE_STYLE,
  bottomSheetScroll: { flex: 1 },
  bottomSheetScrollContent: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16 },
  bottomSheetDesc: { ...CART_TYPE.body, marginBottom: 14 },
  benefitCard: {
    backgroundColor: "#FAF7F5",
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "transparent",
  },
  benefitCardHighlight: { backgroundColor: "#FFFFFF", borderColor: BRAND },
  benefitCardHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingBottom: 10, marginBottom: 10,
    borderBottomWidth: 1, borderBottomColor: BORDER,
  },
  benefitCardTitle: { ...CART_TYPE.heading, color: BRAND },
  bestValuePill: { backgroundColor: "#E6F4EA", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  bestValueText: { ...CART_TYPE.badge, color: CART_INK.success },
  benefitRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8, gap: 12 },
  benefitLabel: { ...CART_TYPE.label, flexShrink: 1 },
  benefitValue: { ...CART_TYPE.value },
  benefitTotalRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingTop: 10, marginTop: 2,
    borderTopWidth: 1, borderTopColor: TRACK, borderStyle: "dashed",
  },
  benefitTotalLabel: { ...CART_TYPE.heading },
  benefitTotalValue: { ...CART_TYPE.total },
  bottomSheetFooter: { paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: BORDER },
});
