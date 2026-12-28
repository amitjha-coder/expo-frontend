import React, { useRef } from "react";
import { Platform, Dimensions, StyleSheet, Text, View, Pressable, Linking } from "react-native";
import { Image } from "expo-image";
import { useSharedValue } from "react-native-reanimated";
import Carousel, { Pagination } from "react-native-reanimated-carousel";
import { COLORS, SIZES } from "@/constants/colors";
import { pushPromoClick, trackContactUsClicked } from "@/lib/analytics";
import { openWhatsApp } from "@/utils/whatsapp";

const WAYS = [
  {
    title: "Virtual Shop",
    desc: "Shop live over video call view designs up close, compare pieces, and get expert guidance.",
    buttonText: "SCHEDULE VIDEO CALL",
    image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Homepage_Explore_VirtualTryOn.jpg",
    message: "Hi, I'd like to schedule a video call to explore Lucira Jewelry",
  },
  {
    title: "Try At Home",
    desc: "Select your favorite pieces & try them at home before you decide, see the fit, finish in your own space.",
    buttonText: "BOOK HOME TRIAL",
    image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Homepage_Explore_TryAtHome.jpg",
    message: "Hi, I'd like to book a free home trial",
  },
  {
    title: "Visit Our Store",
    desc: "Explore and try your favorite designs in person, with expert guidance from our in-store team.",
    buttonText: "BOOK APPOINTMENT",
    image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Homepage_Explore_LuciraStore.jpg",
    message: "Hi, I want to book an appointment",
  }
];

// Calculate height based on content
const SLIDER_HEIGHT = 450;

export default function WaysToExplore() {
  const { width } = Dimensions.get("window");
  const progress = useSharedValue(0);
  const carouselRef = useRef(null);

  const onPressPagination = (index) => {
    carouselRef.current?.scrollTo({
      count: index - Math.round(progress.value),
      animated: true,
    });
  };

  const handlePress = async (item) => {
    try {
      if (item?.message) {
        trackContactUsClicked("WhatsApp");
        await openWhatsApp(item.message);
        return;
      }
      if (item?.url) {
        await Linking.openURL(item.url);
      }
    } catch (e) {
      console.log("Error opening URL:", e);
    }
  };

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.categorySection}>
        <Text role="heading" aria-level={2} style={styles.sectionTitle}>More Ways To Explore</Text>
      </View>

      {/* SLIDER */}
      <View style={styles.wrapper}>
        <Carousel
          ref={carouselRef}
          loop={true}
          width={width}
          height={SLIDER_HEIGHT}
          data={WAYS}
          pagingEnabled
          snapEnabled
          mode="parallax"
          modeConfig={{
            parallaxScrollingScale: .95,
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
          renderItem={({ item, index }) => (
            <View style={styles.slide}>
              <View style={styles.imageContainer}>
                <Image
                  source={{ uri: item.image }}
                  style={styles.image}
                  contentFit="cover"
                />
              </View>

              <View style={styles.cardContent}>
                <View>
                  <Text style={styles.title}>{item.title}</Text>
                  <Text style={styles.subTitle}>{item.desc}</Text>
                </View>

                <Pressable
                  style={styles.button}
                  onPress={() => {
                    pushPromoClick({
                      creative_name: `Ways To Explore - ${item.title}`,
                      promo_id: String(item.title || item.buttonText),
                      promo_name: item.buttonText || item.title,
                      promo_position: `Position ${index + 1}`,
                      location_id: "homepage",
                      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                    });
                    handlePress(item);
                  }}
                >
                  <Text style={styles.buttonText}>{item.buttonText}</Text>
                </Pressable>
              </View>
            </View>
          )}
        />

        {/* PAGINATION */}
        <Pagination.Basic
          progress={progress}
          data={WAYS}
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
  container: {
    marginVertical: 32,
    backgroundColor: "#FEF5F1",
    paddingVertical: 40,
  },
  wrapper: {
    alignItems: "center",
  },
  slide: {
    width: "92%",
    height: "100%",
    borderRadius: 16,
    overflow: "hidden",
    alignSelf: "center",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#EFEFEF",
    padding: 16,
    paddingBottom: 24,
  },
  imageContainer: {
    width: "100%",
    aspectRatio: 395 / 295,
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 20,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  cardContent: {
    flex: 1,
    justifyContent: "space-between",
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#000",
    marginBottom: 8,
  },
  subTitle: {
    fontSize: 14,
    color: "#444",
    lineHeight: 20,
    marginBottom: 16,
  },
  button: {
    backgroundColor: "#594340", // matching the primary/dark brown theme
    height: Platform.OS === 'ios' ? 60 : 48,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 10,
  },
  buttonText: {
    color: "#fff",
    fontSize: Platform.OS === 'ios' ? 15 : 13,
    fontWeight: Platform.OS === 'ios' ? "600" : "bold",
  },
  pagination: {
    marginTop: 20,
    gap: 8,
  },
  dot: {
    backgroundColor: "#D1D1D1",
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  activeDot: {
    backgroundColor: "#000",
    width: 8,
  },
  categorySection: {
    alignItems: "flex-start",
    marginBottom: 24,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontFamily: SIZES.headingFont,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: SIZES.sectionWeight,
    color: "#270F05",
    marginBottom: 0,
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
  },
});
