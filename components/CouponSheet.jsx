import React, { forwardRef, useImperativeHandle, useRef, useMemo, useState, useEffect } from "react";
import { Platform, View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, TextInput, Image } from "react-native";
import { BottomSheetModal, BottomSheetBackdrop, BottomSheetScrollView, BottomSheetTextInput } from "@gorhom/bottom-sheet";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { fetchCoupons } from "@/lib/api";
import Shimmer from "@/components/Shimmer";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";

const fs = (n) => (Platform.OS === "ios" ? n + 2 : n);
import {
  calculateCartTotals,
  isCouponApplicable,
  COUPONS,
  COUPON_DISCLAIMER,
} from "@/lib/coupons";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_BACKGROUND_STYLE,
  DRAWER_WRAPPER_STYLE,
  DRAWER_HEADER_STYLE,
  DRAWER_TITLE_STYLE,
  DRAWER_CLOSE_STYLE,
} from "@/constants/drawerStyles";

const SheetTextInput = Platform.OS === "web" ? TextInput : BottomSheetTextInput;

const CouponSheet = forwardRef(({ onApply, onRemove, items = [], appliedCouponCode }, ref) => {
  const sheetRef = useRef(null);
  const snapPoints = useMemo(() => ["82%"], []);
  const keyboardHeight = useKeyboardHeight();
  const [code, setCode] = useState("");
  const [drawerCoupons, setDrawerCoupons] = useState(COUPONS);
  const [bankOffers, setBankOffers] = useState([]);
  const [activeTab, setActiveTab] = useState("all");
  const [loading, setLoading] = useState(false);
  const [applyingCode, setApplyingCode] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const loadCoupons = async () => {
      setLoading(true);
      try {
        const data = await fetchCoupons();
        if (cancelled) return;

        if (Array.isArray(data) && data.length > 0) {
          // Exactly like versal-live/lucira-frontend:
          // Filter to rules explicitly flagged with showInDrawer (or fallback to ladder COUPONS)
          const drawerMatches = data.filter((c) => c.showInMobileApp === true || (c.showInDrawer === true && c.showInMobileApp !== false));
          const featuredMatches = data.filter((c) => c.isFeatured === true);

          setDrawerCoupons(drawerMatches.length > 0 ? drawerMatches : COUPONS);
          setBankOffers(featuredMatches);
        } else {
          setDrawerCoupons(COUPONS);
          setBankOffers([]);
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Failed to load coupons, using drawer ladder:", error);
          setDrawerCoupons(COUPONS);
          setBankOffers([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadCoupons();
    return () => {
      cancelled = true;
    };
  }, []);

  useImperativeHandle(ref, () => ({
    present() {
      sheetRef.current?.present();
    },
    dismiss() {
      sheetRef.current?.dismiss();
    },
  }));

  const renderBackdrop = (props) => (
    <BottomSheetBackdrop
      {...props}
      appearsOnIndex={0}
      disappearsOnIndex={-1}
      pressBehavior="close"
      style={[props.style, DRAWER_BACKDROP_STYLE]}
    />
  );

  const cartTotals = useMemo(() => calculateCartTotals(items), [items]);

  // Tab definitions
  const bankOfferCount = bankOffers.length;
  const ladderCount = drawerCoupons.length;

  const tabs = useMemo(() => {
    const list = [{ key: "all", label: "All", count: bankOfferCount + ladderCount }];
    if (bankOfferCount > 0) {
      list.push({ key: "bank", label: "Bank Offers", count: bankOfferCount });
    }
    list.push({ key: "coupons", label: "Coupons", count: ladderCount });
    return list;
  }, [bankOfferCount, ladderCount]);

  // Sorted coupons matching versal-live/lucira-frontend CartSummary.jsx
  const sortedCoupons = useMemo(() => {
    let list = [];
    if (activeTab === "bank") {
      list = bankOffers;
    } else if (activeTab === "coupons") {
      list = drawerCoupons;
    } else {
      list = [...bankOffers, ...drawerCoupons];
    }

    const applicableCodes = new Set(
      list.filter((c) => isCouponApplicable(c, items)).map((c) => String(c.code).toUpperCase())
    );

    const referenceOrder = [...list].sort(
      (a, b) => Number(a.minAmount || 0) - Number(b.minAmount || 0)
    );

    return [...referenceOrder].sort((a, b) => {
      const aApp = applicableCodes.has(String(a.code).toUpperCase());
      const bApp = applicableCodes.has(String(b.code).toUpperCase());

      // 1. Always push applicable coupons to the top
      if (aApp && !bApp) return -1;
      if (!aApp && bApp) return 1;

      // 2. If both are applicable, show highest minAmount first (highest benefit first)
      if (aApp && bApp) {
        return Number(b.minAmount || 0) - Number(a.minAmount || 0);
      }

      // 3. If neither are applicable, show lowest minAmount first (closest to qualifying)
      return Number(a.minAmount || 0) - Number(b.minAmount || 0);
    });
  }, [activeTab, bankOffers, drawerCoupons, items]);

  const applyCode = async (selectedCode) => {
    const normalizedCode = String(selectedCode || "").trim();

    if (!normalizedCode) {
      Alert.alert("Error", "Please enter a valid coupon code");
      return;
    }

    try {
      setApplyingCode(normalizedCode.toUpperCase());
      const applied = onApply ? await onApply(normalizedCode) : false;
      if (applied !== false) {
        setCode(normalizedCode.toUpperCase());
        sheetRef.current?.dismiss();
      }
    } finally {
      setApplyingCode(null);
    }
  };

  const handleApply = () => {
    if (!code.trim()) {
      Alert.alert("Error", "Please enter a valid coupon code");
      return;
    }
    applyCode(code);
  };

  const handleApplyCode = (selectedCode) => {
    applyCode(selectedCode);
  };

  return (
    <BottomSheetModal
      ref={sheetRef}
      index={0}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      handleComponent={null}
      backdropComponent={renderBackdrop}
      containerStyle={DRAWER_CONTAINER_STYLE}
      backgroundStyle={styles.sheetBackground}
      keyboardBehavior={Platform.OS === "web" ? "none" : "interactive"}
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
    >
      <View style={styles.sheetWrapper}>
        {/* MODAL HEADER */}
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>Coupons & Bank Offers</Text>
          <TouchableOpacity
            style={styles.sheetClose}
            onPress={() => sheetRef.current?.dismiss()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Close Drawer"
          >
            <Ionicons name="close" size={20} color="#270F05" />
          </TouchableOpacity>
        </View>

        <BottomSheetScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.container,
            Platform.OS === "android" && keyboardHeight > 0 && { paddingBottom: 24 + keyboardHeight },
          ]}
        >

        {/* MANUAL INPUT */}
        <View style={styles.inputContainer}>
          <SheetTextInput
            value={code}
            onChangeText={setCode}
            placeholder="Enter coupon code"
            placeholderTextColor="#BBAAA1"
            autoCapitalize="characters"
            style={styles.textInput}
          />
          <TouchableOpacity
            onPress={handleApply}
            disabled={!code.trim() || !!applyingCode}
            activeOpacity={0.85}
            style={[styles.applyBtn, (!code.trim() || !!applyingCode) && styles.applyBtnDisabled]}
          >
            {applyingCode === code.trim().toUpperCase() ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text
                style={[
                  styles.applyBtnText,
                  (!code.trim() || !!applyingCode) && styles.applyBtnTextDisabled,
                ]}
              >
                APPLY
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* FILTER TABS (All / Bank Offers / Coupons) */}
        {tabs.length > 1 && (
          <View style={styles.tabsRow}>
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  activeOpacity={0.8}
                  style={[styles.tabPill, isActive ? styles.tabPillActive : styles.tabPillInactive]}
                >
                  <Text style={[styles.tabPillText, isActive ? styles.tabPillTextActive : styles.tabPillTextInactive]}>
                    {tab.label} ({tab.count})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* DIAMOND NOTICE WHEN ONLY GOLD ITEMS ARE IN CART */}
        {cartTotals.diamondTotal <= 0 && cartTotals.productTotal > 0 && (
          <View style={styles.metalNoticeBox}>
            <Ionicons name="sparkles-outline" size={15} color="#8C5A4C" style={{ marginRight: 8 }} />
            <Text style={styles.metalNoticeText}>
              These coupons apply to diamond products only. Add a diamond product to unlock them.
            </Text>
          </View>
        )}

        {/* COUPON CARDS LIST */}
        {loading ? (
          // Same ticket cards as the list (styles.offerCard): brown spine, dashed divider,
          // title / condition + logo mark, full-width outlined action button.
          <View style={styles.couponList}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={styles.offerCard}>
                <View style={styles.leftBlock}>
                  <View style={styles.punchHole} />
                </View>
                <View style={styles.dashedDivider} />
                <View style={styles.rightBlock}>
                  <View style={styles.topInfoRow}>
                    <View style={{ flex: 1, paddingRight: 8, gap: 6 }}>
                      <Shimmer width="62%" height={14} radius={6} delay={i * 120} />
                      <Shimmer width="84%" height={11} radius={5} delay={i * 120} />
                    </View>
                    <Shimmer width={20} height={30} radius={4} delay={i * 120} style={styles.logoMark} />
                  </View>
                  <Shimmer width="100%" height={35} radius={9} delay={i * 120} />
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.couponList}>
            {sortedCoupons.map((item) => {
              const isApplied =
                appliedCouponCode &&
                String(appliedCouponCode).toUpperCase() === String(item.code).toUpperCase();
              const isApplicable = isCouponApplicable(item, items);
              const isOutOfTier = !isApplicable && !isApplied;

              return (
                <View
                  key={item._id || item.code}
                  style={styles.offerCard}
                >
                  {/* LEFT BROWN SPINE */}
                  <View style={styles.leftBlock}>
                    <View style={styles.punchHole} />
                    <View style={styles.verticalTextWrapper}>
                      <Text style={styles.verticalText}>
                        {item.mobileAppOnly
                          ? "APP ONLY"
                          : item.isFeatured && item.offerLabel === "bank_offer"
                          ? "BANK OFFER"
                          : "DISCOUNT"}
                      </Text>
                    </View>
                  </View>

                  {/* DASHED DIVIDER */}
                  <View style={styles.dashedDivider} />

                  {/* RIGHT CARD BODY (Website CouponCard style) */}
                  <View style={[styles.rightBlock, isOutOfTier && styles.rightBlockDimmed]}>
                    <View style={styles.topInfoRow}>
                      <View style={{ flex: 1, paddingRight: 8 }}>
                        {item.mobileAppOnly && (
                          <View style={styles.appOnlyBadge}>
                            <Ionicons name="phone-portrait-outline" size={11} color="#8C5A4C" style={{ marginRight: 3 }} />
                            <Text style={styles.appOnlyText}>APP ONLY</Text>
                          </View>
                        )}
                        <Text style={styles.offerTitle} numberOfLines={1}>
                          {item.title || item.code}
                        </Text>
                        <Text style={styles.offerDesc} numberOfLines={1}>
                          {item.condition || item.description || "Applicable on your cart items"}
                        </Text>
                      </View>

                      {/* LUCIRA LOGO WATERMARK */}
                      <Image
                        source={{
                          uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/lucira-logo-small.png?v=1782455718",
                        }}
                        style={styles.logoMark}
                        resizeMode="contain"
                      />
                    </View>

                    {/* FULL-WIDTH ACTION BUTTON (Website CouponCard style) */}
                    <TouchableOpacity
                      onPress={() => {
                        if (isApplied && onRemove) {
                          onRemove();
                        } else if (isApplicable && !isApplied) {
                          handleApplyCode(item.code);
                        }
                      }}
                      disabled={isOutOfTier || !!applyingCode || (isApplied && !onRemove)}
                      activeOpacity={0.85}
                      style={[
                        styles.cardActionBtn,
                        isApplied && styles.cardActionBtnApplied,
                        isOutOfTier && styles.cardActionBtnDisabled,
                      ]}
                    >
                      {applyingCode === String(item.code || "").trim().toUpperCase() ? (
                        <ActivityIndicator size="small" color="#594340" />
                      ) : isApplied ? (
                        <View style={styles.btnRow}>
                          <Ionicons name="checkmark-circle" size={14} color="#15803D" style={{ marginRight: 5 }} />
                          <Text style={[styles.cardBtnText, styles.cardBtnTextApplied]}>Applied</Text>
                          {Boolean(onRemove) && (
                            <Text style={[styles.cardBtnText, { color: "#8C5A4C", marginLeft: 8 }]}>· Remove</Text>
                          )}
                        </View>
                      ) : isOutOfTier ? (
                        <Text style={[styles.cardBtnText, styles.cardBtnTextDisabled]}>Not Applicable</Text>
                      ) : (
                        <View style={styles.btnRow}>
                          <Text style={styles.cardBtnText}>Apply Coupon Code</Text>
                          <MaterialCommunityIcons name="tag-outline" size={13} color="#594340" style={{ marginLeft: 6 }} />
                        </View>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}

            <Text style={styles.disclaimerText}>{COUPON_DISCLAIMER}</Text>
          </View>
        )}
        </BottomSheetScrollView>
      </View>
    </BottomSheetModal>
  );
});

CouponSheet.displayName = "CouponSheet";

export default CouponSheet;

const styles = StyleSheet.create({
  sheetBackground: { ...DRAWER_BACKGROUND_STYLE, backgroundColor: "#F8F8F8" },
  sheetWrapper: { ...DRAWER_WRAPPER_STYLE, backgroundColor: "#F8F8F8" },
  sheetHeader: {
    ...DRAWER_HEADER_STYLE,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EFE5DE",
    marginBottom: 0,
  },
  sheetTitle: DRAWER_TITLE_STYLE,
  sheetClose: DRAWER_CLOSE_STYLE,
  container: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 96,
    backgroundColor: "#F8F8F8",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  textInput: {
    flex: 1,
    height: 46,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5DDD9",
    borderRadius: 12,
    paddingHorizontal: 14,
    fontFamily: "Figtree",
    fontSize: fs(13),
    fontWeight: "600",
    letterSpacing: 0.4,
    color: "#270F05",
  },
  applyBtn: {
    height: 46,
    backgroundColor: "#594340",
    paddingHorizontal: 22,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    ...Platform.select({
      web: { outlineStyle: "none" },
    }),
  },
  applyBtnDisabled: {
    backgroundColor: "#594340",
    opacity: 0.45,
  },
  applyBtnText: {
    fontFamily: "Figtree",
    color: "#FFFFFF",
    fontSize: fs(12.5),
    fontWeight: "600",
    letterSpacing: 0.6,
    includeFontPadding: false,
  },
  applyBtnTextDisabled: {
    color: "#FFFFFF",
  },
  tabsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
  },
  tabPill: {
    paddingVertical: 6.5,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
  },
  tabPillActive: {
    backgroundColor: "#594340",
    borderColor: "#594340",
  },
  tabPillInactive: {
    backgroundColor: "#FFFFFF",
    borderColor: "#E5DDD9",
  },
  tabPillText: {
    fontFamily: "Figtree",
    fontSize: fs(12),
    fontWeight: "600",
    includeFontPadding: false,
  },
  tabPillTextActive: {
    color: "#FFFFFF",
  },
  tabPillTextInactive: {
    color: "#594340",
  },
  metalNoticeBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8E1DC",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  metalNoticeText: {
    flex: 1,
    fontFamily: "Figtree",
    fontSize: fs(11.5),
    color: "#3A312F",
    lineHeight: fs(16),
  },
  couponList: {
    marginTop: 2,
  },
  offerCard: {
    flexDirection: "row",
    height: 112,
    marginBottom: 12,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "transparent",
  },
  leftBlock: {
    width: 38,
    backgroundColor: "#594340",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
    borderTopLeftRadius: 14,
    borderBottomLeftRadius: 14,
  },
  punchHole: {
    position: "absolute",
    left: -7,
    top: "50%",
    marginTop: -7,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#F8F8F8",
    zIndex: 20,
  },
  verticalTextWrapper: {
    width: 96,
    transform: [{ rotate: "-90deg" }],
    alignItems: "center",
    justifyContent: "center",
  },
  verticalText: {
    fontFamily: "Figtree",
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: fs(9.5),
    letterSpacing: 1.3,
    textAlign: "center",
    textTransform: "uppercase",
  },
  dashedDivider: {
    width: 1,
    backgroundColor: "#E8E1DC",
  },
  rightBlock: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#E8E1DC",
    borderTopRightRadius: 14,
    borderBottomRightRadius: 14,
  },
  rightBlockDimmed: {
    opacity: 0.55,
  },
  topInfoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 6,
  },
  appOnlyBadge: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
    alignSelf: "flex-start",
    backgroundColor: "#F5EFEA",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  appOnlyText: {
    fontFamily: "Figtree",
    fontSize: fs(9),
    fontWeight: "700",
    color: "#8C5A4C",
    letterSpacing: 0.5,
  },
  offerTitle: {
    fontFamily: "Figtree",
    fontSize: fs(13.5),
    fontWeight: "600",
    color: "#270F05",
    lineHeight: fs(18),
    includeFontPadding: false,
  },
  offerDesc: {
    fontFamily: "Figtree",
    fontSize: fs(11.5),
    fontWeight: "400",
    color: "#6E5E59",
    lineHeight: fs(15.5),
    marginTop: 2,
    includeFontPadding: false,
  },
  logoMark: {
    width: 20,
    height: 30,
    marginTop: 2,
  },
  cardActionBtn: {
    width: "100%",
    height: 35,
    paddingHorizontal: 12,
    borderRadius: 9,
    // Outlined brand button: same brown as the sheet's filled "Apply" + tab pills
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#594340",
    justifyContent: "center",
    alignItems: "center",
  },
  cardActionBtnApplied: {
    backgroundColor: "#E8F6EE",
    borderColor: "#B7E1C8",
  },
  cardActionBtnDisabled: {
    backgroundColor: "#F8F7F6",
    borderColor: "#EBE6E3",
  },
  btnRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  cardBtnText: {
    fontFamily: "Figtree",
    fontSize: fs(12),
    fontWeight: "600",
    color: "#594340",
    letterSpacing: 0.2,
    includeFontPadding: false,
  },
  cardBtnTextApplied: {
    color: "#15803D",
  },
  cardBtnTextDisabled: {
    color: "#8A7E78",
  },
  disclaimerText: {
    fontFamily: "Figtree",
    fontSize: fs(10.5),
    color: "#8A7E78",
    textAlign: "center",
    marginTop: 8,
    marginBottom: 20,
    lineHeight: fs(15),
  },
  sheetModalContainer: {
    zIndex: 99999,
    elevation: 99999,
  },
});
