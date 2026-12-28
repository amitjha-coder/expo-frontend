import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { router, useFocusEffect, useIsFocused } from "expo-router";
import { VideoView, useVideoPlayer } from "expo-video";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import Carousel from "react-native-reanimated-carousel";
import { fetchStyledVideos, API_BASE_URL } from "@/lib/api";
import { SIZES } from "@/constants/colors";
import { pushPromoClick, trackProductVideoViewed } from "@/lib/analytics";

const SPACING = 14;

function PaginationDot({ isActive, onPress }) {
  const animatedDotStyle = useAnimatedStyle(() => {
    return {
      width: withTiming(isActive ? 20 : 4, {
        duration: 260,
        easing: Easing.out(Easing.cubic),
      }),
      backgroundColor: "rgb(90, 65, 63)",
      opacity: withTiming(isActive ? 1 : 0.25, {
        duration: 260,
        easing: Easing.out(Easing.cubic),
      }),
    };
  }, [isActive]);

  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
      style={styles.dotPressable}
    >
      <Animated.View style={[styles.dot, animatedDotStyle]} />
    </Pressable>
  );
}

export default function VideoReelRow() {
  const { width: windowWidth } = useWindowDimensions();
  const viewportWidth = Math.min(windowWidth, 480);
  const cardWidth = Math.round(viewportWidth * 0.64);
  const cardHeight = Math.round(cardWidth * 1.58);
  const itemStride = cardWidth + SPACING;

  const playersRef = useRef({});
  const carouselRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const isFocused = useIsFocused();

  const { data: response, isLoading } = useQuery({
    queryKey: ["styledVideos", API_BASE_URL],
    queryFn: fetchStyledVideos,
    staleTime: __DEV__ ? 0 : 1000 * 60 * 15,
  });

  const reels = Array.isArray(response) ? response : (response?.videos || []);
  const validReels = reels.filter((r) => r.video && r.video.trim() !== "");

  /* Pause all videos when screen blurs */
  useFocusEffect(
    useCallback(() => {
      return () => {
        Object.values(playersRef.current).forEach((player) => {
          try {
            player?.pause();
          } catch {}
        });
        setIsMuted(true);
      };
    }, [])
  );

  const lastPressTime = useRef(0);

  const handleVideoPress = (idx) => {
    const now = Date.now();
    if (now - lastPressTime.current < 800) return;
    lastPressTime.current = now;

    const targetIdx = typeof idx === "number" ? idx : activeIndex;
    const currentReel = validReels[targetIdx];
    pushPromoClick({
      creative_name: "Styled By Lucira Video Reel",
      promo_id: String(currentReel?.id || targetIdx),
      promo_name: currentReel?.title || `Reel ${targetIdx + 1}`,
      promo_position: `Position ${targetIdx + 1}`,
      location_id: "homepage",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    trackProductVideoViewed({
      sectionName: "Styled By Lucira",
      productName: currentReel?.productTitle || currentReel?.title || `Reel ${targetIdx + 1}`,
      productId: String(currentReel?.productSku || currentReel?.productId || currentReel?.id || targetIdx),
      categoryName: currentReel?.category || "",
      categoryId: String(currentReel?.categoryId || currentReel?.category || ""),
    });

    Object.values(playersRef.current).forEach((player) => {
      try {
        player?.pause();
      } catch {}
    });

    setIsMuted(true);

    router.push({
      pathname: "/reel",
      params: { index: targetIdx },
    });
  };

  if (!isLoading && validReels.length === 0) {
    return null;
  }

  return (
    <View style={styles.sectionContainer}>
      {/* HEADER (SYNCED WITH SHOP BESTSELLERS) */}
      <View style={styles.headerWrap}>
        <Text role="heading" aria-level={2} style={styles.sectionTitle}>
          Styled By Lucira
        </Text>
      </View>

      {isLoading ? (
        <View style={styles.skeletonRow}>
          {[1, 2].map((k) => (
            <View
              key={k}
              style={[styles.skeletonCard, { width: cardWidth, height: cardHeight }]}
            />
          ))}
        </View>
      ) : validReels.length === 0 ? (
        <View style={[styles.emptyContainer, { height: cardHeight }]}>
          <Text style={styles.emptyText}>No videos available</Text>
        </View>
      ) : (
        <>
          <View style={[styles.carouselViewport, { width: windowWidth, height: cardHeight }]}>
            <Carousel
              ref={carouselRef}
              loop={validReels.length > 1}
              windowSize={3}
              width={itemStride}
              height={cardHeight}
              style={{
                width: windowWidth,
                height: cardHeight,
                justifyContent: "center",
                alignItems: "center",
              }}
              data={validReels}
              pagingEnabled
              snapEnabled
              scrollAnimationDuration={500}
              onConfigurePanGesture={(gesture) => {
                gesture.activeOffsetX([-12, 12]).failOffsetY([-12, 12]);
              }}
              onSnapToItem={(index) => setActiveIndex(index)}
              onProgressChange={(_, absoluteProgress) => {
                if (validReels.length > 0 && Number.isFinite(absoluteProgress)) {
                  const nextIndex =
                    ((Math.round(absoluteProgress) % validReels.length) +
                      validReels.length) %
                    validReels.length;
                  setActiveIndex((prev) => (prev === nextIndex ? prev : nextIndex));
                }
              }}
              renderItem={({ item, index, animationValue }) => (
                <ReelCard
                  item={item}
                  index={index}
                  activeIndex={activeIndex}
                  isMuted={isMuted}
                  setIsMuted={setIsMuted}
                  playersRef={playersRef}
                  onPress={() => handleVideoPress(index)}
                  isFocused={isFocused}
                  total={validReels.length}
                  cardWidth={cardWidth}
                  cardHeight={cardHeight}
                  itemStride={itemStride}
                  animationValue={animationValue}
                />
              )}
            />
          </View>

          {/* ANIMATED SLIDING PAGINATION DOTS */}
          {validReels.length > 1 && (
            <View style={styles.paginationRow}>
              {validReels.map((_, idx) => (
                <PaginationDot
                  key={idx}
                  isActive={idx === activeIndex}
                  onPress={() => {
                    setActiveIndex(idx);
                    carouselRef.current?.scrollTo({ index: idx, animated: true });
                  }}
                />
              ))}
            </View>
          )}
        </>
      )}
    </View>
  );
}

/* ================= CARD WITH GLASSMORPHISM CONTROLS ================= */

function ReelCard({
  item,
  index,
  activeIndex,
  isMuted,
  setIsMuted,
  playersRef,
  onPress,
  isFocused,
  cardWidth,
  cardHeight,
  itemStride,
  animationValue,
  total,
}) {
  const isActive = index === activeIndex;
  // Memory: only the active reel and its neighbours (wrapping, the carousel loops) hold a
  // video, and only while this screen is focused. This row is on Home and every PDP, so
  // without this each PDP left in the stack kept ~3 decoders + buffers alive → Android OOM.
  const rawDistance = Math.abs(index - activeIndex);
  const distance = total > 0 ? Math.min(rawDistance, total - rawDistance) : rawDistance;
  const shouldLoad = isFocused && distance <= 1;

  const player = useVideoPlayer(shouldLoad ? item.video : null, (p) => {
    p.loop = true;
    p.muted = true;
  });

  useEffect(() => {
    playersRef.current[index] = player;
    return () => {
      if (playersRef.current[index] === player) {
        delete playersRef.current[index];
      }
    };
  }, [index, player, playersRef]);

  useEffect(() => {
    if (!player) return;

    const enforceLoop = () => {
      try {
        player.loop = true;
        if (Platform.OS === "web" && player._mountedVideos) {
          player._mountedVideos.forEach((v) => {
            if (v) {
              v.loop = true;
              v.playsInline = true;
            }
          });
        }
      } catch {}
    };

    enforceLoop();
    const timer = setTimeout(enforceLoop, 250);

    const sub = player.addListener?.("playToEnd", () => {
      try {
        player.replay();
      } catch {
        try {
          player.currentTime = 0;
          player.play();
        } catch {}
      }
    });

    return () => {
      clearTimeout(timer);
      sub?.remove?.();
    };
  }, [player]);

  useEffect(() => {
    if (!player) return;

    try {
      if (isActive && isFocused) {
        player.muted = isMuted;
        player.play();
      } else {
        player.pause();
        player.muted = true;
      }
    } catch {}
  }, [isActive, isMuted, isFocused, player]);

  /* UI-thread Reanimated interpolation matching other home carousels */
  const cardAnimatedStyle = useAnimatedStyle(() => {
    const v = animationValue ? Math.abs(animationValue.value) : isActive ? 0 : 1;
    const scale = interpolate(v, [0, 1], [1, 0.94], Extrapolation.CLAMP);
    const opacity = interpolate(v, [0, 1], [1, 0.78], Extrapolation.CLAMP);
    return {
      transform: [{ scale }],
      opacity,
    };
  });

  const muteBtnAnimatedStyle = useAnimatedStyle(() => {
    const v = animationValue ? Math.abs(animationValue.value) : isActive ? 0 : 1;
    const opacity = interpolate(v, [0, 0.35], [1, 0], Extrapolation.CLAMP);
    const scale = interpolate(v, [0, 0.35], [1, 0.8], Extrapolation.CLAMP);
    return {
      opacity,
      transform: [{ scale }],
    };
  });

  return (
    <View style={[styles.slideSlot, { width: itemStride, height: cardHeight }]}>
      <Animated.View
        style={[
          styles.cardContainer,
          { width: cardWidth, height: cardHeight },
          cardAnimatedStyle,
        ]}
      >
        <View style={styles.card}>
          <VideoView
            player={player}
            style={styles.video}
            contentFit="cover"
            nativeControls={false}
            allowsPictureInPicture={false}
            pointerEvents="none"
          />

          {/* TAP TARGET OVERLAY TO OPEN REEL */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel="Open video reel"
          />

          {/* GLASSMORPHISM MUTE BUTTON */}
          {isActive && (
            <Animated.View
              style={[styles.muteBtnWrapper, muteBtnAnimatedStyle]}
              pointerEvents="box-none"
            >
              <Pressable
                style={({ pressed }) => [
                  styles.muteBtn,
                  pressed && { opacity: 0.8, transform: [{ scale: 0.95 }] },
                ]}
                hitSlop={12}
                onPress={(e) => {
                  e.stopPropagation?.();
                  setIsMuted((prev) => !prev);
                }}
              >
                <Ionicons
                  name={isMuted ? "volume-mute" : "volume-high"}
                  size={16}
                  color="#FFFFFF"
                />
              </Pressable>
            </Animated.View>
          )}
        </View>
      </Animated.View>
    </View>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  sectionContainer: {
    paddingVertical: Platform.OS === "ios" ? 32 : 28,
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
    letterSpacing: -0.2,
  },
  carouselViewport: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  slideSlot: {
    alignItems: "center",
    justifyContent: "center",
  },
  cardContainer: {
    overflow: "visible",
  },
  card: {
    width: "100%",
    height: "100%",
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "#1A0F0A",
    borderWidth: 0,
    borderColor: "transparent",
  },
  video: {
    width: "100%",
    height: "100%",
  },
  muteBtnWrapper: {
    position: "absolute",
    top: 14,
    right: 14,
    zIndex: 10,
  },
  muteBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255, 255, 255, 0.24)",
    borderWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      web: {
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
      },
    }),
  },
  paginationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    marginTop: 18,
  },
  dotPressable: {
    paddingVertical: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    height: 4,
    borderRadius: 9999,
  },
  skeletonRow: {
    paddingHorizontal: 16,
    flexDirection: "row",
    gap: SPACING,
  },
  skeletonCard: {
    borderRadius: 20,
    backgroundColor: "#F2ECE8",
  },
  emptyContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
  emptyText: {
    fontFamily: "Figtree",
    fontSize: 14,
    color: "#7C6A67",
  },
});
