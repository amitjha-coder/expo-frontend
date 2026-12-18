import React, { useRef } from "react";
import { Platform, View, Text, StyleSheet, FlatList, Pressable, ScrollView, Dimensions } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { fetchHomeComponent, API_BASE_URL } from "../lib/api";
import ProductCard from "./ProductCard";
import ProductCardSkeleton from "./ProductCardSkeleton";
import { COLORS, SIZES } from "@/constants/colors";
import { router } from "expo-router";
import { pushPromoClick } from "@/lib/analytics";

const { width } = Dimensions.get("window");
const CARD_WIDTH = (width - 48) / 2; // Exact width for 2 cards with 16px padding and 16px gap

const AnalyticalSection = ({ 
  sectionKey, 
  title,
  subtitle,
  ctaText, 
  ctaLink, 
  onShowSimilar, 
  onQuickAdd 
}) => {
  const listRef = useRef(null);

  const { data, isLoading } = useQuery({
    queryKey: ["home-component", "analytical-section", API_BASE_URL],
    queryFn: () => fetchHomeComponent("analytical-section"),
    staleTime: __DEV__ ? 0 : 1000 * 60 * 60 * 24, // 24 hours cache
    refetchOnMount: __DEV__ ? "always" : false,
  });

  // data will be the sections object from the backend: { trending, viewed, addedToCart, purchases }
  const sectionData = data?.[sectionKey];
  const products = sectionData?.products || [];
  
  // If not active on the backend, don't show the section at all
  if (data && sectionData && sectionData.isActive === false) {
    return null;
  }

  const handleProductPress = (handle, color) => {
    pushPromoClick({
      creative_name: `Analytical Section - ${title || sectionData?.title || sectionKey}`,
      promo_id: String(handle || ""),
      promo_name: String(handle || "Product"),
      location_id: "homepage",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    router.push({
      pathname: `/products/${handle}`,
      params: { color }
    });
  };

  if (!isLoading && products.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Text role="heading" aria-level={2} style={styles.title}>{title || sectionData?.title || "Products"}</Text>
      {Boolean(subtitle) && <Text style={styles.subtitle}>{subtitle}</Text>}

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
      ) : (
        <FlatList
          ref={listRef}
          data={products.filter(item => item.image)} 
          keyExtractor={(item, index) => item.shopifyId || item.id || `prod-${index}`}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.listContainer}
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

      {ctaText && ctaLink && !isLoading && (
        <Pressable
          style={styles.viewAllButton}
          onPress={() => {
            pushPromoClick({
              creative_name: `Analytical Section CTA - ${title || sectionData?.title || sectionKey}`,
              promo_id: String(ctaLink || ""),
              promo_name: String(ctaText || "View All"),
              location_id: "homepage",
              source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
            });
            router.push(ctaLink);
          }}
        >
          <Text
            numberOfLines={1}
            textBreakStrategy="simple"
            style={styles.viewAllText}
          >
            {String(ctaText).toUpperCase()}
          </Text>
        </Pressable>
      )}
    </View>
  );
};

export default AnalyticalSection;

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
    marginBottom: 0,
  },
  subtitle: {
    fontFamily: "Figtree",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "400",
    letterSpacing: 0,
    color: "#000000",
    textAlign: "center",
    paddingHorizontal: 16,
    marginTop: 0,
    marginBottom: 24,
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingBottom: 0,
  },
  viewAllButton: {
    alignSelf: "center",
    marginTop: 24,
    marginBottom: 0,
    height: Platform.OS === 'ios' ? 60 : 50,
    paddingHorizontal: 32,
    backgroundColor: "#594340", // Dark brown
    borderRadius: 999,
    justifyContent: "center",
    alignItems: "center",
  },
  viewAllText: {
    color: "#fff",
    fontSize: Platform.OS === 'ios' ? 16 : 14,
    fontWeight: Platform.OS === 'ios' ? "600" : "700",
    textAlign: "center",
    paddingHorizontal: 6,
    includeFontPadding: false,
  },
});
