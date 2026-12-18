import React, { useState, useRef } from "react";
import { Platform, View, Text, StyleSheet, FlatList, Pressable, ScrollView, ActivityIndicator, Dimensions } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { fetchCategoryProducts, API_BASE_URL } from "../lib/api";
import ProductCard from "./ProductCard";
import ProductCardSkeleton from "./ProductCardSkeleton";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { COLORS, SIZES } from "@/constants/colors";
import { pushPromoClick } from "@/lib/analytics";

const COLLECTION_HANDLE_MAP = {
  "On The Move": "sports-collection",
  "Cotton Candy": "cotton-candy",
  "Hexa": "hexa",
  "9KT Collection": "9kt-collection",
};

const TABS = Object.keys(COLLECTION_HANDLE_MAP);
const { width } = Dimensions.get("window");
const CARD_WIDTH = (width - 48) / 2; // Exact width for 2 cards with 16px padding and 16px gap

// Module-level timestamp to prevent rapid multiple taps from opening multiple screens
let lastExploreCollectionNavTime = 0;
const EXPLORE_COLLECTION_DEBOUNCE_MS = 1000;

const ExploreCollectionSection = ({ onShowSimilar, onQuickAdd }) => {
  const [activeTab, setActiveTab] = useState("On The Move");
  const listRef = useRef(null);
  const activeHandle = COLLECTION_HANDLE_MAP[activeTab] || "sports-collection";

  const { data, isLoading } = useQuery({
    queryKey: ["category-products", activeHandle, API_BASE_URL],
    queryFn: () => fetchCategoryProducts({ handle: activeHandle, limit: 15 }),
    staleTime: __DEV__ ? 0 : 1000 * 60 * 15,
  });

  const displayProducts = data?.products || [];

  const handleProductPress = (handle, color) => {
    const now = Date.now();
    if (now - lastExploreCollectionNavTime < EXPLORE_COLLECTION_DEBOUNCE_MS) return;
    lastExploreCollectionNavTime = now;

    pushPromoClick({
      creative_name: "Explore Collection Carousel",
      promo_id: String(handle || ""),
      promo_name: String(handle || "Collection Product"),
      location_id: "homepage",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    router.push({
      pathname: `/products/${handle}`,
      params: { color }
    });
  };

  return (
    <View style={styles.container}>
      <Text role="heading" aria-level={2} style={styles.title}>Explore By Collections</Text>

      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContainer}
        >
          {TABS.map((tab) => (
            <Pressable 
              key={tab} 
              onPress={() => {
                setActiveTab(tab);
                pushPromoClick({
                  creative_name: "Explore Collection Tab",
                  promo_id: String(COLLECTION_HANDLE_MAP[tab] || tab),
                  promo_name: `Collection - ${tab}`,
                  location_id: "homepage",
                  source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                });
                listRef.current?.scrollToOffset({ offset: 0, animated: true });
              }} 
              style={styles.tab}
            >
              <Text
                numberOfLines={1}
                textBreakStrategy="simple"
                style={[styles.tabText, activeTab === tab && styles.activeTabText]}
              >
                {tab}
              </Text>
              {activeTab === tab && <View style={styles.activeIndicator} />}
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {isLoading ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.listContainer}
        >
          {[...Array(4)].map((_, index) => (
            <View key={index} style={{ width: CARD_WIDTH, marginRight: 16 }}>
              <ProductCardSkeleton index={index} variant="home" />
            </View>
          ))}
        </ScrollView>
      ) : displayProducts.length === 0 ? (
        <Text style={styles.emptyText}>No products found in this collection.</Text>
      ) : (
        <FlatList
          ref={listRef}
          data={displayProducts.slice(0, 8)} // Show top 8 for UI
          keyExtractor={(item, index) => item.id?.toString() || index.toString()}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.listContainer}
          snapToInterval={CARD_WIDTH + 16} // dynamic width + 16 gap
          decelerationRate="fast"
          renderItem={({ item }) => (
            <View style={{ width: CARD_WIDTH, marginRight: 16 }}>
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
        style={styles.viewAllButtonContainer} 
        onPress={() => {
          const now = Date.now();
          if (now - lastExploreCollectionNavTime < EXPLORE_COLLECTION_DEBOUNCE_MS) return;
          lastExploreCollectionNavTime = now;

          pushPromoClick({
            creative_name: "Shop All Collections CTA",
            promo_id: "all_collections",
            promo_name: "SHOP ALL COLLECTIONS",
            location_id: "homepage",
            source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
          });
          router.push("/category/jewelry");
        }}
      >
        <LinearGradient
          colors={COLORS.primaryGradient}
          style={styles.viewAllButton}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        >
          <Text style={styles.viewAllText}>SHOP ALL COLLECTIONS</Text>
        </LinearGradient>
      </Pressable>
    </View>
  );
};

export default ExploreCollectionSection;

const styles = StyleSheet.create({
  container: {
    marginVertical: 32,
    backgroundColor: "#fff",
  },
  title: {
    fontFamily: SIZES.headingFont,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: SIZES.sectionWeight,
    color: "#270F05",
    textAlign: "center",
    textTransform: "capitalize",
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  tabsContainer: {
    paddingHorizontal: 16,
    gap: 24,
    marginBottom: 20,
  },
  tab: {
    paddingBottom: 8,
    position: "relative",
  },
  tabText: {
    fontSize: 15,
    color: "#666",
    fontWeight: "500",
    paddingHorizontal: 4,
    includeFontPadding: false,
  },
  activeTabText: {
    color: "#000",
    fontWeight: "600",
  },
  activeIndicator: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: "#000",
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingBottom: 0,
  },
  emptyText: {
    textAlign: "center",
    color: "#888",
    marginVertical: 40,
  },
  viewAllButtonContainer: {
    alignSelf: "center",
    marginTop: 16,
    marginBottom: 0,
    borderRadius: 999,
    overflow: "hidden",
  },
  viewAllButton: {
    height: Platform.OS === 'ios' ? 60 : 48,
    paddingHorizontal: 32,
    justifyContent: "center",
    alignItems: "center",
  },
  viewAllText: {
    color: "#fff",
    fontSize: Platform.OS === 'ios' ? 16 : 14,
    fontWeight: Platform.OS === 'ios' ? "600" : "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
});
