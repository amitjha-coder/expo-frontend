import { LinearGradient } from "expo-linear-gradient";
import React, { useRef } from "react";
import { Dimensions, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { useSharedValue } from "react-native-reanimated";
import Carousel, { Pagination } from "react-native-reanimated-carousel";
import { COLORS, SIZES } from "@/constants/colors";

const data = [
  {
    title: "Gift for wife",
    subTitle: "Maximizes light return from the top of the stone",
    image: require("@/assets/gift/Wife.jpg"),
  },
  {
    title: "Gift for Him",
    subTitle: "Vintage-style square shape with cropped corners",
    image: require("@/assets/gift/Him.jpg"),
  },
  {
    title: "Gift for Anniversary",
    subTitle: "Antique cut with 58 facets and rounded corners",
    image: require("@/assets/gift/Anniversary.jpg"),
  },
];

const { width } = Dimensions.get("window");
const SLIDER_WIDTH = width * 0.9;
const SLIDER_HEIGHT = SLIDER_WIDTH * (2 / 3);

export default function GiftSlider() {
  const progress = useSharedValue(0);
  const carouselRef = useRef(null);

  const onPressPagination = (index) => {
    carouselRef.current?.scrollTo({
      count: index - Math.round(progress.value),
      animated: true,
    });
  };

  return (
    <View style={{ marginVertical: 32, backgroundColor: "#fff" }}>
      {/* HEADER */}
      <View style={styles.categorySection}>
        <Text style={styles.sectionTitle}>GIFTING</Text>
        <Text style={styles.sectionSubTitle}>
          Gift what lasts beyond the vows.
        </Text>
      </View>

      {/* SLIDER */}
      <View style={styles.wrapper}>
        <Carousel
          ref={carouselRef}
          loop
          width={width}
          height={SLIDER_HEIGHT}
          data={data}
          pagingEnabled
          snapEnabled
          mode="parallax"
          modeConfig={{
            parallaxScrollingScale: 0.9,
            parallaxScrollingOffset: 50,
          }}
          onConfigurePanGesture={(gesture) => {
            gesture
              .activeOffsetX([-15, 15])
              .failOffsetY([-15, 15]);
          }}
          onProgressChange={(_, absoluteProgress) => {
            progress.value = absoluteProgress;
          }}
          renderItem={({ item }) => (
            <View style={styles.slide}>
              <Image
                source={item.image}
                style={styles.image}
                contentFit="cover"
              />

              {/* GRADIENT OVERLAY */}
              <LinearGradient
                colors={["transparent", "rgba(0,0,0,0.65)"]}
                style={styles.gradient}
              />

              {/* TEXT OVERLAY */}
              <View style={styles.textOverlay}>
                <Text style={styles.title}>
                  {item.title.toUpperCase()}
                </Text>
                <Text style={styles.subTitle}>
                  {item.subTitle}
                </Text>
              </View>
            </View>
          )}
        />

        {/* PAGINATION */}
        <Pagination.Basic
          progress={progress}
          data={data}
          containerStyle={styles.pagination}
          dotStyle={styles.dot}
          activeDotStyle={styles.activeDot}
          onPress={onPressPagination}
        />
      </View>
    </View>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  wrapper: {
    alignItems: "center",
  },

  slide: {
    width: "100%",
    height: "100%",
    borderRadius: 20,
    overflow: "hidden",
    alignSelf: "center",
  },

  image: {
    width: "100%",
    height: "100%",
  },

  gradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 120,
  },

  textOverlay: {
    position: "absolute",
    bottom: 24,
    left: 0,
    right: 0,
    alignItems: "center",
    paddingHorizontal: 20,
  },

  title: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: 1,
    textAlign: "center",
  },

  subTitle: {
    color: "#EEE",
    fontSize: 12,
    marginTop: 6,
    textAlign: "center",
    lineHeight: 16,
  },

  pagination: {
    marginTop: 0,
    gap:8
  },

  dot: {
    backgroundColor: COLORS.primarySoft,
    width:20,
    height: 6,
    borderRadius:3,    
  },

  activeDot: {
    backgroundColor: COLORS.primary,
  },

  categorySection: {
    alignItems: "center",
    marginBottom: 24,
    paddingHorizontal: 16,
  },

  sectionTitle: {
    fontSize: SIZES.sectionTitle,
    fontWeight: SIZES.sectionWeight,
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
