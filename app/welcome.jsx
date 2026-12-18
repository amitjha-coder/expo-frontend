import React from 'react';
import { View, Text, StyleSheet, Dimensions, Pressable, ActivityIndicator } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { COLORS } from "@/constants/colors";
import { TYPOGRAPHY } from "@/constants/typography";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeInUp, useSharedValue, useAnimatedStyle, withTiming, withSequence, runOnJS } from 'react-native-reanimated';
import { useQuery } from "@tanstack/react-query";
import { fetchHomeComponent, API_BASE_URL } from "@/lib/api";
import { pushPageView, pushPromoClick } from "@/lib/analytics";
import { Platform } from "react-native";

const { width } = Dimensions.get("window");

const AnimatedCard = ({ imageSource, onPress, index }) => {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    // Quick scale down and up, then navigate
    scale.value = withSequence(
      withTiming(0.95, { duration: 100 }),
      withTiming(1, { duration: 100 }, (finished) => {
        if (finished) {
          runOnJS(onPress)();
        }
      })
    );
  };

  return (
    <Animated.View entering={FadeInUp.delay(index * 150).springify()}>
      <Pressable onPress={handlePress}>
        <Animated.View style={[styles.card, animatedStyle]}>
          <Image
            source={imageSource}
            style={styles.cardImage}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
};

export default function WelcomeScreen() {
  const { data: welcomeCards = [], isLoading } = useQuery({
    queryKey: ["home-component", "welcome-screen", API_BASE_URL],
    queryFn: () => fetchHomeComponent("welcome-screen"),
    staleTime: __DEV__ ? 0 : 1000 * 60 * 15,
  });

  React.useEffect(() => {
    pushPageView({
      page_name: "Welcome",
      location_id: "welcome_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>

      {/* HEADER TEXT SECTION */}
      <View style={styles.headerSection}>
        <Text style={styles.welcomeText}>Welcome</Text>
        <Text style={styles.subText}>Discover a world of jewellery and smart savings options</Text>
      </View>

      {/* BOTTOM SECTION (CARDS) */}
      <View style={styles.bottomSection}>
        {isLoading ? (
          <View style={{ height: 100, justifyContent: 'center' }}>
            <ActivityIndicator size="large" color={COLORS.primary} />
          </View>
        ) : (
          welcomeCards.map((item, idx) => (
            <AnimatedCard 
              key={item.id || idx}
              imageSource={{ uri: item.image }}
              onPress={() => {
                pushPromoClick({
                  creative_name: "welcome card",
                  promo_id: String(item.id || idx),
                  promo_name: item.title || item.name || "Welcome Card",
                  location_id: "welcome_page",
                  source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                });
                router.replace(`/${item.href || item.url || ""}`);
              }}
              index={idx + 1}
            />
          ))
        )}
      </View>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.primarySoft,
    justifyContent: "flex-end",
  },
  headerSection: {
    paddingHorizontal: 20,
    marginTop: 40,
    marginBottom: 20,
  },
  welcomeText: {
    ...TYPOGRAPHY.h3,
    color: COLORS.primary || '#442a59',
    marginBottom: 2,
  },
  subText: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary || '#666',
  },
  bottomSection: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 20,
    justifyContent: 'flex-end',
  },
  card: {
    borderRadius: 20,
    aspectRatio: 16 / 9,
    justifyContent: 'center',
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  cardImage: {
    width: '100%',
    height: '100%',
  }
});
