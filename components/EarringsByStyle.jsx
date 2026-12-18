import React, { useState, useMemo, useRef, useEffect } from "react";
import { Platform, View, Text, StyleSheet, Pressable, ScrollView, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { SIZES } from "@/constants/colors";
import { pushPromoClick } from "@/lib/analytics";
import { productImageZoomStyle, PRODUCT_TILE_TONE } from "@/lib/productImageZoom";
import { Feather } from "@expo/vector-icons";

// Curated high-definition Lucira studio products with real price and compare-at (cut) price
const BUDGET_TIERS = [
  {
    key: "under_15k",
    label: "Under ₹15K",
    priceHeading: "Under ₹15,000",
    categoryLabel: "Diamond Nosepins & Solitaires",
    categoryHandle: "category/nosepins",
    minPrice: 0,
    maxPrice: 15000,
    products: [
      {
        handle: "classic-round-diamond-nosepin",
        title: "Classic Round Diamond Nosepin",
        price: 5999,
        compare_price: 6999,
        image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/LJ-NP0012YG_1.jpg?v=1782105200",
      },
      {
        handle: "trio-round-diamond-nosepin",
        title: "Trio Round Diamond Nosepin",
        price: 6999,
        compare_price: 7999,
        image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/LJ-NP0029YG_1_e1819c9f-4d2b-4871-bfc2-02ee9019af20.jpg?v=1790071062",
      },
      {
        handle: "eternal-heart-round-diamond-nosepin",
        title: "Eternal Heart Diamond Nosepin",
        price: 6999,
        compare_price: 7999,
        image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/LJ-NP0025YG_1_75996eb8-68ea-40d6-8386-01594d5e4cdd.jpg?v=1784121252",
      },
    ],
  },
  {
    key: "15k_30k",
    label: "₹15K – ₹30K",
    priceHeading: "₹15,000 – ₹30,000",
    categoryLabel: "Diamond Earrings & Pendants",
    categoryHandle: "category/earrings",
    minPrice: 15000,
    maxPrice: 30000,
    products: [
      {
        handle: "the-classic-bezel-stud-earrings",
        title: "The Classic Bezel Stud Earrings",
        price: 21357,
        compare_price: 29777,
        image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/LJ-E00352YG_1_4af48166-0e28-47c3-a3b3-cade04e0448d.jpg?v=1787049414",
      },
      {
        handle: "trinity-bloom-diamond-pendant",
        title: "Trinity Bloom Diamond Pendant",
        price: 24905,
        compare_price: 34500,
        image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/LJ-PD0298YG_1_eb6da40a-aa3a-4c29-ba3f-ff8f71c00915.jpg?v=1791281962",
      },
      {
        handle: "four-prong-round-diamond-stud-earrings",
        title: "Four-Prong Diamond Stud Earrings",
        price: 30607,
        compare_price: 39800,
        image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/LJ-E00286YG_1_b2350b69-b0fc-45e9-84f2-351753caa989.jpg?v=1783059131",
      },
    ],
  },
  {
    key: "30k_50k",
    label: "₹30K – ₹50K",
    priceHeading: "₹30,000 – ₹50,000",
    categoryLabel: "Statement Bracelets & Necklaces",
    categoryHandle: "category/bracelets",
    minPrice: 30000,
    maxPrice: 50000,
    products: [
      {
        handle: "lustre-round-diamond-chain-bracelet",
        title: "Lustre Round Diamond Bracelet",
        price: 32613,
        compare_price: 38400,
        image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/LJ-BR0206YG_1.jpg?v=1776948132",
      },
      {
        handle: "triquetra-orbit-diamond-mens-bracelet",
        title: "Triquetra Orbit Diamond Bracelet",
        price: 34654,
        compare_price: 40835,
        image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/LJ-MBR012YG_1.jpg?v=1767439702",
      },
      {
        handle: "classic-floral-diamond-mangalsutra",
        title: "Classic Floral Diamond Mangalsutra",
        price: 41737,
        compare_price: 49200,
        image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/LJ-TN0031YG_1.jpg?v=1771566266",
      },
    ],
  },
  {
    key: "50k_100k",
    label: "₹50K – ₹1L",
    priceHeading: "₹50,000 – ₹1 Lakh",
    categoryLabel: "Signature Solitaire Rings",
    categoryHandle: "category/rings",
    minPrice: 50000,
    maxPrice: 100000,
    products: [
      {
        handle: "celeste-trio-diamond-ring",
        title: "Celeste Trio Diamond Ring",
        price: 52962,
        compare_price: 62400,
        image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/LJ-R00792YG_1.jpg?v=1765884746",
      },
      {
        handle: "paramount-pave-diamond-mens-ring",
        title: "Paramount Pave Diamond Ring",
        price: 50276,
        compare_price: 59800,
        image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/LJ-MR0782YG_1_1b2b53ac-2cd4-4a95-9399-7418bffb00a6.jpg?v=1779794050",
      },
      {
        handle: "round-solitaire-vintage-engagement-ring",
        title: "Round Solitaire Vintage Ring",
        price: 42389,
        compare_price: 50152,
        image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/LJ-R00173YG_1.jpg?v=1774523123",
      },
    ],
  },
];

export default function EarringsByStyle() {
  const lastNavTime = useRef(0);
  const productsScrollRef = useRef(null);
  const { width: windowWidth } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState(0);
  const [selectedTierKey, setSelectedTierKey] = useState("under_15k");

  useEffect(() => {
    productsScrollRef.current?.scrollTo({ x: 0, animated: false });
  }, [selectedTierKey]);

  // Same rhythm as Shop Bestsellers: two cards plus a peek of the next.
  const SIDE_PADDING = 16;
  const CARD_GAP = 12;
  const effectiveWidth = containerWidth > 0 ? containerWidth : windowWidth;
  const productCardWidth = Math.floor((effectiveWidth - SIDE_PADDING - CARD_GAP * 2) / 2.12);

  const activeTier = useMemo(() => {
    return BUDGET_TIERS.find((t) => t.key === selectedTierKey) || BUDGET_TIERS[0];
  }, [selectedTierKey]);

  const handleProductPress = (product) => {
    const now = Date.now();
    if (now - lastNavTime.current < 800) return;
    lastNavTime.current = now;

    pushPromoClick({
      creative_name: "Shop By Price Product Card",
      promo_id: String(product.handle || product.title),
      promo_name: product.title,
      location_id: "homepage",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    router.push(`/products/${product.handle}`);
  };

  const handleViewAllTier = () => {
    const now = Date.now();
    if (now - lastNavTime.current < 800) return;
    lastNavTime.current = now;

    pushPromoClick({
      creative_name: "Shop By Price Explore Tier",
      promo_id: activeTier.key,
      promo_name: activeTier.priceHeading,
      location_id: "homepage",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });

    const filterPayload = {
      Price: [
        {
          label: activeTier.label,
          count: 0,
          input: { price: { min: activeTier.minPrice, max: activeTier.maxPrice } },
        },
      ],
    };

    router.push({
      pathname: `/${activeTier.categoryHandle}`,
      params: { initialFilter: JSON.stringify(filterPayload) },
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerWrap}>
        <Text role="heading" aria-level={2} style={styles.sectionTitle}>
          Shop By Price
        </Text>
      </View>

      {/* Interactive Budget Tabs */}
      <View style={styles.tabsWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContainer}
        >
          {BUDGET_TIERS.map((tier) => {
            const isActive = tier.key === selectedTierKey;
            return (
              <Pressable
                key={tier.key}
                onPress={() => {
                  setSelectedTierKey(tier.key);
                  pushPromoClick({
                    creative_name: "Shop By Price Tab",
                    promo_id: tier.key,
                    promo_name: tier.label,
                    location_id: "homepage",
                    source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                  });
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
                  {tier.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Luxury Showcase Pavilion */}
      <View
        style={styles.pavilionCard}
        onLayout={(e) => {
          const w = Math.round(e.nativeEvent.layout.width);
          if (w > 0 && Math.abs(w - containerWidth) > 1) {
            setContainerWidth(w);
          }
        }}
      >
        {/* Tier Header Meta */}
        <View style={styles.tierHeader}>
          <Text style={styles.tierPriceTitle}>{activeTier.priceHeading}</Text>
          <Text style={styles.tierCategoryLabel}>{activeTier.categoryLabel}</Text>
        </View>

        {/* Real High-Resolution Studio Product Cards */}
        <ScrollView
          ref={productsScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.productsScroll}
        >
          {activeTier.products.map((product) => (
            <Pressable
              key={product.handle}
              style={({ pressed }) => [
                styles.productItemCard,
                { width: productCardWidth },
                pressed && { opacity: 0.92, transform: [{ scale: 0.985 }] },
              ]}
              onPress={() => handleProductPress(product)}
            >
              <View style={styles.imageContainer}>
                <Image
                  source={{ uri: product.image }}
                  style={[styles.productStudioImage, productImageZoomStyle(product.handle)]}
                  contentFit="contain"
                  cachePolicy="memory-disk"
                  transition={250}
                />
                {/* White tile + tone layer = #FAFAFA, photo backdrop included (works on native) */}
                <View pointerEvents="none" style={styles.toneLayer} />
              </View>

              <View style={styles.productInfo}>
                <Text style={styles.productTitle} numberOfLines={1}>
                  {product.title}
                </Text>

                {/* Price and Cut Price (MRP Strikethrough) */}
                <View style={styles.priceRow}>
                  <Text style={styles.productPrice}>₹{product.price.toLocaleString("en-IN")}</Text>
                  {product.compare_price ? (
                    <Text style={styles.cutPrice}>₹{product.compare_price.toLocaleString("en-IN")}</Text>
                  ) : null}
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>

        {/* Tier Collection Explore Bar */}
        <Pressable
          style={({ pressed }) => [
            styles.tierExploreBar,
            pressed && { opacity: 0.88 },
          ]}
          onPress={handleViewAllTier}
        >
          <Text style={styles.tierExploreText}>
            Explore All {activeTier.label} Designs
          </Text>
          <Feather name="arrow-right" size={14} color="#5A413F" />
        </Pressable>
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
    paddingHorizontal: 16,
    alignItems: "center",
    marginBottom: 18,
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
  tabsWrapper: {
    marginBottom: 16,
  },
  tabsContainer: {
    paddingHorizontal: 16,
    gap: 8,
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
    backgroundColor: "#FAFAFA",
  },
  tabPillText: {
    fontFamily: "Figtree",
    fontSize: 13,
    paddingHorizontal: 4,
    includeFontPadding: false,
    textAlign: "center",
  },
  tabPillTextActive: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  tabPillTextInactive: {
    color: "#5A413F",
    fontWeight: "500",
  },
  // Full-width white, like Shop Bestsellers (no inset cream panel).
  pavilionCard: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    paddingTop: 4,
  },
  tierHeader: {
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  tierPriceTitle: {
    fontFamily: SIZES.headingFont,
    fontSize: 21,
    lineHeight: 27,
    fontWeight: SIZES.sectionWeight,
    color: "#270F05",
  },
  tierCategoryLabel: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "500",
    color: "#7A625E",
    marginTop: 2,
  },
  productsScroll: {
    paddingHorizontal: 16,
    gap: 12,
    paddingBottom: 8,
  },
  // Website-style card: no box or border; a #FAFAFA image tile with details below it.
  productItemCard: {
    alignItems: "center",
  },
  imageContainer: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  // Explicit fill: RN 0.88 native no longer exports StyleSheet.absoluteFillObject.
  toneLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: PRODUCT_TILE_TONE,
  },
  productStudioImage: {
    width: "100%",
    height: "100%",
  },
  productInfo: {
    width: "100%",
    alignItems: "flex-start",
    paddingHorizontal: 2,
  },
  productTitle: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "500",
    color: "#270F05",
    textAlign: "left",
    marginBottom: 4,
    width: "100%",
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    justifyContent: "flex-start",
  },
  productPrice: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    fontWeight: "700",
    color: "#5A413F",
    textAlign: "left",
  },
  cutPrice: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "400",
    color: "#8D8D8D",
    textDecorationLine: "line-through",
    textDecorationColor: "#8D8D8D",
    ...(Platform.OS === "web" ? { textDecorationThickness: "0.8px" } : {}),
  },
  tierExploreBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginHorizontal: 16,
    marginTop: 12,
    paddingVertical: 11,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2DCDA",
    borderRadius: 12,
  },
  tierExploreText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "600",
    color: "#5A413F",
    letterSpacing: 0.3,
  },
});
