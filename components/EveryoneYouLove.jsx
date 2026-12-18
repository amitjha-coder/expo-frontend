import React, { useRef } from "react";
import {
  Platform,
  View,
  Text,
  StyleSheet,
  Pressable,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import { SIZES } from "@/constants/colors";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Carousel from "react-native-reanimated-carousel";
import { useQuery } from "@tanstack/react-query";
import { fetchHomeComponent, API_BASE_URL } from "@/lib/api";
import Shimmer from "@/components/Shimmer";
import { pushPromoClick } from "@/lib/analytics";

// Module-level timestamp to prevent rapid multiple taps from opening multiple screens
let lastEveryoneNavTime = 0;
const EVERYONE_NAV_DEBOUNCE_MS = 1000;

export default function EveryoneYouLove() {
  const { width: windowWidth } = useWindowDimensions();
  const carouselRef = useRef(null);

  // 1.2 Slider: 1 full card + cardGap + 0.2 peek of next card
  const viewportWidth = Math.min(windowWidth, 480);
  const cardWidth = Math.round(viewportWidth * 0.78);
  const cardGap = 12;
  const itemStride = cardWidth + cardGap;
  const cardHeight = Math.round(cardWidth * 1.28);

  const { data: occasions = [], isLoading } = useQuery({
    queryKey: ["home-component", "everyone-you-love", API_BASE_URL],
    queryFn: () => fetchHomeComponent("everyone-you-love"),
    staleTime: __DEV__ ? 0 : 1000 * 60 * 15,
  });

  if (isLoading) {
    return (
      // Same box as the loaded section: heading, then one centred card in the carousel viewport.
      <View style={styles.container}>
        <View style={styles.header}>
          <Text role="heading" aria-level={2} style={styles.title}>
            For Everyone You Love
          </Text>
        </View>
        <View style={[styles.carouselViewport, { width: windowWidth, height: cardHeight }]}>
          <Shimmer width={cardWidth} height={cardHeight} radius={20} />
        </View>
      </View>
    );
  }

  if (occasions.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text role="heading" aria-level={2} style={styles.title}>
          For Everyone You Love
        </Text>
      </View>

      {/* REANIMATED SMOOTH GESTURE CAROUSEL */}
      <View style={[styles.carouselViewport, { width: windowWidth, height: cardHeight }]}>
        <Carousel
          ref={carouselRef}
          loop={occasions.length > 1}
          width={itemStride}
          height={cardHeight}
          style={{
            width: windowWidth,
            height: cardHeight,
            justifyContent: "center",
            alignItems: "center",
          }}
          data={occasions}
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
                onPress={() => {
                  const now = Date.now();
                  if (now - lastEveryoneNavTime < EVERYONE_NAV_DEBOUNCE_MS) return;
                  lastEveryoneNavTime = now;

                  pushPromoClick({
                    creative_name: "For Everyone You Love Card",
                    promo_id: String(item.id || item.href || item.url || item.name || index),
                    promo_name: item.name || "For Everyone You Love",
                    promo_position: `Position ${index + 1}`,
                    location_id: "homepage",
                    source:
                      Platform.OS === "ios"
                        ? "iOS"
                        : Platform.OS === "android"
                        ? "Android"
                        : "Web",
                  });
                  router.push(`/${(item.href || item.url || "").replace(/^\//, "")}`);
                }}
              >
                <Image
                  source={{ uri: item.image }}
                  style={styles.image}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  transition={300}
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
  header: {
    alignItems: "center",
    marginBottom: 18,
    paddingHorizontal: 16,
  },
  title: {
    fontFamily: SIZES.headingFont,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: SIZES.sectionWeight,
    color: "#270F05",
    marginBottom: 0,
    textAlign: "center",
    textTransform: "capitalize",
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
  image: {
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
