import React, { useState, useEffect, useRef, useCallback } from "react";
import { Platform, View, Text, StyleSheet, Pressable, Linking, ScrollView, ActivityIndicator, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { COLORS, SIZES } from "@/constants/colors";
import { router } from "expo-router";
import Toast from "react-native-toast-message";
import { API_BASE_URL } from "@/lib/api";
import { pushPromoClick, trackStoreDesignClicked, trackBookAppointmentClicked } from "@/lib/analytics";
import { getWhatsAppUrl } from "@/utils/whatsapp";
import Animated, { Easing, Extrapolation, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Carousel from "react-native-reanimated-carousel";
import { fetchStorePages, withStorePage } from "@/lib/storePages";

// Tab / dot tap: crossfade duration (finger swipes still slide).
const TAB_FADE_MS = 260;

// Carousel pan config at module level (stable identity): reanimated-carousel rebuilds its pan
// gesture whenever this callback changes, and a rebuild mid-drag cancels the swipe.
const configureStorePan = (gesture) => {
  gesture.activeOffsetX([-15, 15]).failOffsetY([-15, 15]);
};

// One store photo slide. Same motion as the home HeroSlider: the photo drifts (parallax)
// and zooms slightly while moving, and off-centre slides are dimmed.
function StoreSlide({ store, cardWidth, cardHeight, animationValue }) {
  const isOpen = isStoreOpenIST(store);

  const innerParallaxStyle = useAnimatedStyle(() => {
    const v = animationValue ? animationValue.value : 0;
    return {
      transform: [
        { translateX: interpolate(v, [-1, 0, 1], [cardWidth * 0.25, 0, -cardWidth * 0.25], Extrapolation.CLAMP) },
        { scale: interpolate(v, [-1, 0, 1], [1.08, 1, 1.08], Extrapolation.CLAMP) },
      ],
    };
  });

  const dimOverlayStyle = useAnimatedStyle(() => {
    const v = animationValue ? animationValue.value : 0;
    return { opacity: interpolate(v, [-1, 0, 1], [0.22, 0, 0.22], Extrapolation.CLAMP) };
  });

  return (
    <View style={[styles.slideSlot, { height: cardHeight }]}>
      <View style={[styles.heroCard, { width: cardWidth, height: cardHeight }]}>
        <Animated.View style={[{ width: cardWidth, height: cardHeight }, innerParallaxStyle]}>
          <Image
            source={{ uri: store.image }}
            style={styles.heroImage}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={0}
            blurRadius={store.openingSoon ? 18 : 0}
          />
        </Animated.View>

        {/* Website parity: stores not open yet show a blurred photo + "Opening Soon" */}
        {store.openingSoon && (
          <View pointerEvents="none" style={styles.openingSoonOverlay}>
            <View style={styles.openingSoonPill}>
              <Text style={styles.openingSoonText}>Opening Soon</Text>
            </View>
          </View>
        )}

        {/* Top Badges: Open Status & Rating */}
        <View style={styles.heroTopRow}>
          {store.openingSoon ? <View /> : (
            <View style={styles.glassBadge}>
              <View style={[styles.statusDot, { backgroundColor: isOpen ? "#22C55E" : "#EF4444" }]} />
              <Text style={styles.statusText}>
                {store.status === "temporarily_closed" ? "Temporarily Closed" : isOpen ? "Open Now" : "Closed"}
              </Text>
            </View>
          )}

          {store.rating ? (
            <View style={styles.glassBadge}>
              <MaterialCommunityIcons name="star" size={13} color="#F59E0B" />
              <Text style={styles.ratingText}>{store.rating}</Text>
            </View>
          ) : null}
        </View>

        {/* Bottom Gradient Scrim Directly Wrapping Text */}
        <LinearGradient
          colors={["transparent", "rgba(0, 0, 0, 0.45)", "rgba(0, 0, 0, 0.95)"]}
          locations={[0, 0.35, 1]}
          style={styles.heroBottomScrim}
        >
          <Text style={styles.storeName} numberOfLines={1}>{store.name}</Text>
          <View style={styles.hoursRow}>
            <Feather name="clock" size={13} color="#FFFFFF" />
            <Text style={styles.hoursText} numberOfLines={1}>{formatTimings(store)}</Text>
          </View>
        </LinearGradient>

        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dimOverlay, dimOverlayStyle]} />
      </View>
    </View>
  );
}

// Same animated pill dot as the home HeroSlider: active stretches to 20px, others fade to 25%.
function StoreDot({ isActive, onPress }) {
  const animatedDotStyle = useAnimatedStyle(() => ({
    width: withTiming(isActive ? 20 : 4, { duration: 280, easing: Easing.out(Easing.cubic) }),
    opacity: withTiming(isActive ? 1 : 0.25, { duration: 280, easing: Easing.out(Easing.cubic) }),
  }), [isActive]);

  return (
    <Pressable onPress={onPress} hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }} style={styles.dotPressable}>
      <Animated.View style={[styles.dot, animatedDotStyle]} />
    </Pressable>
  );
}

const DEFAULT_STORE_HOURS = { open: "10:30", close: "21:30" };

function isStoreOpenIST(store) {
  if (store?.status === "temporarily_closed" || store?.openingSoon) return false;

  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const indiaNow = new Date(utc + 3600000 * 5.5);

  const day = indiaNow.getDay();
  const isWeekend = day === 0 || day === 6;

  // Match formatTimings() default ("10:30 AM – 9:30 PM · Daily") when storeHours is unset in Dashboard
  const hours =
    (isWeekend ? store?.storeHours?.weekend : store?.storeHours?.weekday) ||
    store?.storeHours?.weekday ||
    DEFAULT_STORE_HOURS;
  if (!hours?.open || !hours?.close) return false;

  const [openHour, openMinute] = String(hours.open).split(":").map(Number);
  const [closeHour, closeMinute] = String(hours.close).split(":").map(Number);
  if (![openHour, openMinute, closeHour, closeMinute].every(Number.isFinite)) return false;

  const currentMinutes = indiaNow.getHours() * 60 + indiaNow.getMinutes();
  const openMinutes = openHour * 60 + openMinute;
  const closeMinutes = closeHour * 60 + closeMinute;

  if (closeMinutes < openMinutes) {
    return currentMinutes >= openMinutes || currentMinutes <= closeMinutes;
  }
  return currentMinutes >= openMinutes && currentMinutes <= closeMinutes;
}

function formatTimings(store) {
  if (!store?.storeHours?.weekday || !store?.storeHours?.weekend) return "10:30 AM – 9:30 PM · Daily";

  const { weekday, weekend } = store.storeHours;

  const formatTime = (time) => {
    if (!time) return "";
    let [h, m] = time.split(":").map(Number);
    const ampm = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return `${h}:${m.toString().padStart(2, "0")} ${ampm}`;
  };

  const same = weekday.open === weekend.open && weekday.close === weekend.close;
  if (same) {
    return `${formatTime(weekday.open)} – ${formatTime(weekday.close)} · Mon–Sun`;
  }

  return `Mon–Fri: ${formatTime(weekday.open)} – ${formatTime(weekday.close)} | Sat–Sun: ${formatTime(weekend.open)} – ${formatTime(weekend.close)}`;
}

export default function StoreLocatorSection() {
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const { width: windowWidth } = useWindowDimensions();

  // ── Swipeable store cards (reanimated-carousel, configured like the home HeroSlider) ──
  // Width of the padded body; until measured, estimate from the container (96% - 2×10 padding).
  const [bodyWidth, setBodyWidth] = useState(Math.round(windowWidth * 0.96) - 20);
  const SLIDE_GAP = 14;
  const cardWidth = Math.max(200, bodyWidth);
  const cardHeight = Math.round(cardWidth * 10 / 16);
  const itemStride = cardWidth + SLIDE_GAP;
  const carouselRef = useRef(null);
  const tabsRef = useRef(null);
  const tabLayouts = useRef({});

  const scrollCarouselTo = useCallback((index) => {
    carouselRef.current?.scrollTo({ index, animated: true });
  }, []);

  // Keep the active city pill in view
  useEffect(() => {
    const l = tabLayouts.current[activeIndex];
    if (l) tabsRef.current?.scrollTo({ x: Math.max(0, l.x - 24), animated: true });
  }, [activeIndex]);

  useEffect(() => {
    async function fetchStores() {
      try {
        const [res, storePages] = await Promise.all([
          fetch(`${API_BASE_URL}/api/stores`),
          fetchStorePages(),
        ]);
        const data = await res.json();
        if (data.success && data.stores) {
          const safeParse = (val, fallback) => {
            if (!val) return fallback;
            if (typeof val === "string") {
              // JSON.parse only: never run API data as code (the API returns objects today)
              try {
                return JSON.parse(val);
              } catch (e) {
                return fallback;
              }
            }
            return val;
          };

          const filteredStores = data.stores.filter(
            (store) =>
              store.type !== "head_office" &&
              store.name !== "Divinecarat Lifestyles Pvt Ltd"
          );
          const formattedStores = filteredStores
            .map((store) => ({
              ...store,
              city: (store.city || "").trim(),
              name: store.displayName || store.name,
              rating: store.rating || null,
              image: store.image,
              storeHours: safeParse(store.storeHours, null),
              mapLink: store.mapLink,
              callLink: store.callLink,
              designLink: store.designLink,
              appointmentLink: store.appointmentLink,
              facilities: safeParse(store.facilities, []),
              services: safeParse(store.services, []),
              address: store.address,
              openingSoon: store.status === "opening_soon" || Boolean(store.openingSoon),
            }))
            .map((store) => withStorePage(store, storePages, "homepage"))
            .sort((a, b) => {
              const orderDiff = Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0);
              if (orderDiff !== 0) return orderDiff;
              return (a.name || "").localeCompare(b.name || "");
            });

          setStores(formattedStores);
        }
      } catch (error) {
        console.error("Error fetching stores:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchStores();
  }, []);

  const handleLink = async (url) => {
    if (!url) return;
    try {
      if (url.startsWith("/")) {
        router.push(url);
      } else if (url.startsWith("whatsapp://") || url.includes("wa.me") || url.includes("api.whatsapp.com")) {
        try {
          await Linking.openURL(url);
        } catch (err) {
          Toast.show({
            type: "error",
            text1: "Error",
            text2: "WhatsApp could not be opened",
            position: "bottom",
          });
        }
      } else {
        await Linking.openURL(url);
      }
    } catch (e) {
      console.log("Failed to open link:", e);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { minHeight: 280, justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!stores || stores.length === 0) return null;

  const activeStore = stores[activeIndex] || stores[0];

  return (
    <View style={styles.container}>
      <View style={styles.headerWrap}>
        <Text role="heading" aria-level={2} style={styles.title}>
          Visit Lucira Store
        </Text>
      </View>

      {/* Editorial Boutique Showcase */}
      <View
        style={styles.bodyWrap}
        onLayout={(e) => {
          // bodyWrap has 10px side padding; the carousel spans the inner width
          const w = Math.round(e.nativeEvent.layout.width) - 20;
          if (w > 0 && w !== bodyWidth) setBodyWidth(w);
        }}
      >
        {/* Swipeable boutique photo cards — swipe slides, tapping a city tab fades */}
        <View style={{ position: "relative" }}>
        <Carousel
          ref={carouselRef}
          loop={stores.length > 1}
          autoPlay={stores.length > 1}
          autoPlayInterval={3000}
          scrollAnimationDuration={350}
          width={itemStride}
          height={cardHeight}
          style={{ width: cardWidth, height: cardHeight, justifyContent: "center", alignItems: "center" }}
          data={stores}
          defaultIndex={0}
          onSnapToItem={(index) => setActiveIndex(index)}
          onConfigurePanGesture={configureStorePan}
          onProgressChange={(_, absoluteProgress) => {
            if (stores.length > 0 && Number.isFinite(absoluteProgress)) {
              const nextIndex = Math.min(stores.length - 1, Math.max(0, Math.round(absoluteProgress)));
              setActiveIndex((prev) => (prev === nextIndex ? prev : nextIndex));
            }
          }}
          renderItem={({ item: store, animationValue }) => (
            <StoreSlide
              store={store}
              cardWidth={cardWidth}
              cardHeight={cardHeight}
              animationValue={animationValue}
            />
          )}
        />
        </View>

        {/* Position dots */}
        {stores.length > 1 && (
          <View style={styles.dotsRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {stores.map((_, i) => (
              <StoreDot
                key={i}
                isActive={i === activeIndex}
                onPress={() => {
                  setActiveIndex(i);
                  scrollCarouselTo(i);
                }}
              />
            ))}
          </View>
        )}

        {/* Signature Services Strip */}
        {Array.isArray(activeStore.services) && activeStore.services.length > 0 && (
          <View style={styles.servicesStrip}>
            {activeStore.services.map((service, idx) => (
              <View key={service.title || idx} style={styles.serviceItem}>
                {service.icon ? (
                  <Image source={{ uri: service.icon }} style={styles.serviceIcon} contentFit="contain" />
                ) : (
                  <Feather name="award" size={20} color="#5A413F" />
                )}
                <Text style={styles.serviceTitle} numberOfLines={2}>
                  {service.title}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Facilities Tags */}
        {Array.isArray(activeStore.facilities) && activeStore.facilities.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.facilitiesScroll}
          >
            {activeStore.facilities.map((fac, idx) => (
              <View key={fac || idx} style={styles.facilityTag}>
                <Feather name="check" size={12} color="#5A413F" />
                <Text style={styles.facilityText}>{fac}</Text>
              </View>
            ))}
          </ScrollView>
        )}

        {/* Address Card with Direct Navigation Icons */}
        <View style={styles.addressCard}>
          <View style={styles.addressLeft}>
            <Feather name="map-pin" size={16} color="#5A413F" style={{ marginTop: 2 }} />
            <Text style={styles.addressText}>{activeStore.address}</Text>
          </View>

          <View style={styles.quickActions}>
            {!!activeStore.mapLink && (
              <Pressable
                style={({ pressed }) => [styles.quickCircleBtn, pressed && { opacity: 0.8 }]}
                onPress={() => {
                  pushPromoClick({
                    creative_name: "Store Locator Direct Me",
                    promo_id: String(activeStore.city || activeStore.name || "direct_me"),
                    promo_name: `Direct Me - ${activeStore.city || activeStore.name}`,
                    location_id: "homepage",
                    source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                  });
                  handleLink(activeStore.mapLink);
                }}
                accessibilityLabel="Get Directions"
              >
                <Feather name="navigation" size={16} color="#5A413F" />
              </Pressable>
            )}

            {!!activeStore.callLink && (
              <Pressable
                style={({ pressed }) => [styles.quickCircleBtn, pressed && { opacity: 0.8 }]}
                onPress={() => {
                  pushPromoClick({
                    creative_name: "Store Locator Call Us",
                    promo_id: String(activeStore.city || activeStore.name || "call_us"),
                    promo_name: `Call Us - ${activeStore.city || activeStore.name}`,
                    location_id: "homepage",
                    source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                  });
                  handleLink(activeStore.callLink);
                }}
                accessibilityLabel="Call Store"
              >
                <Feather name="phone" size={16} color="#5A413F" />
              </Pressable>
            )}
          </View>
        </View>

        {/* Action CTAs */}
        <View style={styles.ctaRow}>
          {activeStore.designLink && (
            <Pressable
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] },
              ]}
              onPress={() => {
                pushPromoClick({
                  creative_name: "Store Locator View Available Designs",
                  promo_id: String(activeStore.city || activeStore.name || "view_designs"),
                  promo_name: `View Designs - ${activeStore.city || activeStore.name}`,
                  location_id: "homepage",
                  source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                });
                trackStoreDesignClicked(activeStore.name || "");
                handleLink(activeStore.designLink);
              }}
            >
              <Text style={styles.secondaryBtnText} numberOfLines={1}>
                {activeStore.productCount ? `View ${activeStore.productCount} Designs` : "View Designs"}
              </Text>
            </Pressable>
          )}

          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
            ]}
            onPress={() => {
              const storeName = activeStore.name || activeStore.city || "Lucira";
              pushPromoClick({
                creative_name: "Store Locator Book Appointment WhatsApp",
                promo_id: String(storeName),
                promo_name: `Book Appointment - ${storeName}`,
                location_id: "homepage",
                source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
              });
              trackBookAppointmentClicked();
              const url = activeStore.appointmentLink || getWhatsAppUrl(`Hi, I would like to book an appointment at the ${storeName}`);
              handleLink(url);
            }}
          >
            <Feather name="calendar" size={15} color="#FFFFFF" />
            <Text style={styles.primaryBtnText} numberOfLines={1}>
              Book Appointment
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "96%",
    alignSelf: "center",
    borderRadius: 24,
    overflow: "hidden",
    marginVertical: 16,
    paddingVertical: 30,
    backgroundColor: "#FAF6F4",
  },
  headerWrap: {
    paddingHorizontal: 10,
    alignItems: "center",
    marginBottom: 18,
  },
  title: {
    fontFamily: SIZES.headingFont,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: SIZES.sectionWeight,
    color: "#270F05",
    textAlign: "center",
    textTransform: "capitalize",
    marginBottom: 0,
  },
  tabsWrapper: {
    marginBottom: 18,
  },
  tabsContainer: {
    paddingHorizontal: 10,
    gap: 10,
  },
  tabPill: {
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 9999,
    alignItems: "center",
    justifyContent: "center",
  },
  tabPillActive: {
    backgroundColor: "#5A413F",
  },
  tabPillInactive: {
    backgroundColor: "#FFFFFF",
  },
  tabPillText: {
    fontFamily: "Figtree",
    fontSize: 13.5,
  },
  tabPillTextActive: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  tabPillTextInactive: {
    color: "#5A413F",
    fontWeight: "500",
  },
  bodyWrap: {
    paddingHorizontal: 10,
    gap: 12,
  },
  // Carousel slot + dim overlay, as in HeroSlider
  slideSlot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  dimOverlay: {
    backgroundColor: "#000000",
  },
  // Website OpeningSoonOverlay: centred frosted pill over the blurred photo
  openingSoonOverlay: {
    // Explicit fill: RN 0.88 native no longer exports StyleSheet.absoluteFillObject.
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 3,
  },
  openingSoonPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.6)",
    backgroundColor: "rgba(255,255,255,0.75)",
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  openingSoonText: {
    fontFamily: "Figtree",
    fontWeight: "600",
    fontSize: 12,
    letterSpacing: 0.7,
    textTransform: "uppercase",
    color: "#5A413F",
  },
  // Matches HeroSlider pagination
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    marginTop: 0,
    height: 12,
  },
  dotPressable: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
  },
  dot: {
    height: 4,
    borderRadius: 9999,
    backgroundColor: "rgb(90, 65, 63)",
  },
  heroCard: {
    aspectRatio: 16 / 10,
    borderRadius: 20,
    overflow: "hidden",
    position: "relative",
    backgroundColor: "#EFE6E2",
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  heroTopRow: {
    position: "absolute",
    top: 12,
    left: 12,
    right: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    zIndex: 4,
  },
  glassBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(0, 0, 0, 0.52)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9999,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusText: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  ratingText: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  heroBottomScrim: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 54,
    justifyContent: "flex-end",
    zIndex: 3,
  },
  storeName: {
    fontFamily: SIZES.headingFont,
    fontSize: 21,
    lineHeight: 27,
    fontWeight: SIZES.sectionWeight,
    color: "#FFFFFF",
    letterSpacing: 0.3,
    textShadowColor: "rgba(0, 0, 0, 0.75)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  hoursRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  hoursText: {
    fontFamily: "Figtree",
    fontSize: 12,
    color: "#FFFFFF",
    flex: 1,
    textShadowColor: "rgba(0, 0, 0, 0.75)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  servicesStrip: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  serviceItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  serviceIcon: {
    width: 28,
    height: 28,
    marginBottom: 6,
  },
  serviceTitle: {
    fontFamily: "Figtree",
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "500",
    color: "#270F05",
    textAlign: "center",
  },
  facilitiesScroll: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 2,
  },
  facilityTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9999,
  },
  facilityText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "500",
    color: "#4A3B39",
  },
  addressCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 12,
    gap: 12,
  },
  addressLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  addressText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    lineHeight: 18.5,
    color: "#3F3F46",
    flex: 1,
  },
  quickActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  quickCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FAF6F4",
    alignItems: "center",
    justifyContent: "center",
  },
  ctaRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  secondaryBtn: {
    flex: 1,
    height: 46,
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  secondaryBtnText: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "600",
    color: "#5A413F",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  primaryBtn: {
    flex: 1.4,
    height: 46,
    backgroundColor: "#5A413F",
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
  },
  primaryBtnText: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "600",
    color: "#FFFFFF",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
});
