import React, { useRef } from "react";
import { Platform, useWindowDimensions, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Image } from "expo-image";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
} from "react-native-reanimated";
import Carousel from "react-native-reanimated-carousel";
import { SIZES } from "@/constants/colors";
import { useQuery } from "@tanstack/react-query";
import { fetchHomeComponent, API_BASE_URL } from "@/lib/api";
import Shimmer from "@/components/Shimmer";
import { pushPromoClick } from "@/lib/analytics";

// Fallback only (the live list comes from the dashboard's "explore-range" component).
// Mirrors the website's "Shop Diamond Jewellery Online" tiles.
const EXPLORE_CDN = "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/";
const DEFAULT_EXPLORE_ITEMS = [
  { id: "mens-rings", name: "Men's Ring", href: "category/mens-rings", image: EXPLORE_CDN + "ExploreRange-1796107089332-Mens-ring.jpg?v=1796107091" },
  { id: "nosepins", name: "Nosepins", href: "category/nosepins", image: EXPLORE_CDN + "ExploreRange-1796107103316-Nosepin.jpg?v=1796107105" },
  { id: "mangalsutra", name: "Mangalsutra", href: "category/mangalsutra", image: EXPLORE_CDN + "ExploreRange-1796107114322-Mangalsutra.jpg?v=1796107116" },
  { id: "necklaces", name: "Necklaces", href: "category/necklaces", image: EXPLORE_CDN + "ExploreRange-1796107123243-Necklace.jpg?v=1796107125" },
  { id: "rings", name: "Rings", href: "category/rings", image: EXPLORE_CDN + "ExploreRange-1796107134014-Ring.jpg?v=1796107136" },
  { id: "mens-stud", name: "Men's Studs", href: "category/mens-stud", image: EXPLORE_CDN + "ExploreRange-1796107142613-Men-Studs.jpg?v=1796107145" },
  { id: "earrings", name: "Earrings", href: "category/earrings", image: EXPLORE_CDN + "ExploreRange-1796107151927-Earrings.jpg?v=1796107154" },
  { id: "tennis-bracelets", name: "Tennis Bracelets", href: "category/tennis-bracelets", image: EXPLORE_CDN + "ExploreRange-1796107162979-Tennis-Bracelets.jpg?v=1796107165" },
];

function ExploreRangeSlide({ item, index, animationValue, cardWidth, cardHeight, onPress }) {
  const animatedCardStyle = useAnimatedStyle(() => {
    const v = animationValue ? animationValue.value : 0;
    const height = interpolate(
      v,
      [-1, 0, 1],
      [cardHeight * 0.86, cardHeight, cardHeight * 0.86],
      Extrapolation.CLAMP
    );
    return {
      height,
    };
  });

  const innerParallaxStyle = useAnimatedStyle(() => {
    const v = animationValue ? animationValue.value : 0;
    const translateX = interpolate(
      v,
      [-1, 0, 1],
      [cardWidth * 0.25, 0, -cardWidth * 0.25],
      Extrapolation.CLAMP
    );
    const scale = interpolate(
      v,
      [-1, 0, 1],
      [1.08, 1, 1.08],
      Extrapolation.CLAMP
    );
    return {
      transform: [{ translateX }, { scale }],
    };
  });

  const dimOverlayStyle = useAnimatedStyle(() => {
    const v = animationValue ? animationValue.value : 0;
    const opacity = interpolate(
      v,
      [-1, 0, 1],
      [0.22, 0, 0.22],
      Extrapolation.CLAMP
    );
    return { opacity };
  });

  return (
    <View style={[styles.slideSlot, { height: cardHeight }]}>
      <Animated.View
        style={[
          styles.card,
          { width: cardWidth, height: cardHeight },
          animatedCardStyle,
        ]}
      >
        <Pressable style={styles.cardPressable} onPress={onPress}>
          <Animated.View
            style={[
              styles.parallaxMediaWrap,
              { width: cardWidth, height: cardHeight },
              innerParallaxStyle,
            ]}
          >
            <Image
              source={{ uri: item.image }}
              style={[styles.cardImage, { width: cardWidth, height: cardHeight }]}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={250}
            />
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.dimOverlay, dimOverlayStyle]}
          />
          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.22)", "rgba(0,0,0,0.72)"]}
            locations={[0, 0.55, 1]}
            style={styles.overlay}
          >
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.name || item.title}
            </Text>
          </LinearGradient>
        </Pressable>
      </Animated.View>
    </View>
  );
}

// Module-level timestamp to prevent rapid multiple taps from opening multiple screens
let lastExploreRangeNavTime = 0;
const EXPLORE_RANGE_DEBOUNCE_MS = 1000;

// Stable pan config so reanimated-carousel doesn't rebuild its pan gesture on re-renders
const configureExplorePan = (gesture) => {
  gesture.activeOffsetX([-12, 12]).failOffsetY([-12, 12]);
};

const ExploreOurRange = () => {
  const carouselRef = useRef(null);
  const { width: windowWidth } = useWindowDimensions();

  // Center card takes ~70% of screen width, leaving ~15% on both left & right for peeking neighbor cards + 14px gap
  const cardWidth = Math.round(Math.min(windowWidth, 600) * 0.7);
  const cardGap = 14;
  const itemStride = cardWidth + cardGap;
  const cardHeight = Math.round(cardWidth * 1.36);

  const { data: rawData = [], isLoading } = useQuery({
    queryKey: ["home-component", "explore-range", API_BASE_URL],
    queryFn: () => fetchHomeComponent("explore-range"),
    staleTime: __DEV__ ? 0 : 1000 * 60 * 15,
  });

  const bannerData = Array.isArray(rawData) && rawData.length > 0 ? rawData : DEFAULT_EXPLORE_ITEMS;

  if (isLoading) {
    return (
      <View style={styles.sectionWrap}>
        <View style={styles.categorySection}>
          <Text role="heading" aria-level={2} style={styles.sectionTitle}>
            Explore Our Range
          </Text>
        </View>
        <View style={{ height: cardHeight, justifyContent: "center", alignItems: "center" }}>
          <Shimmer width={cardWidth} height={cardHeight} radius={16} />
        </View>
      </View>
    );
  }

  if (bannerData.length === 0) return null;

  return (
    <View style={styles.sectionWrap}>
      <View style={styles.categorySection}>
        <Text role="heading" aria-level={2} style={styles.sectionTitle}>
          Explore Our Range
        </Text>
      </View>

      <View style={[styles.carouselViewport, { width: windowWidth, height: cardHeight }]}>
        <Carousel
          ref={carouselRef}
          loop
          width={itemStride}
          height={cardHeight}
          style={{
            width: windowWidth,
            height: cardHeight,
            justifyContent: "center",
            alignItems: "center",
          }}
          data={bannerData}
          pagingEnabled
          snapEnabled
          scrollAnimationDuration={650}
          onConfigurePanGesture={configureExplorePan}
          renderItem={({ item, index, animationValue }) => (
            <ExploreRangeSlide
              item={item}
              index={index}
              animationValue={animationValue}
              cardWidth={cardWidth}
              cardHeight={cardHeight}
              onPress={() => {
                const now = Date.now();
                if (now - lastExploreRangeNavTime < EXPLORE_RANGE_DEBOUNCE_MS) {
                  return;
                }
                lastExploreRangeNavTime = now;

                pushPromoClick({
                  creative_name: "Explore Our Range",
                  promo_id: String(item.id || item.href || item.url || item.name || ""),
                  promo_name: item.name || item.title || "Explore Our Range",
                  promo_position: `Position ${index + 1}`,
                  location_id: "homepage",
                  source:
                    Platform.OS === "ios"
                      ? "iOS"
                      : Platform.OS === "android"
                      ? "Android"
                      : "Web",
                });
                const target = (item.href || item.url || "").replace(/^\//, "");
                if (target) {
                  router.push(`/${target}`);
                }
              }}
            />
          )}
        />
      </View>
    </View>
  );
};

export default ExploreOurRange;

const styles = StyleSheet.create({
  sectionWrap: {
    paddingVertical: 24,
    backgroundColor: "#FFFFFF",
  },
  categorySection: {
    paddingHorizontal: 16,
    alignItems: "center",
    marginBottom: 20,
  },
  sectionTitle: {
    fontFamily: SIZES.headingFont,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: SIZES.sectionWeight,
    color: "#270F05",
    marginBottom: 0,
    textAlign: "center",
    textTransform: "capitalize",
  },
  sectionSubTitle: {
    fontFamily: "Figtree",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "400",
    letterSpacing: 0,
    color: "#000000",
    textAlign: "center",
    marginTop: 0,
  },
  carouselViewport: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  slideSlot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    overflow: "hidden",
    backgroundColor: "#1A0F0A",
    borderRadius: 16,
  },
  cardPressable: {
    flex: 1,
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 16,
  },
  parallaxMediaWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  cardImage: {
    width: "100%",
    height: "100%",
  },
  dimOverlay: {
    backgroundColor: "#000000",
  },
  overlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingBottom: 18,
    paddingTop: 64,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  cardTitle: {
    fontFamily: "Figtree",
    color: "#FFFFFF",
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "400",
    textAlign: "center",
    letterSpacing: 0.2,
  },
});
