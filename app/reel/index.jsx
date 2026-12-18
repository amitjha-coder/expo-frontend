import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  Platform,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  Share,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, router, useIsFocused } from "expo-router";
import { VideoView, useVideoPlayer } from "expo-video";
import { useQuery } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { useFocusStatusBar } from "@/hooks/useFocusStatusBar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useDispatch, useSelector } from "react-redux";
import * as Haptics from "expo-haptics";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  withSequence,
  runOnJS,
} from "react-native-reanimated";

import { fetchStyledVideos, toggleVideoLikeApi, toggleWishlistApi } from "@/lib/api";
import { addToWishlistLocal, removeFromWishlistLocal } from "@/store/slices/wishlistSlice";
import { pushPageView, pushPromoClick } from "@/lib/analytics";
import { COLORS, SIZES } from "@/constants/colors";

/* ================= SINGLE REEL ITEM ================= */

function ReelItem({
  item,
  index,
  activeIndex,
  width,
  height,
  insets,
  muted,
  likedMap,
  setLikedMap,
  isFocused,
}) {
  const isActive = index === activeIndex;
  const isCloseToActive = Math.abs(index - activeIndex) <= 1;

  const player = useVideoPlayer(isCloseToActive ? item.video : null, (p) => {
    p.loop = true;
    p.muted = muted;
  });

  /* Continuous loop enforcement */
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

    const sub = player.addListener?.('playToEnd', () => {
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

  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);

  /* Track playback progress & ensure loop */
  useEffect(() => {
    if (!player || !isActive || !isFocused) return;

    const interval = setInterval(() => {
      try {
        if (player.duration > 0) {
          setProgress(player.currentTime / player.duration);
          if (player.currentTime >= player.duration - 0.1) {
            player.replay();
          }
        }
      } catch {
        // player might be recycling
      }
    }, 200);

    return () => clearInterval(interval);
  }, [player, isActive, isFocused]);

  /* Synchronize Play/Pause with activeIndex and focus */
  useEffect(() => {
    if (!player) return;

    if (isActive && isFocused) {
      player.muted = muted;
      player.play();
      setIsPlaying(true);
    } else {
      player.pause();
      setIsPlaying(false);
      if (!isActive) {
        try {
          player.currentTime = 0;
        } catch {}
      }
    }
  }, [isActive, isFocused, player]);

  /* Synchronize Mute across reels */
  useEffect(() => {
    if (player) {
      player.muted = muted;
    }
  }, [muted, player]);

  /* Double-tap burst heart animation */
  const heartScale = useSharedValue(0);
  const heartOpacity = useSharedValue(0);
  const heartTranslateY = useSharedValue(0);

  const heartStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: heartScale.value },
      { translateY: heartTranslateY.value },
      { rotate: "-10deg" },
    ],
    opacity: heartOpacity.value,
  }));

  const triggerHeart = useCallback(() => {
    heartScale.value = 0;
    heartOpacity.value = 1;
    heartTranslateY.value = 0;

    heartScale.value = withSpring(1.3, { damping: 10, stiffness: 220 });
    heartTranslateY.value = withTiming(-40, { duration: 650 });
    heartOpacity.value = withTiming(0, { duration: 650 });
  }, [heartScale, heartOpacity, heartTranslateY]);

  /* Center play/pause indicator animation */
  const playPauseScale = useSharedValue(0);
  const playPauseOpacity = useSharedValue(0);
  const [playPauseIcon, setPlayPauseIcon] = useState("play");

  const playPauseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: playPauseScale.value }],
    opacity: playPauseOpacity.value,
  }));

  const triggerPlayPauseBadge = useCallback(
    (iconName) => {
      setPlayPauseIcon(iconName);
      playPauseScale.value = 0.7;
      playPauseOpacity.value = 0.95;

      playPauseScale.value = withSpring(1.05, { damping: 14, stiffness: 200 });
      playPauseOpacity.value = withTiming(0, { duration: 450 });
    },
    [playPauseScale, playPauseOpacity]
  );

  /* Small heart icon bounce on like */
  const smallHeartScale = useSharedValue(1);
  const smallHeartStyle = useAnimatedStyle(() => ({
    transform: [{ scale: smallHeartScale.value }],
  }));

  const triggerSmallHeart = useCallback(() => {
    smallHeartScale.value = withSequence(
      withTiming(0.8, { duration: 90 }),
      withSpring(1.35, { damping: 5, stiffness: 260 }),
      withSpring(1, { damping: 10, stiffness: 200 })
    );
  }, [smallHeartScale]);

  /* Likes state */
  const isLiked = !!likedMap[item.id];
  const [likeCount, setLikeCount] = useState(item.likes || 0);

  useEffect(() => {
    if (item.likes !== undefined) {
      setLikeCount(item.likes);
    }
  }, [item.likes]);

  const toggleLike = useCallback(async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } catch {}

    const newIsLiked = !isLiked;
    if (newIsLiked) triggerSmallHeart();

    const updated = {
      ...likedMap,
      [item.id]: newIsLiked,
    };
    setLikedMap(updated);
    await AsyncStorage.setItem("reelLikes", JSON.stringify(updated)).catch(() => {});

    const newCount = newIsLiked ? likeCount + 1 : Math.max(0, likeCount - 1);
    setLikeCount(newCount);

    try {
      await toggleVideoLikeApi(item.id, newIsLiked ? "increment" : "decrement");
    } catch (e) {
      console.log("Error syncing like", e);
    }
  }, [isLiked, likedMap, item.id, likeCount, triggerSmallHeart, setLikedMap]);

  /* Native gesture detection (Double-tap vs Single-tap) */
  const lastTapRef = useRef(0);
  const singleTapTimerRef = useRef(null);

  const handleTap = useCallback(() => {
    const now = Date.now();
    const DOUBLE_TAP_DELAY = 280;

    if (now - lastTapRef.current < DOUBLE_TAP_DELAY) {
      /* Double Tap -> Cancel Single Tap (Prevents accidental pause!) */
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }

      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      } catch {}

      triggerHeart();
      if (!isLiked) {
        toggleLike();
      }
    } else {
      /* Single Tap -> Wait briefly to confirm it isn't the first tap of a double tap */
      singleTapTimerRef.current = setTimeout(() => {
        if (!player) return;

        if (player.playing) {
          player.pause();
          setIsPlaying(false);
          triggerPlayPauseBadge("pause");
        } else {
          player.play();
          setIsPlaying(true);
          triggerPlayPauseBadge("play");
        }
        singleTapTimerRef.current = null;
      }, DOUBLE_TAP_DELAY);
    }

    lastTapRef.current = now;
  }, [player, isLiked, toggleLike, triggerHeart, triggerPlayPauseBadge]);

  const handleShare = useCallback(async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      await Share.share({
        message: `Check out this gorgeous look styled on Lucira! ${item.video}`,
      });
    } catch (error) {
      console.log("Share error:", error);
    }
  }, [item.video]);

  const hasProducts = Array.isArray(item.products) && item.products.length > 0;

  return (
    <View style={[styles.reel, { width, height }]}>
      {/* NATIVE VIDEO VIEW */}
      {isCloseToActive && (
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          nativeControls={false}
          allowsPictureInPicture={false}
        />
      )}

      {/* FULL SCREEN TAP TARGET FOR GESTURES */}
      <Pressable style={StyleSheet.absoluteFill} onPress={handleTap} />

      {/* TOP SCRIM GRADIENT */}
      <LinearGradient
        colors={["rgba(0, 0, 0, 0.65)", "rgba(0, 0, 0, 0.2)", "transparent"]}
        style={styles.topGradient}
        pointerEvents="none"
      />

      {/* BOTTOM SCRIM GRADIENT */}
      <LinearGradient
        colors={[
          "transparent",
          "rgba(0, 0, 0, 0.25)",
          "rgba(0, 0, 0, 0.72)",
          "rgba(0, 0, 0, 0.92)",
        ]}
        locations={[0, 0.35, 0.7, 1]}
        style={styles.bottomGradient}
        pointerEvents="none"
      />

      {/* DOUBLE TAP BURST HEART */}
      <Animated.View style={[styles.burstHeartContainer, heartStyle]} pointerEvents="none">
        <Ionicons name="heart" size={105} color="#FFFFFF" style={styles.burstHeartGlow} />
      </Animated.View>

      {/* SINGLE TAP PLAY / PAUSE BADGE */}
      <Animated.View style={[styles.playPauseContainer, playPauseStyle]} pointerEvents="none">
        <View style={styles.playPauseGlass}>
          <Ionicons
            name={playPauseIcon === "pause" ? "pause" : "play"}
            size={36}
            color="#FFFFFF"
            style={{ marginLeft: playPauseIcon === "play" ? 3 : 0 }}
          />
        </View>
      </Animated.View>

      {/* RIGHT SIDE ACTIONS COLUMN */}
      <View
        style={[
          styles.sideActionsColumn,
          {
            bottom: (hasProducts ? 120 : 48) + insets.bottom,
          },
        ]}
        pointerEvents="box-none"
      >
        {/* LIKE BUTTON */}
        <Pressable
          style={styles.actionBtn}
          hitSlop={10}
          onPress={toggleLike}
        >
          <Animated.View style={smallHeartStyle}>
            <Ionicons
              name={isLiked ? "heart" : "heart-outline"}
              size={32}
              color={isLiked ? "#FF3B5C" : "#FFFFFF"}
              style={styles.iconDropShadow}
            />
          </Animated.View>
          <Text style={styles.actionCountText}>{likeCount}</Text>
        </Pressable>

        {/* SHARE BUTTON */}
        <Pressable
          style={styles.actionBtn}
          hitSlop={10}
          onPress={handleShare}
        >
          <Feather
            name="send"
            size={27}
            color="#FFFFFF"
            style={[styles.iconDropShadow, { transform: [{ rotate: "15deg" }] }]}
          />
          <Text style={styles.actionLabelText}>Share</Text>
        </Pressable>
      </View>

      {/* BOTTOM LEFT DETAILS & PRODUCT STRIP */}
      <View
        style={[
          styles.bottomOverlay,
          {
            bottom: insets.bottom + (hasProducts ? 14 : 20),
          },
        ]}
        pointerEvents="box-none"
      >
        {/* REEL TITLE & BRAND TAG (CAPITALIZED) */}
        <View style={styles.reelMetaContainer} pointerEvents="box-none">
          <View style={styles.brandTagPill}>
            <Text style={styles.brandTagText}>Styled by Lucira</Text>
          </View>
          {item.title ? (
            <Text style={styles.reelTitleText} numberOfLines={2}>
              {item.title}
            </Text>
          ) : null}
        </View>

        {/* LINKED PRODUCTS CAROUSEL */}
        {hasProducts && (
          <View style={styles.productCarouselWrapper} pointerEvents="box-none">
            <FlatList
              data={item.products}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.productListContent}
              keyExtractor={(p, i) => String(p.id || `prod-${i}`)}
              renderItem={({ item: product }) => (
                <ReelProductCard product={product} />
              )}
            />
          </View>
        )}
      </View>

      {/* BOTTOM SLIM PROGRESS BAR */}
      <View style={[styles.progressBarTrack, { bottom: insets.bottom > 0 ? insets.bottom - 2 : 0 }]}>
        <View
          style={[
            styles.progressBarFill,
            { width: `${Math.min(100, Math.max(0, progress * 100))}%` },
          ]}
        />
      </View>
    </View>
  );
}

/* ================= REEL PRODUCT CARD ================= */

function ReelProductCard({ product }) {
  const dispatch = useDispatch();
  const [wishlistLoading, setWishlistLoading] = useState(false);

  const wishlistItems = useSelector((state) => state.wishlist?.items) || [];
  const productId = product.url ? product.url.split("/").pop() : "";

  const isWishlisted = wishlistItems.some(
    (w) => w.id === productId || w.handle === productId
  );

  const handleToggleWishlist = async () => {
    if (!productId || wishlistLoading) return;
    setWishlistLoading(true);

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      await toggleWishlistApi({
        productId,
        variantId: null,
      });

      if (isWishlisted) {
        dispatch(removeFromWishlistLocal(productId));
      } else {
        dispatch(
          addToWishlistLocal({
            id: productId,
            handle: productId,
            title: product.title,
            image: product.image,
          })
        );
      }
    } catch (err) {
      console.log("Toggle wishlist error", err);
    } finally {
      setWishlistLoading(false);
    }
  };

  const handleProductPress = () => {
    if (productId) {
      pushPromoClick({
        creative_name: "Reel Product Click",
        promo_id: String(productId),
        promo_name: product.title || "Reel Product",
        location_id: "reels_feed",
        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
      });
      router.push(`/products/${productId}`);
    }
  };

  return (
    <Pressable
      style={({ pressed }) => [
        styles.productCard,
        pressed && { opacity: 0.92, transform: [{ scale: 0.985 }] },
      ]}
      onPress={handleProductPress}
    >
      {product.image ? (
        <Image
          source={{ uri: product.image }}
          style={styles.productImage}
          contentFit="cover"
          transition={200}
        />
      ) : (
        <View style={[styles.productImage, { backgroundColor: "#F3ECE9" }]} />
      )}

      <View style={styles.productInfo}>
        <Text numberOfLines={1} style={styles.productTitle}>
          {product.title}
        </Text>
        <Text style={styles.productPrice}>{product.price}</Text>
      </View>

      <Pressable
        hitSlop={8}
        onPress={handleToggleWishlist}
        disabled={wishlistLoading}
        style={styles.productWishlistBtn}
      >
        <Ionicons
          name={isWishlisted ? "heart" : "heart-outline"}
          size={19}
          color={isWishlisted ? "#FF3B5C" : "#5A413F"}
        />
      </Pressable>
    </Pressable>
  );
}

/* ================= MAIN REEL SCREEN ================= */

export default function ReelScreen() {
  useFocusStatusBar("light");
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const flatListRef = useRef(null);
  const isFocused = useIsFocused();

  const { index } = useLocalSearchParams();
  const startIndex = Math.max(0, Number(index || 0));

  const [activeIndex, setActiveIndex] = useState(startIndex);
  const [muted, setMuted] = useState(false);
  const [likedMap, setLikedMap] = useState({});

  useEffect(() => {
    pushPageView({
      page_name: "Reels",
      location_id: "reels_feed",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  const { data: response, isLoading } = useQuery({
    queryKey: ["styledVideos"],
    queryFn: fetchStyledVideos,
    refetchInterval: 6000,
  });

  const reels = Array.isArray(response) ? response : response?.videos || [];
  const validReels = reels.filter((r) => r.video && r.video.trim() !== "");

  useEffect(() => {
    if (!isLoading && validReels.length === 0) {
      router.replace("/");
    }
  }, [isLoading, validReels.length]);

  /* Load stored likes */
  useEffect(() => {
    AsyncStorage.getItem("reelLikes")
      .then((res) => {
        if (res) {
          try {
            setLikedMap(JSON.parse(res));
          } catch (e) {
            console.warn("Failed to parse reelLikes:", e);
          }
        }
      })
      .catch(() => {});
  }, []);

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems?.length > 0 && typeof viewableItems[0].index === "number") {
      setActiveIndex(viewableItems[0].index);
    }
  }).current;

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar style="light" translucent backgroundColor="transparent" />
        <Text style={styles.loadingText}>Loading Reels...</Text>
      </View>
    );
  }

  if (validReels.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <StatusBar style="light" translucent backgroundColor="transparent" />

      {/* VERTICAL REEL FLATLIST (REVERTED TO ORIGINAL SCROLL) */}
      <FlatList
        ref={flatListRef}
        data={validReels}
        snapToInterval={height}
        snapToAlignment="start"
        disableIntervalMomentum={true}
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        initialScrollIndex={startIndex}
        getItemLayout={(_, i) => ({
          length: height,
          offset: height * i,
          index: i,
        })}
        onScrollToIndexFailed={(info) => {
          setTimeout(() => {
            flatListRef.current?.scrollToIndex({ index: info.index, animated: false });
          }, 100);
        }}
        viewabilityConfig={{
          itemVisiblePercentThreshold: 80,
        }}
        onViewableItemsChanged={onViewableItemsChanged}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item, index }) => (
          <ReelItem
            item={item}
            index={index}
            activeIndex={activeIndex}
            width={width}
            height={height}
            insets={insets}
            muted={muted}
            likedMap={likedMap}
            setLikedMap={setLikedMap}
            isFocused={isFocused}
          />
        )}
      />

      {/* TOP FLOATING GLASS HEADER (NO TITLE) */}
      <View
        style={[
          styles.topHeaderBar,
          {
            top: insets.top + (Platform.OS === "ios" ? 8 : 14),
          },
        ]}
        pointerEvents="box-none"
      >
        <Pressable
          style={({ pressed }) => [
            styles.topCircleBtn,
            pressed && { opacity: 0.8, transform: [{ scale: 0.94 }] },
          ]}
          hitSlop={12}
          onPress={() => {
            try {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            } catch {}
            router.back();
          }}
        >
          <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.topCircleBtn,
            pressed && { opacity: 0.8, transform: [{ scale: 0.94 }] },
          ]}
          hitSlop={12}
          onPress={() => {
            try {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            } catch {}
            setMuted((prev) => !prev);
          }}
        >
          <Ionicons
            name={muted ? "volume-mute" : "volume-high"}
            size={18}
            color="#FFFFFF"
          />
        </Pressable>
      </View>
    </View>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  reel: {
    backgroundColor: "#000000",
    overflow: "hidden",
  },
  video: {
    width: "100%",
    height: "100%",
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#000000",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    color: "#FFFFFF",
    fontFamily: "Figtree",
    fontSize: 14,
    letterSpacing: 0.4,
  },

  /* Top Gradients & Scrims */
  topGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 140,
  },
  bottomGradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 320,
  },

  /* Top Header Bar */
  topHeaderBar: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 40,
  },
  topCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(0, 0, 0, 0.38)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      web: {
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
      },
    }),
  },

  /* Burst Heart on Double Tap */
  burstHeartContainer: {
    position: "absolute",
    top: "38%",
    alignSelf: "center",
    zIndex: 25,
  },
  burstHeartGlow: {
    shadowColor: "#FF3B5C",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.6,
    shadowRadius: 18,
  },

  /* Play / Pause Indicator */
  playPauseContainer: {
    position: "absolute",
    top: "42%",
    alignSelf: "center",
    zIndex: 26,
  },
  playPauseGlass: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      web: {
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
      },
    }),
  },

  /* Right Side Actions Column */
  sideActionsColumn: {
    position: "absolute",
    right: 14,
    alignItems: "center",
    gap: 18,
    zIndex: 30,
  },
  actionBtn: {
    alignItems: "center",
    justifyContent: "center",
  },
  actionCountText: {
    color: "#FFFFFF",
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 4,
    textShadowColor: "rgba(0, 0, 0, 0.75)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  actionLabelText: {
    color: "#FFFFFF",
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "500",
    marginTop: 4,
    textShadowColor: "rgba(0, 0, 0, 0.75)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  iconDropShadow: {
    textShadowColor: "rgba(0, 0, 0, 0.65)",
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 4,
  },

  /* Bottom Left Overlay */
  bottomOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 30,
  },
  reelMetaContainer: {
    paddingHorizontal: 16,
    marginBottom: 12,
    maxWidth: "80%",
  },
  brandTagPill: {
    alignSelf: "flex-start",
    paddingVertical: 3.5,
    paddingHorizontal: 9,
    borderRadius: 6,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    marginBottom: 6,
    ...Platform.select({
      web: {
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
      },
    }),
  },
  brandTagText: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
    color: "#FFFFFF",
    letterSpacing: 0.2,
    textTransform: "capitalize",
  },
  reelTitleText: {
    fontFamily: "Figtree",
    fontSize: 14.5,
    fontWeight: "600",
    color: "#FFFFFF",
    lineHeight: 20,
    textShadowColor: "rgba(0, 0, 0, 0.8)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },

  /* Linked Product Cards */
  productCarouselWrapper: {
    width: "100%",
  },
  productListContent: {
    paddingHorizontal: 16,
    gap: 10,
  },
  productCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    borderRadius: 14,
    padding: 8,
    width: 250,
    gap: 10,
    ...Platform.select({
      ios: {
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.18,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
      web: {
        boxShadow: "0 4px 14px rgba(0,0,0,0.22)",
      },
    }),
  },
  productImage: {
    width: 46,
    height: 46,
    borderRadius: 8,
    backgroundColor: "#F7F2EF",
  },
  productInfo: {
    flex: 1,
    justifyContent: "center",
  },
  productTitle: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "600",
    color: "#270F05",
    lineHeight: 16,
  },
  productPrice: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "700",
    color: "#5A413F",
    marginTop: 2,
  },
  productWishlistBtn: {
    padding: 6,
  },

  /* Edge Playback Progress Bar */
  progressBarTrack: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 2.5,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    zIndex: 35,
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#FFFFFF",
  },
});
