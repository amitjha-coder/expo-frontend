import React, { useState, useRef } from "react";
import {
  Platform,
  Dimensions,
  Pressable,
  StyleSheet,
  Text,
  View,
  FlatList,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import { fetchCuratedLooks, API_BASE_URL } from "@/lib/api";
import { router } from "expo-router";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import Shimmer from "./Shimmer";
import { COLORS, SIZES } from "@/constants/colors";
import { pushPromoClick } from "@/lib/analytics";

const { width } = Dimensions.get("window");
const SLIDE_WIDTH = width * 0.85;

export default function CuratedJewellery() {
  const lastNavTime = useRef(0);
  const [activeHotspot, setActiveHotspot] = useState(null); // { slideIndex, hotspotId }

  const { data, isLoading, error } = useQuery({
    queryKey: ["curated-looks", API_BASE_URL],
    queryFn: fetchCuratedLooks,
    staleTime: __DEV__ ? 0 : 1000 * 60 * 15,
  });

  const looks = data?.looks || [];

  const getImageUrl = (url) => {
    if (!url) return null;
    let finalUrl = url;
    if (finalUrl.startsWith('//')) {
      finalUrl = `https:${finalUrl}`;
    } else if (finalUrl.startsWith('/')) {
      finalUrl = `${API_BASE_URL}${finalUrl}`;
    }
    
    // Replace any local development URLs from the database with the current API base URL
    if (finalUrl.match(/^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+):\d+/)) {
       try {
         const parsed = new URL(finalUrl);
         finalUrl = `${API_BASE_URL}${parsed.pathname}`;
       } catch(e) {}
    }
    // Safely encode spaces without breaking query strings
    return finalUrl.replace(/ /g, '%20');
  };

  if (isLoading) {
    return (
      // Same box as the loaded section: heading, then a slide of two stacked looks
      // (SLIDE_WIDTH wide, aspect 0.9, 16 apart) with the next slide peeking in.
      <View style={styles.container}>
        <View style={styles.categorySection}>
          <Text role="heading" aria-level={2} style={styles.sectionTitle}>Curated Looks For You</Text>
        </View>
        <View style={[styles.listContent, { flexDirection: "row", overflow: "hidden" }]}>
          {[0, 1].map((g) => (
            <View key={g} style={styles.groupContainer}>
              {[0, 1].map((l) => (
                <Shimmer key={l} width="100%" radius={16} delay={(g * 2 + l) * 120} style={{ aspectRatio: 0.9 }} />
              ))}
            </View>
          ))}
        </View>
      </View>
    );
  }

  if (!looks || looks.length === 0) {
    return null;
  }

  // Group looks into chunks of 2 for vertical stacking in horizontal scroll
  const groupedLooks = [];
  for (let i = 0; i < looks.length; i += 2) {
    groupedLooks.push(looks.slice(i, i + 2));
  }

  const renderHotspot = (spot, globalLookIdx) => {
    const isActive =
      activeHotspot?.slideIndex === globalLookIdx &&
      activeHotspot?.hotspotId === spot.id;

    return (
      <View
        key={spot.id}
        style={[styles.hotspotContainer, { left: spot.x, top: spot.y }]}
      >
        <Pressable
          style={styles.hotspotDot}
          onPress={(e) => {
            e.stopPropagation();
            setActiveHotspot(
              isActive ? null : { slideIndex: globalLookIdx, hotspotId: spot.id }
            );
          }}
        >
          <View style={styles.hotspotPing} />
          <MaterialCommunityIcons name="star-four-points" size={14} color="#fff" />
        </Pressable>
      </View>
    );
  };

  const renderActiveProductCard = (look, globalLookIdx) => {
    if (activeHotspot?.slideIndex !== globalLookIdx) return null;

    const hotspotsArray = look.products || look.hotspots;
    const spot = hotspotsArray?.find((h) => h.id === activeHotspot.hotspotId);
    if (!spot) return null;

    // Use spot.product if it exists (fallback structure), otherwise use spot directly (DB structure)
    const product = spot.product || spot;

    return (
      <Animated.View
        entering={FadeIn.duration(300)}
        exiting={FadeOut.duration(300)}
        style={styles.productCardOverlay}
      >
        <Pressable
          style={styles.productCard}
          onPress={(e) => {
            e.stopPropagation();
            const now = Date.now();
            if (now - lastNavTime.current < 800) return;
            lastNavTime.current = now;

            const handle = product.handle || (product.href ? product.href.split("/").pop() : null);
            pushPromoClick({
              creative_name: "Curated Looks Product",
              promo_id: String(handle || product.id || ""),
              promo_name: product.title || product.name || "Curated Look Product",
              product_id: String(product.id || ""),
              price: product.price,
              location_id: "homepage",
              source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
            });
            if (handle) {
              router.push(`/products/${handle}`);
            }
          }}
        >
          <Image
            source={{ uri: getImageUrl(product.image) }}
            style={styles.productImage}
            contentFit="cover"
            transition={200}
            cachePolicy="memory-disk"
          />
          <View style={styles.productInfo}>
            <Text style={styles.productName} numberOfLines={1}>
              {product.title || product.name}
            </Text>
            <View style={styles.priceRow}>
              <Text style={styles.productPrice}>
                {typeof product.price === 'number' 
                  ? `₹${new Intl.NumberFormat("en-IN").format(product.price)}` 
                  : product.price}
              </Text>
              {!!product.oldPrice && (
                <Text style={styles.productOldPrice}>{product.oldPrice}</Text>
              )}
            </View>
          </View>
          <View style={styles.arrowIcon}>
            <MaterialCommunityIcons name="arrow-right" size={18} color="#000" />
          </View>
        </Pressable>
      </Animated.View>
    );
  };

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.categorySection}>
        <Text role="heading" aria-level={2} style={styles.sectionTitle}>Curated Looks For You</Text>
      </View>

      {/* HORIZONTAL FLATLIST */}
      <FlatList
        horizontal
        data={groupedLooks}
        keyExtractor={(_, idx) => `group-${idx}`}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        snapToInterval={SLIDE_WIDTH + 16} // SLIDE_WIDTH + gap
        decelerationRate="fast"
        renderItem={({ item: group, index: groupIdx }) => (
          <View style={styles.groupContainer}>
            {group.map((look, lookIdxInGroup) => {
              const globalLookIdx = groupIdx * 2 + lookIdxInGroup;
              return (
                <Pressable
                  key={look._id || look.id || globalLookIdx}
                  style={styles.lookCard}
                  onPress={() => setActiveHotspot(null)}
                >
                  <Image
                    source={{ uri: getImageUrl(look.image) }}
                    style={styles.lookImage}
                    contentFit="cover"
                    transition={200}
                    cachePolicy="memory-disk"
                  />

                  {/* Render Hotspots */}
                  {(look.products || look.hotspots)?.map((spot) =>
                    renderHotspot(spot, globalLookIdx)
                  )}

                  {/* Render Active Product Popup */}
                  {renderActiveProductCard(look, globalLookIdx)}
                </Pressable>
              );
            })}
          </View>
        )}
      />
    </View>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FEF5F1",
    paddingTop: 40,
    paddingBottom: 40,
  },
  categorySection: {
    paddingHorizontal: 16,
    marginBottom: 20,
    alignItems: "center",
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
    marginTop: 0,
    textAlign: "center",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  groupContainer: {
    width: SLIDE_WIDTH,
    marginRight: 16,
    gap: 16, // gap between the two stacked items
  },
  lookCard: {
    width: "100%",
    aspectRatio: 0.9, // approx 4/4.3 aspect ratio
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#EEE",
    position: "relative",
  },
  lookImage: {
    width: "100%",
    height: "100%",
  },
  hotspotContainer: {
    position: "absolute",
    width: 28,
    height: 28,
    transform: [{ translateX: -14 }, { translateY: -14 }],
    zIndex: 10,
  },
  hotspotDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.8)",
    justifyContent: "center",
    alignItems: "center",
  },
  hotspotPing: {
    position: "absolute",
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    // Note: Reanimated can be used for actual ping animation if desired.
  },
  productCardOverlay: {
    position: "absolute",
    bottom: 12,
    left: 12,
    right: 12,
    zIndex: 20,
  },
  productCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.75)",
    padding: 10,
    borderRadius: 20,
    gap: 12,
  },
  productImage: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: "#fff",
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "bold",
    marginBottom: 4,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  productPrice: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "900",
  },
  productOldPrice: {
    color: "rgba(255, 255, 255, 0.5)",
    fontSize: 10,
    textDecorationLine: "line-through",
  },
  arrowIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
  },
});