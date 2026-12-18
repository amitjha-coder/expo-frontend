import React, { useRef } from "react";
import { Platform, View, Text, StyleSheet, Pressable, Animated } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { SIZES } from "@/constants/colors";
import { useQuery } from "@tanstack/react-query";
import { fetchHomeComponent, API_BASE_URL } from "@/lib/api";
import Shimmer from "./Shimmer";
import { pushPromoClick } from "@/lib/analytics";

const TRENDING_CARDS = [
  {
    id: "9kt-jewelry",
    name: "9KT Jewelry",
    subtitle: "Everyday Jewelry, Effortless Elegant.",
    href: "category/9kt-collection",
    image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/8039ab68-8d4f-4dcb-b6ba-a155b282626a_1_a375adff-ee02-4d8f-8328-67433a4b96fa.png?v=1793441764",
    bgColor: "#CEC2FF", // Soft Lavender / Periwinkle
  },
  {
    id: "couple-bands",
    name: "Couple Bands",
    subtitle: "Made for Forever, Worn Together.",
    href: "category/couple-bands",
    image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/LJ-R00890YW_4_-_Edited_1_67e6be1e-a868-43a7-ba20-bd9ddc7ad9d3.png?v=1793441763",
    bgColor: "#F9E1FF", // Soft Lilac Pink
  },
  {
    id: "lucira-express",
    name: "Lucira Express",
    subtitle: "Sparkle Delivered, Right on Time.",
    href: "category/lucira-express",
    image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/d3543dce-ae16-4391-9ae7-c03db22662b9_1_857b8e31-824d-4bad-a4f2-ba3c7382b658.png?v=1793441763",
    bgColor: "#F4FFB6", // Soft Pastel Lemon-Yellow
  },
  {
    id: "gold-jewelry",
    name: "Gold Jewelry",
    subtitle: "Timeless Pieces. Endless Shine.",
    href: "category/gold-jewelry",
    image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/01e2b1f0-0448-49d1-91dc-4422a0e6914c_1_e1d22ae3-224b-4ef5-9fd8-5c97f33a3aed.png?v=1793441779",
    bgColor: "#C9FBDD", // Soft Pastel Mint
  },
];

// Module-level timestamp to prevent rapid multiple taps from opening multiple screens
let lastTrendingNavTime = 0;
const TRENDING_NAV_DEBOUNCE_MS = 1000;

export default function TrendingNowSection({ scrollY }) {
  const { data: trendingItems = [], isLoading } = useQuery({
    queryKey: ["home-component", "trending-now", API_BASE_URL],
    queryFn: () => fetchHomeComponent("trending-now"),
    staleTime: __DEV__ ? 0 : 1000 * 60 * 15,
  });

  const displayItems = TRENDING_CARDS.map((card, index) => {
    const apiItem = trendingItems?.[index];
    return {
      ...card,
      href: apiItem?.href || card.href,
      id: apiItem?.id || card.id,
    };
  });

  const handlePress = (item, index) => {
    const now = Date.now();
    if (now - lastTrendingNavTime < TRENDING_NAV_DEBOUNCE_MS) return;
    lastTrendingNavTime = now;

    pushPromoClick({
      creative_name: "Trending Now Section",
      promo_id: String(item?.id || item?.href || item?.name || index),
      promo_name: item?.name || "Trending Item",
      promo_position: `Position ${index + 1}`,
      location_id: "homepage",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    const link = item?.href || "";
    if (link) {
      router.push(`/${link.replace(/^\//, "")}`);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerWrap}>
        <Text role="heading" aria-level={2} style={styles.sectionTitle}>
          Trending Now
        </Text>
      </View>

      {isLoading && (!trendingItems || trendingItems.length === 0) ? (
        // Same stack as the loaded cards: TRENDING_CARDS.length × 128px, each overlapping
        // the previous by 22px (446px for 4 cards), radius 28.
        <View style={[styles.skeletonContainer, styles.stackWrapper]}>
          {TRENDING_CARDS.map((_, index) => (
            <Shimmer
              key={index}
              width="100%"
              height={128}
              radius={28}
              delay={index * 120}
              style={{
                marginTop: index === 0 ? 0 : -22,
                zIndex: index + 1,
                borderTopWidth: index === 0 ? 0 : 2,
                borderColor: "#FFFFFF",
              }}
            />
          ))}
        </View>
      ) : (
        <View style={styles.stackWrapper}>
          {displayItems.map((item, index) => {
            const isFirst = index === 0;
            const isLast = index === displayItems.length - 1;

            return (
              <Pressable
                key={item.id || index}
                style={({ pressed }) => [
                  styles.card,
                  {
                    backgroundColor: item.bgColor,
                    height: 128,
                    marginTop: isFirst ? 0 : -22,
                    zIndex: index + 1,
                    borderRadius: 28,
                    ...Platform.select({
                      web: {
                        position: "sticky",
                        top: 72 + index * 24,
                        boxShadow: "none",
                        filter: "none",
                        outlineStyle: "none",
                      },
                      default: {
                        elevation: 0,
                        shadowOpacity: 0,
                        shadowColor: "transparent",
                      },
                    }),
                  },
                  pressed && { opacity: 0.94 },
                ]}
                onPress={() => handlePress(item, index)}
              >
                {/* Fixed visible card area: guaranteed vertical centering across all screen sizes */}
                <View style={styles.visibleCardArea}>
                  <View style={[styles.textContainer, isLast && styles.lastTextContainer]}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text
                      style={styles.cardSubtitle}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                    >
                      {item.subtitle}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.imageContainer,
                      isFirst && styles.imageContainerFirst,
                    ]}
                  >
                    <Image
                      source={{ uri: item.image }}
                      style={styles.image}
                      contentFit="contain"
                      contentPosition={isFirst ? "top right" : "center"}
                      cachePolicy="memory-disk"
                      transition={250}
                    />
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 24,
    paddingHorizontal: 16,
    backgroundColor: "#FFFFFF",
  },
  headerWrap: {
    alignItems: "center",
    marginBottom: 20,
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
  stackWrapper: {
    borderRadius: 28,
  },
  skeletonContainer: {
    paddingHorizontal: 0,
  },
  card: {
    overflow: "hidden",
    position: "relative",
    ...Platform.select({
      web: {
        boxShadow: "none",
        filter: "none",
        outlineStyle: "none",
      },
      default: {
        elevation: 0,
        shadowOpacity: 0,
        shadowColor: "transparent",
      },
    }),
  },
  visibleCardArea: {
    height: 128,
    width: "100%",
    justifyContent: "center",
    position: "relative",
  },
  textContainer: {
    paddingLeft: 20,
    paddingRight: 116,
    justifyContent: "center",
    paddingBottom: 12,
  },
  lastTextContainer: {
    paddingBottom: 0,
  },
  cardTitle: {
    fontFamily: "Figtree",
    fontSize: 18,
    lineHeight: 23,
    color: "#000000",
    fontWeight: "500",
    marginBottom: 4,
  },
  cardSubtitle: {
    fontFamily: "Figtree",
    fontSize: 12,
    lineHeight: 16,
    color: "#262626",
    fontWeight: "400",
    ...Platform.select({
      web: {
        whiteSpace: "nowrap",
        textOverflow: "ellipsis",
      },
    }),
  },
  imageContainer: {
    position: "absolute",
    right: 6,
    top: 0,
    bottom: 0,
    width: 114,
    justifyContent: "center",
    alignItems: "center",
  },
  imageContainerFirst: {
    position: "absolute",
    right: 0,
    top: -2,
    width: 128,
    height: 128,
    justifyContent: "flex-start",
    alignItems: "flex-end",
  },
  image: {
    width: "100%",
    height: "100%",
  },
});
