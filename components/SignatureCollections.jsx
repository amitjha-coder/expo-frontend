import React, { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { SIZES } from "@/constants/colors";
import { fetchHomeComponent, API_BASE_URL } from "@/lib/api";
import Shimmer from "@/components/Shimmer";
import { pushPromoClick } from "@/lib/analytics";

// Mirrors the website's "Signature Diamond Collections" section. The collection name and
// tagline are part of each banner image, so the app only renders the image at its own ratio.
// Managed from the dashboard as home component "signature-collections"; items are
// { id, name, image, href }. These defaults are used until something is saved there.
// Each banner takes the shape of its own image once it loads, so any upload fits uncropped.
const DEFAULT_COLLECTIONS = [
  {
    id: "eterna",
    name: "Eterna",
    image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Eterna_jpg.jpg?v=1786516956&width=750",
    href: "category/eterna",
    aspectRatio: 1,
  },
  {
    id: "hexa",
    name: "Hexa Cut",
    image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Hexa_jpg_8ecd3784-feb4-43aa-8b2c-4b765dd201fd.jpg?v=1786516955&width=750",
    href: "category/hexa",
    aspectRatio: 750 / 363,
  },
  {
    id: "portuguese",
    name: "Portuguese",
    image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Portuguese_jpg.jpg?v=1786516955&width=750",
    href: "category/portuguese",
    aspectRatio: 750 / 363,
  },
];

// Shape used before an image has loaded: first banner square, the rest wide strips (website layout).
const FEATURE_RATIO = 1;
const STRIP_RATIO = 750 / 363;

const NAV_DEBOUNCE_MS = 1000;
let lastNavTime = 0;

const SignatureCollections = () => {
  const [loadedRatios, setLoadedRatios] = useState({});
  const { data: rawData = [], isLoading } = useQuery({
    queryKey: ["home-component", "signature-collections", API_BASE_URL],
    queryFn: () => fetchHomeComponent("signature-collections"),
    staleTime: __DEV__ ? 0 : 1000 * 60 * 15,
  });

  const items = Array.isArray(rawData) && rawData.length > 0 ? rawData : DEFAULT_COLLECTIONS;

  const handlePress = (item, index) => {
    const now = Date.now();
    if (now - lastNavTime < NAV_DEBOUNCE_MS) return;
    lastNavTime = now;

    pushPromoClick({
      creative_name: "Signature Diamond Collections",
      promo_id: String(item.id || item.href || item.name || ""),
      promo_name: item.name || item.title || "Signature Diamond Collections",
      promo_position: `Position ${index + 1}`,
      location_id: "homepage",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });

    const target = (item.href || item.url || "").replace(/^\//, "");
    if (target) router.push(`/${target}`);
  };

  return (
    <View style={styles.section}>
      <Text role="heading" aria-level={2} style={styles.title}>
        Signature Diamond Collections
      </Text>

      <View style={styles.list}>
        {isLoading
          ? [FEATURE_RATIO, STRIP_RATIO, STRIP_RATIO].map((ratio, i) => (
              <View key={i} style={[styles.banner, { aspectRatio: ratio }]}>
                <Shimmer width="100%" height="100%" radius={12} />
              </View>
            ))
          : items.map((item, index) => {
              const ratio =
                loadedRatios[item.image] ||
                Number(item.aspectRatio) ||
                (index === 0 ? FEATURE_RATIO : STRIP_RATIO);
              return (
                <Pressable
                  key={item.id || item.href || index}
                  accessibilityRole="link"
                  accessibilityLabel={`${item.name || item.title || "Collection"} collection`}
                  onPress={() => handlePress(item, index)}
                  style={({ pressed }) => [
                    styles.banner,
                    { aspectRatio: ratio },
                    pressed && styles.pressed,
                  ]}
                >
                  <Image
                    source={{ uri: item.image }}
                    style={styles.image}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    transition={250}
                    onLoad={(e) => {
                      const { width, height } = e?.source || {};
                      if (!width || !height) return;
                      const r = width / height;
                      setLoadedRatios((prev) =>
                        Math.abs((prev[item.image] || 0) - r) < 0.001 ? prev : { ...prev, [item.image]: r }
                      );
                    }}
                  />
                </Pressable>
              );
            })}
      </View>
    </View>
  );
};

export default SignatureCollections;

const styles = StyleSheet.create({
  section: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  title: {
    fontFamily: SIZES.headingFont,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: SIZES.sectionWeight,
    color: "#270F05",
  },
  list: {
    marginTop: 16,
    gap: 10,
  },
  banner: {
    width: "100%",
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#F3F3F3",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
});
