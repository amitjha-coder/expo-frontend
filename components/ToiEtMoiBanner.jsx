import React, { useState } from "react";
import { FlatList, Platform, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { fetchHomeComponent, API_BASE_URL } from "@/lib/api";
import Shimmer from "@/components/Shimmer";
import { pushPromoClick, trackBannerClicked } from "@/lib/analytics";

// Mirrors the website's story banner ("Toi et Moi"); in the app it sits after Trending Now. The heading,
// story text and button are part of the image, so the app renders the image full width.
// Managed from the dashboard as home component "toi-et-moi"; items are
// { id, name, image, href }. One item = single banner; more = swipeable slider.
// These defaults are used until something is saved there.
const DEFAULT_BANNERS = [
  {
    id: "story_toi_et_moi",
    name: "Toi et Moi",
    image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Toi-et-moi-Mobile.jpg?v=1793254010&width=1080",
    href: "category/toi-et-moi",
  },
];

// Website mobile banner size (1080x1350) until the real image size is known.
const DEFAULT_RATIO = 1080 / 1350;
const SIDE_PADDING = 16;
const RADIUS = 12;

const NAV_DEBOUNCE_MS = 1000;
let lastNavTime = 0;

const ToiEtMoiBanner = () => {
  const { width: windowWidth } = useWindowDimensions();
  const width = windowWidth - SIDE_PADDING * 2; // inset like the other home sections
  const [ratios, setRatios] = useState({});
  const [active, setActive] = useState(0);

  const { data: rawData = [], isLoading } = useQuery({
    queryKey: ["home-component", "toi-et-moi", API_BASE_URL],
    queryFn: () => fetchHomeComponent("toi-et-moi"),
    staleTime: __DEV__ ? 0 : 1000 * 60 * 15,
  });

  const saved = Array.isArray(rawData) ? rawData.filter((b) => b && b.image) : [];
  const banners = saved.length > 0 ? saved : DEFAULT_BANNERS;

  // All slides share one height (the first banner's shape) so the slider doesn't jump.
  const ratio = ratios[banners[0]?.image] || Number(banners[0]?.aspectRatio) || DEFAULT_RATIO;
  const height = Math.round(width / ratio);

  const handlePress = (item, index) => {
    const now = Date.now();
    if (now - lastNavTime < NAV_DEBOUNCE_MS) return;
    lastNavTime = now;

    pushPromoClick({
      creative_name: "Homepage Story Banner",
      promo_id: String(item.id || item.href || item.name || ""),
      promo_name: item.name || item.title || "Story Banner",
      promo_position: `Position ${index + 1}`,
      location_id: "homepage_after_bestsellers",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });

    trackBannerClicked({
      bannerName: item.name || item.title || "Story Banner",
      bannerCta: item.cta || "Shop Now",
      bannerId: String(item.id || item.href || item.name || `story_${index + 1}`),
    });
    const target = (item.href || item.url || "").replace(/^\//, "");
    if (target && target !== "#") router.push(`/${target}`);
  };

  if (isLoading) {
    return (
      <View style={styles.section}>
        <Shimmer width={width} height={Math.round(width / DEFAULT_RATIO)} radius={RADIUS} />
      </View>
    );
  }

  const renderBanner = ({ item, index }) => (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${item.name || item.title || "Story"} collection`}
      onPress={() => handlePress(item, index)}
      style={({ pressed }) => [styles.banner, { width, height }, pressed && styles.pressed]}
    >
      <Image
        source={{ uri: item.image }}
        style={styles.image}
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={250}
        onLoad={(e) => {
          const { width: w, height: h } = e?.source || {};
          if (!w || !h) return;
          const r = w / h;
          setRatios((prev) =>
            Math.abs((prev[item.image] || 0) - r) < 0.001 ? prev : { ...prev, [item.image]: r }
          );
        }}
      />
    </Pressable>
  );

  if (banners.length === 1) {
    return <View style={styles.section}>{renderBanner({ item: banners[0], index: 0 })}</View>;
  }

  return (
    <View style={styles.section}>
      <FlatList
        data={banners}
        keyExtractor={(item, i) => String(item.id || item.href || i)}
        renderItem={renderBanner}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setActive(Math.round(e.nativeEvent.contentOffset.x / width))}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
      />
      <View style={styles.dots}>
        {banners.map((b, i) => (
          <View key={b.id || i} style={[styles.dot, i === active && styles.dotActive]} />
        ))}
      </View>
    </View>
  );
};

export default ToiEtMoiBanner;

const styles = StyleSheet.create({
  section: {
    backgroundColor: "#FFFFFF",
    paddingVertical: 24,
    paddingHorizontal: SIDE_PADDING,
  },
  banner: {
    borderRadius: RADIUS,
    overflow: "hidden",
    backgroundColor: "#F3F3F3",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  pressed: {
    opacity: 0.92,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  dotActive: {
    width: 24,
    backgroundColor: "#5A413F",
  },
});
