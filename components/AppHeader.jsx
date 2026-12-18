import React, { useRef, useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import Svg, { Path } from "react-native-svg";
import { LoginBottomSheet } from "@/components/LoginBottomSheet";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  TextInput,
  Animated,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { TYPOGRAPHY } from "@/constants/typography";
import { COLORS, SIZES } from "@/constants/colors";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { useSelector } from "react-redux";
import { pushPromoClick } from "@/lib/analytics";
import LuciraBrandLogo from "@/components/LuciraBrandLogo";
import DeliveryLocationSheet from "@/components/DeliveryLocationSheet";
import {
  LightningIcon,
  ChevronDownIcon,
  WishlistHeartIcon,
  ShoppingBagIcon,
  SearchIcon,
} from "@/components/HeaderIcons";

export default function AppHeader({
  title,
  showBack = false,
  showSearch = false,
  onSearchPress,
  showWishlist = false,
  showCart = false,
  showHeart = false,
  showShare = false,
  isListing = false,
  home = false,
  userLocation,
  isPDP = false,
  isCart = false,
  isAddress = false,
  isCheckout = false,
  step,
  showWhatsapp = false,
  showHomeSearch = true,
  showMenu = false,
  onMenuPress,
  centerTitle = false,
  onBackPress,
  titleStyle,
  scrollY,
}) {
  const headerOpacity = scrollY
    ? scrollY.interpolate({
        inputRange: [0, 45],
        outputRange: [1, 0],
        extrapolate: "clamp",
      })
    : 1;

  const headerTranslateY = scrollY
    ? scrollY.interpolate({
        inputRange: [0, 45],
        outputRange: [0, -6],
        extrapolate: "clamp",
      })
    : 0;

  const totalQty = useSelector((s) => s.cart.totalQty) || 0;
  const wishlistCount = useSelector((s) => s.wishlist.totalCount) || 0;
  const user = useSelector((s) => s.auth?.user);
  const token = useSelector((s) => s.auth?.accessToken);

  const loginSheetRef = useRef(null);
  const deliveryLocationSheetRef = useRef(null);
  const authRef = useRef({ user, token });

  // Format header address text (no person name)
  const formatHeaderAddress = (loc) => {
    if (!loc) return "";

    const full = loc.fullAddress || loc.addressSnippet || loc.address1;
    if (full) {
      return full;
    }

    if (loc.city && loc.pincode) return `${loc.city} ${loc.pincode}`;
    return loc.pincode || loc.city || "";
  };

  // Dynamic delivery & location state (like Myntra & GIVA)
  const [deliveryLocation, setDeliveryLocation] = useState(null);

  useEffect(() => {
    authRef.current = { user, token };
  }, [user, token]);

  // Load saved location from AsyncStorage
  useEffect(() => {
    const fetchSavedLocation = async () => {
      try {
        const savedDetails = await AsyncStorage.getItem("@user_location_details");
        const savedPin = await AsyncStorage.getItem("@user_pincode");
        const savedCity = await AsyncStorage.getItem("@user_delivery_city");

        if (savedDetails) {
          const parsed = JSON.parse(savedDetails);
          setDeliveryLocation((prev) => ({
            ...(prev || {}),
            ...parsed,
            deliveryDays: parsed.deliveryDays || "24 hrs",
          }));
        } else if (savedPin) {
          setDeliveryLocation({
            pincode: savedPin,
            city: savedCity || "",
            deliveryDays: "24 hrs",
          });
        } else if (userLocation) {
          // If passed as prop e.g. "Mumbai: 400095"
          const parts = userLocation.split(/[:\s-]+/);
          setDeliveryLocation({
            city: parts[0] || "",
            pincode: parts[1] || "",
            deliveryDays: "24 hrs",
          });
        } else {
          setDeliveryLocation(null);
        }
      } catch (e) {
        console.log("Error loading header location:", e);
      }
    };

    fetchSavedLocation();
  }, [userLocation]);

  const handleLogoPress = () => {
    pushPromoClick({
      creative_name: "Logo header",
      promo_id: "lucira_logo",
      promo_name: "Lucira Logo",
      location_id: home ? "homepage" : "inner pages",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    router.push("/");
  };

  const handleWishlistPress = () => {
    pushPromoClick({
      creative_name: "Wishlist icon header",
      promo_id: "header_wishlist",
      promo_name: "Wishlist Header CTA",
      location_id: home ? "homepage" : "inner pages",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    if (!authRef.current.token) {
      loginSheetRef.current?.open("login", () => router.navigate("/wishlist"));
    } else {
      router.navigate("/wishlist");
    }
  };

  const handleCartPress = () => {
    pushPromoClick({
      creative_name: "Cart icon header",
      promo_id: "header_cart",
      promo_name: "Cart Header CTA",
      location_id: home ? "homepage" : "inner pages",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    router.navigate("/checkout/cart");
  };

  const handleSearchPress = () => {
    pushPromoClick({
      creative_name: "Search Bar clicked",
      promo_id: "header_search",
      promo_name: "Search Header CTA",
      location_id: home ? "homepage" : "inner pages",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    if (onSearchPress) onSearchPress();
  };

  const handleOpenDeliverySheet = () => {
    pushPromoClick({
      creative_name: "Delivery Location header",
      promo_id: "header_delivery_location",
      promo_name: "Delivery Location Selector",
      location_id: home ? "homepage" : "inner pages",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    deliveryLocationSheetRef.current?.present();
  };

  return (
    <>
      {home ? (
        <View style={[styles.container, styles.homeContainerStyle]}>
          <Animated.View
            style={[
              styles.homeAnimatedWrap,
              {
                opacity: headerOpacity,
                transform: [{ translateY: headerTranslateY }],
              },
            ]}
          >
            {/* LEFT SECTION */}
            <View style={styles.left}>
              <View style={styles.homeBrandLocationWrap}>
                {/* Brand Logo Icon (SVG) */}
                <Pressable
                  onPress={handleLogoPress}
                  style={styles.brandLogoTouch}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <LuciraBrandLogo width={24} height={44} color="#FFFFFF" />
                </Pressable>

                {/* Vertical Elegant Gold Divider */}
                <View style={styles.headerVerticalLine} />

                {/* Dynamic Delivery & Pincode Selector */}
                <TouchableOpacity
                  onPress={handleOpenDeliverySheet}
                  style={styles.deliverySelectorBtn}
                  activeOpacity={0.7}
                  hitSlop={{ top: 6, bottom: 6, left: 4, right: 8 }}
                >
                  <View style={styles.deliveryBadgeRow}>
                    <LightningIcon width={11} height={11} color="#E8C48A" />
                    <Text
                      style={styles.deliveryBadgeText}
                      numberOfLines={1}
                      allowFontScaling={false}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                      textBreakStrategy="simple"
                    >
                      {deliveryLocation?.pincode
                        ? `Delivery in ${deliveryLocation?.deliveryDays || "24 hrs"}`
                        : "Select delivery location"}
                    </Text>
                  </View>
                  <View style={styles.locationPincodeRow}>
                    {deliveryLocation?.pincode ? (
                      <>
                        <Text
                          style={styles.locationCityText}
                          numberOfLines={1}
                          ellipsizeMode="tail"
                          allowFontScaling={false}
                          textBreakStrategy="simple"
                        >
                          {deliveryLocation.city ? `${deliveryLocation.city}, ` : ""}
                        </Text>
                        <Text
                          style={styles.locationPincodeText}
                          numberOfLines={1}
                          allowFontScaling={false}
                          textBreakStrategy="simple"
                        >
                          {deliveryLocation.pincode + "\u00A0"}
                        </Text>
                      </>
                    ) : (
                      <Text
                        style={styles.locationDefaultText}
                        numberOfLines={1}
                        allowFontScaling={false}
                        adjustsFontSizeToFit
                        minimumFontScale={0.85}
                        textBreakStrategy="simple"
                      >
                        Select pincode{"\u00A0"}
                      </Text>
                    )}
                    <ChevronDownIcon width={12} height={12} color="#FFFFFF" strokeWidth={2.4} />
                  </View>
                </TouchableOpacity>
              </View>
            </View>

            {/* RIGHT SECTION: WISHLIST & CART BAG */}
            <View style={styles.right}>
              {showWishlist && (
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={handleWishlistPress}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  activeOpacity={0.75}
                >
                  <WishlistHeartIcon width={23} height={23} color="#FFFFFF" />
                  {wishlistCount > 0 && (
                    <View style={styles.wishlistBadge}>
                      <Text style={styles.badgeText}>{wishlistCount}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              )}

              {showCart && (
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={handleCartPress}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  activeOpacity={0.75}
                >
                  <ShoppingBagIcon width={23} height={23} color="#FFFFFF" />
                  {totalQty > 0 && (
                    <View style={styles.cartBadge}>
                      <Text style={[styles.badgeText, { color: "#270F05" }]}>{totalQty}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              )}
            </View>
          </Animated.View>
        </View>
      ) : (
        <View
          style={[
            styles.container,
            isListing && styles.listingContainer,
            isCheckout && styles.checkoutContainer,
          ]}
        >
          {/* LEFT SECTION */}
          <View style={styles.left}>
            {(showBack || isCheckout) && (
              <TouchableOpacity
                onPress={onBackPress || (() => router.back())}
                style={styles.checkoutBackBtn}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                activeOpacity={0.7}
                accessibilityLabel="Go back"
              >
                <Ionicons name="arrow-back" size={24} color="#270F05" />
              </TouchableOpacity>
            )}

            {isCheckout && (
              <View style={[styles.titleBlock, styles.listingTitleBlock]}>
                <Text style={styles.checkoutTitle} numberOfLines={1} ellipsizeMode="tail">
                  {title}
                </Text>
              </View>
            )}

            {/* NON-HOME / INNER SCREENS */}
            {(isListing || isPDP || isAddress || showMenu) && (
              <View style={[styles.row, isListing && styles.listingRow]}>
                {showMenu ? (
                  <TouchableOpacity onPress={onMenuPress} style={styles.checkoutBackBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                    <Ionicons name="menu" size={24} color="#270F05" />
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    onPress={onBackPress || (() => router.back())}
                    style={styles.checkoutBackBtn}
                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    activeOpacity={0.7}
                    accessibilityLabel="Go back"
                  >
                    <Ionicons name="arrow-back" size={24} color="#270F05" />
                  </TouchableOpacity>
                )}

                <View
                  style={[
                    styles.titleBlock,
                    isListing && styles.listingTitleBlock,
                    centerTitle && { alignItems: "center", marginRight: 36 },
                  ]}
                >
                  {isListing && typeof title === "string" ? (() => {
                    const match = title.match(/^(.*?)\s*\(([\d,]+)\)$/);
                    if (match) {
                      const rawCount = Number(String(match[2]).replace(/,/g, ""));
                      const unit = rawCount === 1 ? "design" : "designs";
                      return (
                        <View style={styles.listingTitleStack}>
                          <Text
                            style={[styles.listingTitleText, titleStyle]}
                            numberOfLines={1}
                            ellipsizeMode="tail"
                          >
                            {match[1]}
                          </Text>
                          <Text style={styles.listingCountSubtext} numberOfLines={1} allowFontScaling={false}>
                            {match[2]} {unit}
                          </Text>
                        </View>
                      );
                    }
                    return (
                      <Text
                        style={[styles.listingTitleText, titleStyle]}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {title}
                      </Text>
                    );
                  })() : (
                    <Text
                      style={[
                        styles.titleText,
                        isListing && styles.listingTitleText,
                        titleStyle,
                      ]}
                      numberOfLines={1}
                      ellipsizeMode="tail"
                    >
                      {title}
                    </Text>
                  )}
                  {userLocation && (
                    <Text style={styles.locationText} numberOfLines={1}>
                      {userLocation}
                    </Text>
                  )}
                </View>
              </View>
            )}

            {isCart && !showMenu && (
              <View style={styles.row}>
                <TouchableOpacity
                  onPress={onBackPress || (() => router.back())}
                  style={styles.checkoutBackBtn}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  activeOpacity={0.7}
                  accessibilityLabel="Go back"
                >
                  <Ionicons name="arrow-back" size={24} color="#270F05" />
                </TouchableOpacity>
                <View
                  style={[
                    styles.titleBlock,
                    centerTitle && { alignItems: "center", marginRight: 36 },
                  ]}
                >
                  {typeof title === "string" ? (
                    <Text style={[styles.titleText, titleStyle]} numberOfLines={1}>
                      {title}
                    </Text>
                  ) : (
                    title
                  )}
                </View>
              </View>
            )}
          </View>

          {/* RIGHT SECTION: WISHLIST & CART BAG */}
          <View style={[styles.right, isCheckout && styles.checkoutRight]}>
            {isCheckout ? (
              <Text style={styles.stepText}>{step}</Text>
            ) : (
              <>
                {showSearch && (
                  <TouchableOpacity style={styles.actionBtn} onPress={handleSearchPress} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                    {isListing ? (
                      <SearchIcon width={22} height={22} color="#270F05" />
                    ) : (
                      <Ionicons name="search-outline" size={22} color={COLORS.textPrimary} />
                    )}
                  </TouchableOpacity>
                )}

                {showShare && (
                  <TouchableOpacity style={styles.actionBtn}>
                    <Ionicons name="share-social-outline" size={22} color={COLORS.textPrimary} />
                  </TouchableOpacity>
                )}

                {showWishlist && (
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={handleWishlistPress}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    activeOpacity={0.75}
                  >
                    <WishlistHeartIcon width={23} height={23} color={isListing ? "#270F05" : "#111111"} />
                    {wishlistCount > 0 && (
                      <View style={[styles.wishlistBadge, isListing ? { borderColor: "#FFFFFF" } : (!isListing && styles.innerPageBadge)]}>
                        <Text style={styles.badgeText}>{wishlistCount}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                )}

                {showWhatsapp && (
                  <TouchableOpacity style={styles.actionBtn} onPress={() => {}}>
                    <Ionicons name="logo-whatsapp" size={23} color={COLORS.whatsapp} />
                  </TouchableOpacity>
                )}

                {showCart && (
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={handleCartPress}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    activeOpacity={0.75}
                  >
                    <ShoppingBagIcon width={23} height={23} color={isListing ? "#270F05" : "#111111"} />
                    {totalQty > 0 && (
                      <View style={[styles.cartBadge, isListing ? { borderColor: "#FFFFFF" } : (!isListing && styles.innerPageBadge)]}>
                        <Text style={[styles.badgeText, { color: "#270F05" }]}>{totalQty}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        </View>
      )}

      {/* In-header search (for subpages if enabled) */}
      {home && showHomeSearch && (
        <View style={styles.homeContainer}>
          <View style={styles.searchBox}>
            <TextInput
              placeholder='Search “Solitaire rings”, “Gold necklaces”...'
              placeholderTextColor={COLORS.textMuted}
              style={styles.searchInput}
              returnKeyType="search"
            />
            <TouchableOpacity onPress={onSearchPress} style={{ marginLeft: 8 }}>
              <Ionicons name="search-outline" size={20} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>
          <View style={styles.searchBorder} />
        </View>
      )}

      {/* Dynamic Delivery Address & Pincode Bottom Sheet (GIVA Style) */}
      <DeliveryLocationSheet
        ref={deliveryLocationSheetRef}
        initialPincode={deliveryLocation?.pincode || ""}
        initialCity={deliveryLocation?.city || ""}
        onLocationSelect={(loc) => {
          if (loc?.pincode) {
            setDeliveryLocation({
              ...loc,
              deliveryDays: loc?.days || "24 hrs",
            });
          } else {
            setDeliveryLocation(null);
            AsyncStorage.removeItem("@user_pincode").catch(() => {});
            AsyncStorage.removeItem("@user_delivery_city").catch(() => {});
            AsyncStorage.removeItem("@user_location_details").catch(() => {});
          }
        }}
        onLoginPress={() => {
          loginSheetRef.current?.open("login");
        }}
      />

      <LoginBottomSheet ref={loginSheetRef} onSuccess={handleWishlistPress} />
    </>
  );
}

const styles = StyleSheet.create({
  listingContainer: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EFE5DE",
    paddingTop: Platform.OS === "android" ? 10 : 8,
    paddingBottom: 14,
    paddingLeft: 16,
    paddingRight: 8,
  },
  container: {
    paddingTop: Platform.OS === "android" ? 10 : 8,
    paddingBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EFE5DE",
  },
  checkoutBackBtn: {
    paddingRight: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  homeContainerStyle: {
    minHeight: 56,
    paddingTop: 4,
    paddingBottom: 2,
    paddingLeft: 16,
    paddingRight: 6,
    borderBottomWidth: 0,
    backgroundColor: "#270F05",
    gap: 12,
  },
  homeAnimatedWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
  },
  left: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  right: {
    flexDirection: "row",
    alignItems: "center",
    gap: 0,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  listingRow: {
    gap: 8,
    alignItems: "center",
  },
  listingBackIcon: {
    width: 36,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  listingTitleBlock: {
    justifyContent: "center",
    flex: 1,
    minWidth: 0,
    paddingRight: 4,
  },
  // Home Top Row Layout (Festive Light Gold)
  homeBrandLocationWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
    minWidth: 0,
  },
  brandLogoTouch: {
    width: 24,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
    ...Platform.select({
      web: {
        outlineStyle: "none",
        userSelect: "none",
      },
    }),
  },
  headerVerticalLine: {
    width: 1,
    height: 30,
    backgroundColor: "rgba(232, 196, 138, 0.4)",
  },
  deliverySelectorBtn: {
    justifyContent: "center",
    alignItems: "flex-start",
    gap: 2,
    flex: 1,
    minWidth: 0,
    ...Platform.select({
      web: {
        outlineStyle: "none",
        userSelect: "none",
      },
    }),
  },
  deliveryBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    width: "100%",
    maxWidth: "100%",
  },
  deliveryBadgeText: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
    color: "#E8C48A",
    includeFontPadding: false,
    lineHeight: 15,
    flex: 1,
    paddingRight: 6,
  },
  locationPincodeRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    maxWidth: "100%",
  },
  locationCityPincodeText: {
    fontFamily: "Figtree",
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF",
    includeFontPadding: false,
    lineHeight: 20,
    flexShrink: 1,
  },
  locationCityText: {
    fontFamily: "Figtree",
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF",
    includeFontPadding: false,
    lineHeight: 20,
    flexShrink: 1,
    paddingRight: 4,
  },
  locationDefaultText: {
    fontFamily: "Figtree",
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF",
    includeFontPadding: false,
    lineHeight: 20,
    flexShrink: 0,
    paddingRight: 4,
  },
  locationPincodeText: {
    fontFamily: "Figtree",
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF",
    includeFontPadding: false,
    lineHeight: 20,
    flexShrink: 0,
    paddingRight: 2,
    marginRight: 2,
  },
  deliverToPrefix: {
    fontFamily: "Figtree",
    fontSize: 10.5,
    fontWeight: "400",
    color: "#4B5563",
  },
  deliverToDetail: {
    fontFamily: "Figtree",
    fontSize: 10.5,
    fontWeight: "500",
    color: "#000000",
  },
  chevronIcon: {
    marginLeft: 1,
  },
  titleBlock: {
    justifyContent: "center",
    flex: 1,
  },
  icon: {
    width: 36,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
    ...Platform.select({
      web: {
        outlineStyle: "none",
      },
    }),
  },
  actionBtn: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
    ...Platform.select({
      web: {
        outlineStyle: "none",
      },
    }),
  },
  // Exact Festive Light Gold Badges
  wishlistBadge: {
    position: "absolute",
    top: 4,
    right: 2,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: "#F83E50",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#270F05",
  },
  cartBadge: {
    position: "absolute",
    top: 4,
    right: 1,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: "#E8C48A",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#270F05",
  },
  innerPageBadge: {
    borderWidth: 0,
  },
  badgeText: {
    fontFamily: "Figtree",
    fontSize: 10,
    fontWeight: "600",
    color: "#FFFFFF",
    textAlign: "center",
    includeFontPadding: false,
    lineHeight: 12,
  },
  titleText: {
    ...CART_TYPE.pageTitle,
  },
  listingTitleStack: {
    justifyContent: "center",
    maxWidth: "100%",
  },
  listingTitleText: {
    ...CART_TYPE.pageTitle,
    flexShrink: 1,
    lineHeight: 20,
  },
  listingCountSubtext: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    lineHeight: 14,
    fontWeight: "400",
    color: "#8A7A75",
    letterSpacing: 0.2,
    marginTop: 3,
    fontVariant: ["tabular-nums"],
  },
  locationText: {
    ...TYPOGRAPHY.body,
    color: COLORS.textMuted,
  },
  homeContainer: {
    paddingBottom: 10,
    backgroundColor: COLORS.background,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 42,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    width: "90%",
    marginHorizontal: "auto",
  },
  searchInput: {
    ...TYPOGRAPHY.bodySmall,
    flex: 1,
    color: COLORS.textPrimary,
  },
  searchBorder: {
    marginTop: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  /* Checkout Header */
  checkoutContainer: {
    justifyContent: "space-between",
  },
  checkoutTitle: {
    ...CART_TYPE.pageTitle,
    marginLeft: 8,
  },
  checkoutRight: {
    justifyContent: "flex-end",
    paddingRight: 4,
  },
  stepText: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    fontWeight: "600",
    color: COLORS.gray500,
  },
});
