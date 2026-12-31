import React, { useRef, useState, useEffect, useCallback, useMemo } from "react";
import { Platform, useWindowDimensions, StyleSheet, View, Pressable, Text } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  interpolate,
  Extrapolation,
} from "react-native-reanimated";
import Carousel from "react-native-reanimated-carousel";
import { router, useFocusEffect } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { VideoView, useVideoPlayer } from "expo-video";
import { Ionicons } from "@expo/vector-icons";
import { fetchHomeComponent, API_BASE_URL } from "@/lib/api";
import { fetchWebsiteHeroBanners, heroSlideText } from "@/lib/heroBannerText";
import Shimmer from "./Shimmer";

import { COLORS } from "@/constants/colors";
import { pushPromoClick, trackBannerClicked } from "@/lib/analytics";

const BANNER_ASPECT_RATIO = 447 / 358;

const DEFAULT_SLIDES = [
  {
    id: "diwali_hero_slide",
    name: "Diwali: Free gold coin",
    image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Diwali-Banner-Mobile.jpg?v=1792997017",
    href: "category/diamond-jewelry",
  },
];

const isVideoUrl = (url) => {
  if (!url || typeof url !== "string") return false;
  return /\.(mp4|webm|mov|m4v|m3u8)(\?.*)?$/i.test(url) || url.includes("/videos/");
};

// Heading + subtitle at the bottom centre over a dark gradient, as on the website's
// video banners (HeroSliderImage.jsx, mobile sizes: text-2xl Abhaya / text-xs Figtree).
function HeroSlideText({ title, subtitle }) {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={["rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0.5)", "rgba(0, 0, 0, 0.9)"]}
      locations={[0, 0.45, 1]}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={styles.textOverlay}
    >
      {title ? (
        <Text style={styles.slideTitle} numberOfLines={2} maxFontSizeMultiplier={1.2}>
          {title}
        </Text>
      ) : null}
      {subtitle ? (
        <Text style={styles.slideSubtitle} numberOfLines={2} maxFontSizeMultiplier={1.2}>
          {subtitle}
        </Text>
      ) : null}
    </LinearGradient>
  );
}

function HeroVideoSlide({ source, isActive, isMuted, cardWidth, cardHeight }) {
  const player = useVideoPlayer(source, (p) => {
    p.loop = true;
    p.muted = isMuted;
  });

  useEffect(() => {
    if (!player) return;
    try {
      player.muted = isMuted;
    } catch (_e) {}
  }, [isMuted, player]);

  useEffect(() => {
    if (!player) return;
    try {
      if (isActive) {
        player.play();
      } else {
        player.pause();
        player.currentTime = 0;
      }
    } catch (_e) {}
  }, [isActive, player]);

  return (
    <View style={[styles.mediaContainer, { width: cardWidth, height: cardHeight }]}>
      <VideoView
        player={player}
        style={[styles.media, { width: cardWidth, height: cardHeight }]}
        nativeControls={false}
        allowsPictureInPicture={false}
        contentFit="cover"
        surfaceType={Platform.OS === "android" ? "textureView" : undefined}
      />
    </View>
  );
}

function HeroSlideItem({
  item,
  index,
  activeIndex,
  isMuted,
  onToggleMute,
  cardWidth,
  cardHeight,
  animationValue,
  onPress,
  isFocused = true,
  text = null,
}) {
  const hasVideo = Boolean(item.video && item.video.trim() !== "");
  const isVideo = hasVideo || isVideoUrl(item.image);
  const videoUri = hasVideo
    ? item.video.trim()
    : isVideoUrl(item.image)
    ? item.image.trim()
    : null;

  const innerParallaxStyle = useAnimatedStyle(() => {
    const v = animationValue ? animationValue.value : 0;
    const translateX = interpolate(
      v,
      [-1, 0, 1],
      [cardWidth * 0.25, 0, -cardWidth * 0.25],
      Extrapolation.CLAMP
    );
    const scale = interpolate(
      v,
      [-1, 0, 1],
      [1.08, 1, 1.08],
      Extrapolation.CLAMP
    );
    return {
      transform: [{ translateX }, { scale }],
    };
  });

  const dimOverlayStyle = useAnimatedStyle(() => {
    const v = animationValue ? animationValue.value : 0;
    const opacity = interpolate(
      v,
      [-1, 0, 1],
      [0.22, 0, 0.22],
      Extrapolation.CLAMP
    );
    return { opacity };
  });

  return (
    <View style={[styles.slideSlot, { height: cardHeight }]}>
      <Pressable
        style={[styles.slideItem, { width: cardWidth, height: cardHeight }]}
        onPress={onPress}
      >
        <Animated.View
          style={[{ width: cardWidth, height: cardHeight }, innerParallaxStyle]}
        >
          {isVideo && videoUri ? (
            <HeroVideoSlide
              // Memory: drop the video while Home is in the background (e.g. a PDP is open);
              // it reloads on return. Keeping it buffered behind the stack fed Android OOMs.
              source={isFocused ? videoUri : null}
              isActive={index === activeIndex}
              isMuted={isMuted}
              cardWidth={cardWidth}
              cardHeight={cardHeight}
            />
          ) : (
            <View style={[styles.mediaContainer, { width: cardWidth, height: cardHeight }]}>
              <Image
                source={{ uri: item.image || item.backgroundImage }}
                style={[styles.media, { width: cardWidth, height: cardHeight }]}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
            </View>
          )}
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.dimOverlay, dimOverlayStyle]}
        />
        {text ? <HeroSlideText title={text.title} subtitle={text.subtitle} /> : null}
        {isVideo && videoUri ? (
          <Pressable
            style={styles.muteButton}
            hitSlop={14}
            onPress={(e) => {
              e?.stopPropagation?.();
              onToggleMute();
            }}
          >
            <Ionicons
              name={isMuted ? "volume-mute" : "volume-high"}
              size={16}
              color="#fff"
            />
          </Pressable>
        ) : null}
      </Pressable>
    </View>
  );
}

function HeroPaginationDot({ isActive, onPress }) {
  const animatedDotStyle = useAnimatedStyle(() => {
    return {
      width: withTiming(isActive ? 20 : 4, {
        duration: 280,
        easing: Easing.out(Easing.cubic),
      }),
      backgroundColor: "rgb(90, 65, 63)",
      opacity: withTiming(isActive ? 1 : 0.25, {
        duration: 280,
        easing: Easing.out(Easing.cubic),
      }),
    };
  }, [isActive]);

  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
      style={styles.dotPressable}
    >
      <Animated.View style={[styles.dot, animatedDotStyle]} />
    </Pressable>
  );
}

// Module-level timestamp to prevent rapid multiple taps from opening multiple screens
let lastHeroBannerNavTime = 0;
const HERO_BANNER_DEBOUNCE_MS = 1000;

export default function HeroSlider() {
  const { width: windowWidth } = useWindowDimensions();
  // Responsive card width: fills screen with 16px margins on each side (windowWidth - 32), with max 600px on large screens
  const cardWidth = Math.min(Math.max(windowWidth - 32, 280), 600);
  const slideGap = 14;
  const itemStride = cardWidth + slideGap;
  const cardHeight = Math.round(cardWidth * BANNER_ASPECT_RATIO);

  const { data: rawData = [], isLoading, refetch } = useQuery({
    queryKey: ["home-component", "hero-slider", API_BASE_URL],
    queryFn: () => fetchHomeComponent("hero-slider"),
    staleTime: 1000 * 30,
    gcTime: 1000 * 60 * 60 * 24,
  });

  // Dashboard CMS fields (`subtitle`/`description`) take precedence; website banners
  // are used as fallback for video slides when app CMS fields are empty.
  const { data: websiteBanners = [] } = useQuery({
    queryKey: ["website-hero-banners"],
    queryFn: fetchWebsiteHeroBanners,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 60 * 24,
  });

  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const progress = useSharedValue(0);
  const carouselRef = useRef(null);
  const [isFocused, setIsFocused] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      refetch();
      return () => {
        setIsFocused(false);
      };
    }, [refetch])
  );

  const slides = useMemo(() => {
    const fetchedSlides = Array.isArray(rawData)
      ? rawData
      : Array.isArray(rawData?.data)
      ? rawData.data
      : [];
    const base = fetchedSlides.length > 0 ? fetchedSlides : DEFAULT_SLIDES;
    return base.map((slide) => ({
      ...slide,
      _heroText: heroSlideText(slide, websiteBanners),
    }));
  }, [rawData, websiteBanners]);

  if (isLoading) {
    return (
      <View style={[styles.wrapper, { height: cardHeight, justifyContent: "center" }]}>
        <Shimmer width={cardWidth} height={cardHeight} radius={20} />
      </View>
    );
  }

  if (slides.length === 0) return null;

  return (
    <View style={styles.wrapper}>
      <View style={[styles.cardContainer, { width: cardWidth, height: cardHeight }]}>
        <Carousel
          ref={carouselRef}
          loop={slides.length > 1}
          autoPlay={isFocused && slides.length > 1}
          autoPlayInterval={4200}
          scrollAnimationDuration={800}
          width={itemStride}
          height={cardHeight}
          style={{
            width: cardWidth,
            height: cardHeight,
            justifyContent: "center",
            alignItems: "center",
          }}
          data={slides}
          onSnapToItem={(index) => setActiveIndex(index)}
          onConfigurePanGesture={(gesture) => {
            gesture
              .activeOffsetX([-15, 15])
              .failOffsetY([-15, 15]);
          }}
          onProgressChange={(_, absoluteProgress) => {
            progress.value = absoluteProgress;
            if (slides.length > 0 && Number.isFinite(absoluteProgress)) {
              const nextIndex =
                ((Math.round(absoluteProgress) % slides.length) + slides.length) %
                slides.length;
              setActiveIndex((prev) => (prev === nextIndex ? prev : nextIndex));
            }
          }}
          renderItem={({ item, index, animationValue }) => (
            <HeroSlideItem
              item={item}
              index={index}
              activeIndex={activeIndex}
              isFocused={isFocused}
              isMuted={isMuted}
              onToggleMute={() => setIsMuted((prev) => !prev)}
              cardWidth={cardWidth}
              cardHeight={cardHeight}
              animationValue={animationValue}
              text={item._heroText}
              onPress={() => {
                const now = Date.now();
                if (now - lastHeroBannerNavTime < HERO_BANNER_DEBOUNCE_MS) {
                  return;
                }
                lastHeroBannerNavTime = now;

                pushPromoClick({
                  creative_name: item.title || item.name || "Home Hero Banner",
                  promo_id: String(
                    item.id || item.href || item.link || item.url || `hero_slide_${index + 1}`
                  ),
                  promo_name: item.title || item.name || "Hero Banner",
                  promo_position: `Slide ${index + 1}`,
                  location_id: "homepage",
                  source:
                    Platform.OS === "ios"
                      ? "iOS"
                      : Platform.OS === "android"
                      ? "Android"
                      : "Web",
                });
                const bannerTitle = item._heroText?.title || item.title || item.name || "Hero Banner";
                const resolvedCta =
                  item.cta ||
                  item.ctaText ||
                  item.buttonText ||
                  item.button_text ||
                  item._heroText?.cta ||
                  (bannerTitle && bannerTitle !== "Hero Banner" ? `Explore ${bannerTitle}` : "Explore Collection");
                trackBannerClicked({
                  bannerName: bannerTitle,
                  bannerCta: resolvedCta,
                  bannerId: String(
                    item.id || item.href || item.link || item.url || `hero_slide_${index + 1}`
                  ),
                });
                const target = item.href || item.link || item.url || "";
                if (target) {
                  router.push(`/${target.replace(/^\//, "")}`);
                }
              }}
            />
          )}
        />
      </View>

      {slides.length > 1 && (
        <View style={styles.pagination}>
          {slides.map((_, index) => (
            <HeroPaginationDot
              key={index}
              isActive={index === activeIndex}
              onPress={() => {
                setActiveIndex(index);
                carouselRef.current?.scrollTo({
                  index,
                  animated: true,
                });
              }}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: "center",
    marginTop: 12,
    marginBottom: 8,
  },
  cardContainer: {
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "transparent",
  },
  slideSlot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  slideItem: {
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "#1A0F0A",
  },
  dimOverlay: {
    backgroundColor: "#000000",
  },
  mediaContainer: {
    backgroundColor: "#000",
    position: "relative",
    overflow: "hidden",
  },
  media: {},
  textOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 190,
    paddingBottom: 22,
    paddingHorizontal: 48,
    alignItems: "center",
    justifyContent: "flex-end",
    zIndex: 20,
  },
  slideTitle: {
    fontFamily: Platform.OS === "web" ? "Abhaya Libre" : "AbhayaLibre-SemiBold",
    ...(Platform.OS === "web" ? { fontWeight: "600" } : {}),
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.4,
    color: "#FFFFFF",
    textAlign: "center",
    textTransform: "capitalize",
  },
  slideSubtitle: {
    marginTop: 4,
    fontFamily: "Figtree",
    fontWeight: "400",
    fontSize: 12,
    lineHeight: 17,
    color: "rgba(255, 255, 255, 0.95)",
    textAlign: "center",
  },
  muteButton: {
    position: "absolute",
    bottom: 12,
    right: 12,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 30,
  },
  pagination: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    marginTop: 12,
    marginBottom: 6,
    height: 12,
  },
  dotPressable: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 0,
    paddingVertical: 4,
  },
  dot: {
    height: 4,
    borderRadius: 9999,
  },
});
