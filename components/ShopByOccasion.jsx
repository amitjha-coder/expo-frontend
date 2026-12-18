import React, { useRef } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { SIZES } from "@/constants/colors";
import Carousel from "react-native-reanimated-carousel";
import { useQuery } from "@tanstack/react-query";
import { fetchHomeComponent, API_BASE_URL } from "@/lib/api";
import Shimmer from "@/components/Shimmer";
import { pushPromoClick } from "@/lib/analytics";

const FALLBACK_OCCASIONS = [
  {
    id: "1784475665331",
    name: "Engagement",
    href: "category/engagement-rings",
    image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Homepage_Occasion_1.jpg",
    subtitle: "Find the perfect ring for a perfect moment.",
  },
  {
    id: "1784475665515",
    name: "Wedding",
    href: "category/wedding-rings",
    image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Homepage_Occasion_2.jpg",
    subtitle: "Bands that symbolize your eternal vow.",
  },
  {
    id: "1784475665723",
    name: "Anniversary",
    href: "category/anniversary-gifts",
    image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Homepage_Occasion_3.jpg",
    subtitle: "Celebrate another beautiful year together.",
  },
  {
    id: "1784475665930",
    name: "Valentine's",
    href: "category/valentines-gifts",
    image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Homepage_Occasion_4.jpg",
    subtitle: "Gift something as timeless as your love.",
  },
];

// Module-level timestamp to prevent rapid multiple taps from opening multiple screens
let lastOccasionNavTime = 0;
const OCCASION_NAV_DEBOUNCE_MS = 1000;

export default function ShopByOccasion() {
  const { width: windowWidth } = useWindowDimensions();
  const carouselRef = useRef(null);

  // 1.2 Slider: 1 full card + cardGap + 0.2 peek of next card
  const viewportWidth = Math.min(windowWidth, 480);
  const cardWidth = Math.round(viewportWidth * 0.78);
  const cardGap = 12;
  const itemStride = cardWidth + cardGap;
  const cardHeight = Math.round(cardWidth * 1.28);

  const { data: occasions = [], isLoading } = useQuery({
    queryKey: ["home-component", "shop-by-occasion", API_BASE_URL],
    queryFn: () => fetchHomeComponent("shop-by-occasion"),
    staleTime: __DEV__ ? 0 : 1000 * 60 * 15,
  });

  const displayOccasions =
    occasions && occasions.length > 0 ? occasions : FALLBACK_OCCASIONS;

  const handlePress = (item, index) => {
    const now = Date.now();
    if (now - lastOccasionNavTime < OCCASION_NAV_DEBOUNCE_MS) return;
    lastOccasionNavTime = now;

    pushPromoClick({
      creative_name: "Shop By Occasion Slider",
      promo_id: String(item.id || item.href || item.name || index),
      promo_name: item.name,
      promo_position: `Position ${index + 1}`,
      location_id: "homepage",
      source:
        Platform.OS === "ios"
          ? "iOS"
          : Platform.OS === "android"
          ? "Android"
          : "Web",
    });

    const route = item.href ? `/${item.href.replace(/^\//, "")}` : "/search";
    router.push(route);
  };

  if (isLoading && (!occasions || occasions.length === 0)) {
    return (
      // Same box as the loaded section: heading, then one centred card in the carousel viewport.
      <View style={styles.container}>
        <View style={styles.headerWrap}>
          <Text role="heading" aria-level={2} style={styles.sectionTitle}>
            For Every Kind of You
          </Text>
        </View>
        <View style={[styles.carouselViewport, { width: windowWidth, height: cardHeight }]}>
          <Shimmer width={cardWidth} height={cardHeight} radius={20} />
        </View>
      </View>
    );
  }

  if (displayOccasions.length === 0) return null;

  return (
    <View style={styles.container}>
      {/* SECTION HEADER */}
      <View style={styles.headerWrap}>
        <Text role="heading" aria-level={2} style={styles.sectionTitle}>
          For Every Kind of You
        </Text>
      </View>

      {/* REANIMATED SMOOTH GESTURE CAROUSEL */}
      <View style={[styles.carouselViewport, { width: windowWidth, height: cardHeight }]}>
        <Carousel
          ref={carouselRef}
          loop={displayOccasions.length > 1}
          width={itemStride}
          height={cardHeight}
          style={{
            width: windowWidth,
            height: cardHeight,
            justifyContent: "center",
            alignItems: "center",
          }}
          data={displayOccasions}
          pagingEnabled
          snapEnabled
          scrollAnimationDuration={550}
          onConfigurePanGesture={(gesture) => {
            gesture.activeOffsetX([-12, 12]).failOffsetY([-12, 12]);
          }}
          renderItem={({ item, index }) => (
            <View style={[styles.slideSlot, { width: itemStride, height: cardHeight }]}>
              <Pressable
                key={item.id || index}
                style={({ pressed }) => [
                  styles.card,
                  { width: cardWidth, height: cardHeight },
                  pressed && { opacity: 0.94, transform: [{ scale: 0.99 }] },
                ]}
                onPress={() => handlePress(item, index)}
              >
                <Image
                  source={{ uri: item.image }}
                  style={styles.cardImage}
                  contentFit="cover"
                  transition={300}
                  cachePolicy="memory-disk"
                />
                <LinearGradient
                  colors={["transparent", "rgba(0, 0, 0, 0.2)", "rgba(0, 0, 0, 0.85)"]}
                  locations={[0, 0.55, 1]}
                  style={styles.gradient}
                />
                <View style={styles.labelContainer}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.name}
                  </Text>
                </View>
              </Pressable>
            </View>
          )}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 24,
    backgroundColor: "#FFFFFF",
  },
  headerWrap: {
    alignItems: "center",
    marginBottom: 18,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontFamily: SIZES.headingFont,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: SIZES.sectionWeight,
    color: "#270F05",
    textAlign: "center",
    textTransform: "capitalize",
    marginBottom: 0,
  },
  carouselViewport: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  slideSlot: {
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    borderRadius: 20,
    overflow: "hidden",
    position: "relative",
    backgroundColor: "#F4ECE8",
  },
  cardImage: {
    width: "100%",
    height: "100%",
  },
  gradient: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 120,
  },
  labelContainer: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 18,
    alignItems: "center",
  },
  cardTitle: {
    fontFamily: "Figtree",
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "600",
    color: "#FFFFFF",
    textAlign: "center",
    letterSpacing: 0.3,
    textShadowColor: "rgba(0, 0, 0, 0.45)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
