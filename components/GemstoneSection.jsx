import React, { useState, useRef } from "react";
import { Platform, View, Text, StyleSheet, FlatList, Pressable, ScrollView, useWindowDimensions } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { fetchCategoryProducts, API_BASE_URL } from "../lib/api";
import ProductCard from "./ProductCard";
import ProductCardSkeleton from "./ProductCardSkeleton";
import { COLORS, SIZES } from "@/constants/colors";
import { router } from "expo-router";
import { pushPromoClick } from "@/lib/analytics";

const TABS = ["All", "Bracelets", "Charms & Pendants", "Earrings", "Necklaces", "Rings"];
const SIDE_PADDING = 16;
const CARD_GAP = 12;
// Cards per screen: two full cards plus a peek of the next, so the row reads as swipeable.
const CARDS_PER_VIEW = 2.12;

const GemstoneSection = ({ onShowSimilar, onQuickAdd }) => {
  const [activeTab, setActiveTab] = useState("All");
  const listRef = useRef(null);
  const lastNavTime = useRef(0);
  const { width: windowWidth } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState(0);

  // Two cards plus a peek of the third after the left padding and gaps.
  const effectiveWidth = containerWidth > 0 ? containerWidth : windowWidth;
  const cardWidth = Math.floor((effectiveWidth - SIDE_PADDING - CARD_GAP * 2) / CARDS_PER_VIEW);

  const { data, isLoading } = useQuery({
    queryKey: ["category-products", "gemstone-jewelry", API_BASE_URL],
    queryFn: () => fetchCategoryProducts({ handle: "gemstone-jewelry", limit: 50 }),
    staleTime: __DEV__ ? 0 : 1000 * 60 * 60 * 2, // 2 hours
    gcTime: 1000 * 60 * 60 * 24,   // keep cache 24 hrs
    refetchOnMount: __DEV__ ? "always" : false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const allProducts = data?.products || [];

  const displayProducts = activeTab === "All"
    ? allProducts
    : allProducts.filter(p => {
      const tabLower = activeTab.toLowerCase();
      let singularTab = tabLower;

      if (tabLower === "charms & pendants") {
        singularTab = "pendant";
      } else if (tabLower.endsWith("s")) {
        singularTab = tabLower.slice(0, -1);
      }

      const title = (p.title || "").toLowerCase();
      const type = (p.productType || "").toLowerCase();
      const tags = (p.tags || []).map(t => t.toLowerCase());

      let isMatch = title.includes(singularTab) || type.includes(singularTab) || tags.some(t => t.includes(singularTab));

      // Prevent "Rings" from matching "Earrings"
      if (tabLower === "rings") {
        if (type.includes("earring") || title.includes("earring") || tags.some(t => t.includes("earring"))) {
          isMatch = false;
        }
      }

      return isMatch;
    });

  const handleProductPress = (handle, color) => {
    const now = Date.now();
    if (now - lastNavTime.current < 800) return;
    lastNavTime.current = now;

    pushPromoClick({
      creative_name: "Gemstone Section Carousel",
      promo_id: String(handle || ""),
      promo_name: String(handle || "Gemstone Product"),
      location_id: "homepage",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    router.push({
      pathname: `/products/${handle}`,
      params: { color }
    });
  };

  return (
    <View
      style={styles.container}
      onLayout={(e) => {
        const measured = e.nativeEvent.layout.width;
        if (measured > 0 && Math.abs(measured - containerWidth) > 1) {
          setContainerWidth(measured);
        }
      }}
    >
      <View style={styles.headerWrap}>
        <Text role="heading" aria-level={2} style={styles.title}>The Gemstone Edit</Text>
      </View>

      <View style={styles.tabsWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContainer}
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <Pressable 
                key={tab} 
                onPress={() => {
                  setActiveTab(tab);
                  pushPromoClick({
                    creative_name: "Gemstone Section Tab",
                    promo_id: String(tab),
                    promo_name: `Gemstone - ${tab}`,
                    location_id: "homepage",
                    source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                  });
                  listRef.current?.scrollToOffset({ offset: 0, animated: true });
                }} 
                style={({ pressed }) => [
                  styles.tabPill,
                  isActive ? styles.tabPillActive : styles.tabPillInactive,
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Text
                  numberOfLines={1}
                  textBreakStrategy="simple"
                  style={[styles.tabPillText, isActive ? styles.tabPillTextActive : styles.tabPillTextInactive]}
                >
                  {tab}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.listContainer}
        >
          {[...Array(4)].map((_, index) => (
            <View
              key={index}
              style={{
                width: cardWidth,
                marginRight: index === 3 ? 0 : CARD_GAP,
              }}
            >
              <ProductCardSkeleton index={index} variant="home" />
            </View>
          ))}
        </ScrollView>
      ) : displayProducts.length === 0 ? (
        <Text style={styles.emptyText}>No products found in this category.</Text>
      ) : (
        <FlatList
          ref={listRef}
          data={displayProducts.slice(0, 8)} // Show top 8 for UI
          keyExtractor={(item) => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.listContainer}
          ItemSeparatorComponent={() => <View style={{ width: CARD_GAP }} />}
          snapToInterval={cardWidth + CARD_GAP}
          decelerationRate="fast"
          removeClippedSubviews={Platform.OS !== "web"}
          initialNumToRender={4}
          maxToRenderPerBatch={4}
          windowSize={3}
          renderItem={({ item }) => (
            <View style={{ width: cardWidth }}>
              <ProductCard
                item={item}
                onPress={handleProductPress}
                onQuickAdd={onQuickAdd}
                hideQuickView={true}
                homeVariant={true}
              />
            </View>
          )}
        />
      )}

      <Pressable
        style={({ pressed }) => [
          styles.viewAllButtonWrap,
          pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
        ]}
        onPress={() => {
          const now = Date.now();
          if (now - lastNavTime.current < 800) return;
          lastNavTime.current = now;

          pushPromoClick({
            creative_name: "Shop All Gemstone CTA",
            promo_id: "gemstone-jewelry",
            promo_name: "SHOP ALL GEMSTONE",
            location_id: "homepage",
            source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
          });
          router.push("/category/gemstone-jewelry");
        }}
      >
        <View style={styles.viewAllButton}>
          <Text
            numberOfLines={1}
            textBreakStrategy="simple"
            style={styles.viewAllText}
          >
            VIEW MORE
          </Text>
        </View>
      </Pressable>
    </View>
  );
};

export default GemstoneSection;

const styles = StyleSheet.create({
  // Full-width white section, like the photo-led sections around it.
  container: {
    width: "100%",
    paddingVertical: 24,
    backgroundColor: "#FFFFFF",
  },
  headerWrap: {
    paddingHorizontal: SIDE_PADDING,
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
    marginBottom: 20,
  },
  tabsContainer: {
    paddingHorizontal: SIDE_PADDING,
    gap: 10,
  },
  tabPill: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 9999,
    alignItems: "center",
    justifyContent: "center",
  },
  tabPillActive: {
    backgroundColor: "#5A413F",
  },
  tabPillInactive: {
    backgroundColor: "#FAFAFA",
  },
  tabPillText: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    paddingHorizontal: 4,
    textAlign: "center",
    includeFontPadding: false,
  },
  tabPillTextActive: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  tabPillTextInactive: {
    color: "#5A413F",
    fontWeight: "500",
  },
  listContainer: {
    paddingHorizontal: SIDE_PADDING,
    paddingBottom: 0,
  },
  emptyText: {
    fontFamily: "Figtree",
    textAlign: "center",
    color: "#888",
    marginVertical: 40,
  },
  viewAllButtonWrap: {
    alignSelf: "center",
    marginTop: 18,
    borderRadius: 8,
    overflow: "hidden",
  },
  viewAllButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    backgroundColor: "#5A413F",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    minWidth: 125,
  },
  viewAllText: {
    fontFamily: "Figtree",
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.5,
    paddingHorizontal: 4,
    textAlign: "center",
    includeFontPadding: false,
  },
});
