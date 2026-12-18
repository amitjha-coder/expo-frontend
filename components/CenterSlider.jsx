import { useRef, useState } from "react";
import { Dimensions, Platform, StyleSheet, Text, View, Pressable, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Carousel from "react-native-reanimated-carousel";
import { COLORS, SIZES } from "@/constants/colors";
import { useQuery } from "@tanstack/react-query";
import { fetchHomeComponent, API_BASE_URL } from "@/lib/api";
import Shimmer from "@/components/Shimmer";
import { pushPromoClick } from "@/lib/analytics";

const { width } = Dimensions.get("window");

export default function CenterSlider() {
  const { data = [], isLoading } = useQuery({
    queryKey: ["home-component", "center-slider", API_BASE_URL],
    queryFn: () => fetchHomeComponent("center-slider"),
    staleTime: __DEV__ ? 0 : 1000 * 60 * 15,
  });

  const router = useRouter();
  const [activeIndex, setActiveIndex] = useState(0);

  /* 🔹 animation values */
  const textOpacity = useSharedValue(1);
  const textTranslateY = useSharedValue(0);

  /* 🔹 prevent re-trigger */
  const hasHidden = useRef(false);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  const hideText = () => {
    textOpacity.value = withTiming(0, { duration: 120 });
    textTranslateY.value = withTiming(10, { duration: 120 });
  };

  const showText = () => {
    textOpacity.value = withTiming(1, { duration: 220 });
    textTranslateY.value = withTiming(0, { duration: 220 });
  };

  if (isLoading) {
    return (
      // Same box as the loaded section: heading + subtitle, the 250px parallax stage with a
      // 250px square image, then the cut name / label lines under it.
      <View style={{ marginVertical: 32, paddingHorizontal: 16, backgroundColor: "#fff" }}>
        <View style={styles.categorySection}>
          <Text style={styles.sectionTitle}>Explore Our Diamond Cuts</Text>
          <Text style={styles.sectionSubTitle}>Where Geometry Elevates Style</Text>
        </View>
        <View style={styles.wrapper}>
          <View style={{ height: 250, justifyContent: "center", alignItems: "center" }}>
            <Shimmer width={250} height={250} radius={16} />
          </View>
          <View style={[styles.textContainer, { alignItems: "center", gap: 10 }]}>
            <Shimmer width={120} height={16} radius={6} />
            <Shimmer width={170} height={12} radius={6} />
          </View>
        </View>
      </View>
    );
  }

  if (data.length === 0) return null;

  return (
     <View style={{ marginVertical: 32, paddingHorizontal: 16, backgroundColor: "#fff" }}>
        <View style={styles.categorySection}>
            <Text style={styles.sectionTitle}>Explore Our Diamond Cuts</Text>
            <Text style={styles.sectionSubTitle}>
                Where Geometry Elevates Style
            </Text>
        </View>
        <View style={styles.wrapper} id="carousel-component"
                dataSet={{ kind: "basic-layouts", name: "parallax" }}>
        <Carousel
            loop
        // autoPlay
        // autoPlayInterval={3500}
            width={width}
            height={250}
            data={data}
            pagingEnabled
            snapEnabled
            mode="parallax"
            modeConfig={{
            parallaxScrollingScale: 0.9,
            parallaxScrollingOffset: 150,
            }}
            onConfigurePanGesture={(gesture) => {
              gesture
                .activeOffsetX([-15, 15])
                .failOffsetY([-15, 15]);
            }}
            /* 🎯 CORE LOGIC */
            onProgressChange={(offsetProgress) => {
            // offsetProgress: 0 → 1 during slide
            if (offsetProgress >= 0.5 && !hasHidden.current) {
                hasHidden.current = true;
                hideText();
            }

            if (offsetProgress < 0.5 && hasHidden.current) {
                // user swiped back
                hasHidden.current = false;
                showText();
            }
            }}

            /* ✅ SLIDE COMPLETED */
            onSnapToItem={(index) => {
            setActiveIndex(index);
            hasHidden.current = false;
            showText();
            }}

            renderItem={({ item, index }) => (
            <Pressable onPress={() => {
              pushPromoClick({
                creative_name: "Diamond Cuts Center Slider",
                promo_id: String(item.href || item.url || item.id || item.name || ""),
                promo_name: item.name || "Diamond Cut",
                promo_position: `Position ${(index ?? activeIndex) + 1}`,
                location_id: "homepage",
                source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
              });
              router.push(`/${item.href || item.url || ""}`);
            }}>
              <Image source={{ uri: item.image }} style={styles.image} contentFit="contain" cachePolicy="memory-disk" />
            </Pressable>
            )}
        />

        {/* 🔥 TEXT */}
        <Animated.View style={[styles.textContainer, animatedStyle]}>
            <Text style={styles.title}>{data[activeIndex]?.name}</Text>
            <Text style={styles.label}>{data[activeIndex]?.subtitle}</Text>
        </Animated.View>
        </View>
    </View>
  );
}
const styles = StyleSheet.create({
  wrapper: {
    alignItems: "center",
    justifyContent:'center',
  },

  image: {
    width: 250,
    height: 250,
    alignSelf: "center",
  },

  textContainer: {
    marginTop:6,
  },

  title: {
    fontSize: 18,
    fontWeight: "600",
    color: "#222",
    textAlign: "center",
    textTransform:'uppercase',
    marginBottom:8,
  },
  label:{
    textAlign: "center",
    fontSize:14,
  },
  categorySection: {
    alignItems: "center",
    marginBottom: 24,
  },

  sectionTitle: {
    fontSize: SIZES.sectionTitle,
    fontWeight: "700",
    color: COLORS.primary,
    textAlign: "center",
    textTransform: "uppercase",
  },

  sectionSubTitle: {
    fontSize: SIZES.sectionSubtitle,
    color: COLORS.gray700,
    textAlign: "center",
    marginTop: 8,
  },
});
