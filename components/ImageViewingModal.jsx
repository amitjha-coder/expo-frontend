import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Gallery, fitContainer, useImageResolution } from "react-native-zoom-toolkit";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import VideoSlide from "./VideoSlide";

/*
 * PDP fullscreen media viewer, built on react-native-zoom-toolkit's <Gallery>
 * (Reanimated 4 + Gesture Handler): swipe between items, pinch / double-tap zoom with
 * pan while zoomed, tap a screen edge to step, pull down to close.
 * Same props as before: images [{ uri } | { type: "video", uri, posterUri }],
 * imageIndex, visible, onRequestClose, animationType.
 */

const BG_COLOR = "#0D0B0A";
const MAX_SCALE = 4;
const THUMB_SIZE = 54;
const THUMB_GAP = 8;
const GAP = 16;
const PULL_CLOSE_DISTANCE = 120;
const PULL_CLOSE_VELOCITY = 900;

// Sizes the photo to its real aspect ratio inside the stage; Gallery measures this
// child to bound zoom and pan, so it must be the fitted size, not the whole stage.
function GalleryPhoto({ uri, stageWidth, stageHeight }) {
  const { resolution } = useImageResolution({ uri });
  const aspect = resolution && resolution.height ? resolution.width / resolution.height : 1;
  const size = fitContainer(aspect, { width: stageWidth, height: stageHeight });
  return (
    <Image
      source={{ uri }}
      style={{ width: size.width, height: size.height }}
      contentFit="contain"
      cachePolicy="memory-disk"
      transition={150}
      accessibilityIgnoresInvertColors
    />
  );
}

export default function ImageViewingModal({
  images = [],
  imageIndex = 0,
  visible = false,
  onRequestClose,
  animationType = "fade",
}) {
  if (!visible || !images?.length) return null;
  // Mounted only while open, so every open starts at imageIndex with zoom reset.
  return (
    <ViewerBody
      images={images}
      imageIndex={imageIndex}
      onRequestClose={onRequestClose}
      animationType={animationType}
    />
  );
}

function ViewerBody({ images, imageIndex, onRequestClose, animationType }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const galleryRef = useRef(null);
  const thumbsRef = useRef(null);

  const total = images?.length || 0;
  const startIndex = Math.min(Math.max(0, imageIndex), Math.max(0, total - 1));
  const [activeIndex, setActiveIndex] = useState(startIndex);
  const [isZoomed, setIsZoomed] = useState(false);

  const isActiveVideo = images?.[activeIndex]?.type === "video";
  const headerHeight = 56;
  const footerHeight = total > 1 ? 84 : 24;
  const stageHeight = Math.max(240, height - insets.top - insets.bottom - headerHeight - footerHeight);

  // Pull-to-close: the backdrop and chrome fade as the photo is dragged down.
  const pullProgress = useSharedValue(0);
  const chromeStyle = useAnimatedStyle(() => ({ opacity: 1 - pullProgress.value }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: 1 - pullProgress.value * 0.85 }));

  const scrollThumbsTo = useCallback(
    (idx, animated) => {
      thumbsRef.current?.scrollTo({
        x: Math.max(0, idx * (THUMB_SIZE + THUMB_GAP) - width / 2 + THUMB_SIZE / 2),
        animated,
      });
    },
    [width]
  );

  // Bring the opening item's thumbnail into view once the strip has laid out.
  useEffect(() => {
    const id = requestAnimationFrame(() => scrollThumbsTo(startIndex, false));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleIndexChange = useCallback(
    (idx) => {
      setActiveIndex(idx);
      setIsZoomed(false);
      scrollThumbsTo(idx, true);
    },
    [scrollThumbsTo]
  );

  const goTo = useCallback(
    (idx) => {
      if (!total) return;
      const clamped = Math.min(Math.max(0, idx), total - 1);
      galleryRef.current?.setIndex(clamped);
      handleIndexChange(clamped);
    },
    [total, handleIndexChange]
  );

  const close = useCallback(() => onRequestClose?.(), [onRequestClose]);

  // Runs on the UI thread (Gallery calls it from an animated reaction).
  const handleVerticalPull = useCallback(
    ({ translateY, released, velocityY }) => {
      "worklet";
      const down = Math.max(0, translateY);
      if (released) {
        if (down > PULL_CLOSE_DISTANCE || velocityY > PULL_CLOSE_VELOCITY) {
          scheduleOnRN(close);
        } else {
          pullProgress.set(withTiming(0, { duration: 180 }));
        }
        return;
      }
      pullProgress.set(Math.min(1, down / (PULL_CLOSE_DISTANCE * 2.5)));
    },
    [close, pullProgress]
  );

  const renderItem = useCallback(
    (item, index) =>
      item?.type === "video" ? (
        <View style={{ width, height: stageHeight }}>
          <VideoSlide source={item.uri} isActive={index === activeIndex} style={{ backgroundColor: BG_COLOR }} />
        </View>
      ) : (
        <GalleryPhoto uri={item?.uri} stageWidth={width} stageHeight={stageHeight} />
      ),
    [width, stageHeight, activeIndex]
  );

  return (
    <Modal
      visible
      transparent
      animationType={animationType}
      statusBarTranslucent
      onRequestClose={onRequestClose}
    >
      <GestureHandlerRootView style={styles.root}>
        <StatusBar barStyle="light-content" backgroundColor={BG_COLOR} />
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]} />
        <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
          {/* Top Bar */}
          <Animated.View style={[styles.topBar, { height: headerHeight }, chromeStyle]}>
            <View style={styles.counterPill}>
              <Text style={styles.counterText}>
                {activeIndex + 1} / {total}
              </Text>
            </View>

            <View style={styles.topActions}>
              {isZoomed && !isActiveVideo && (
                <Pressable
                  onPress={() => {
                    galleryRef.current?.reset(true);
                    setIsZoomed(false);
                  }}
                  style={styles.resetPill}
                  accessibilityRole="button"
                  accessibilityLabel="Reset zoom"
                  hitSlop={8}
                >
                  <Text style={styles.resetText}>1x</Text>
                </Pressable>
              )}
              <Pressable
                onPress={close}
                style={[styles.iconBtn, styles.closeBtn]}
                accessibilityRole="button"
                accessibilityLabel="Close gallery"
                hitSlop={8}
              >
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </Pressable>
            </View>
          </Animated.View>

          {/* Main stage */}
          <View style={[styles.stage, { width, height: stageHeight }]}>
            <Gallery
              ref={galleryRef}
              data={images}
              initialIndex={startIndex}
              keyExtractor={(item, idx) => `${item?.uri || "media"}-${idx}`}
              renderItem={renderItem}
              gap={GAP}
              maxScale={MAX_SCALE}
              windowSize={3}
              zoomEnabled={!isActiveVideo}
              tapOnEdgeToItem
              onIndexChange={handleIndexChange}
              onZoomBegin={() => setIsZoomed(true)}
              onZoomEnd={() => setIsZoomed(false)}
              onVerticalPull={handleVerticalPull}
            />

            {total > 1 && !isZoomed && activeIndex > 0 && (
              <Pressable
                onPress={() => goTo(activeIndex - 1)}
                style={[styles.navArrow, styles.navArrowLeft]}
                accessibilityRole="button"
                accessibilityLabel="Previous image"
                hitSlop={10}
              >
                <Ionicons name="chevron-back" size={20} color="#FFFFFF" />
              </Pressable>
            )}

            {total > 1 && !isZoomed && activeIndex < total - 1 && (
              <Pressable
                onPress={() => goTo(activeIndex + 1)}
                style={[styles.navArrow, styles.navArrowRight]}
                accessibilityRole="button"
                accessibilityLabel="Next image"
                hitSlop={10}
              >
                <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
              </Pressable>
            )}
          </View>

          {/* Bottom Thumbnail Strip */}
          {total > 1 ? (
            <Animated.View style={[styles.footer, { height: footerHeight }, chromeStyle]}>
              <ScrollView
                ref={thumbsRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.thumbsRow}
              >
                {images.map((img, idx) => {
                  const selected = idx === activeIndex;
                  const thumbUri = img?.type === "video" ? img.posterUri : img?.uri;
                  return (
                    <Pressable
                      key={`${img?.uri || idx}-${idx}`}
                      onPress={() => goTo(idx)}
                      style={[styles.thumb, selected && styles.thumbActive]}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                    >
                      {thumbUri ? (
                        <Image
                          source={{ uri: thumbUri }}
                          style={styles.thumbImg}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                        />
                      ) : null}
                      {img?.type === "video" && (
                        <View style={styles.thumbPlayBadge}>
                          <Ionicons name="play" size={11} color="#FFFFFF" />
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </Animated.View>
          ) : (
            <View style={{ height: footerHeight }} />
          )}
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  backdrop: {
    backgroundColor: BG_COLOR,
  },
  container: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 20,
  },
  counterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  counterText: {
    fontFamily: "Figtree",
    fontSize: 13,
    fontWeight: "600",
    color: "#FFFFFF",
    includeFontPadding: false,
  },
  topActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
    ...(Platform.OS === "web" ? { cursor: "pointer" } : null),
  },
  closeBtn: {
    marginLeft: 4,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  resetPill: {
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  resetText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
    includeFontPadding: false,
  },
  stage: {
    position: "relative",
    overflow: "hidden",
  },
  navArrow: {
    position: "absolute",
    top: "50%",
    marginTop: -20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(24, 20, 19, 0.55)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.28)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 15,
  },
  navArrowLeft: {
    left: 12,
  },
  navArrowRight: {
    right: 12,
  },
  footer: {
    justifyContent: "center",
    paddingVertical: 10,
  },
  thumbsRow: {
    paddingHorizontal: 16,
    gap: THUMB_GAP,
    alignItems: "center",
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: 8,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.22)",
    opacity: 0.55,
  },
  thumbActive: {
    borderColor: "#FFFFFF",
    opacity: 1,
  },
  thumbImg: {
    width: "100%",
    height: "100%",
  },
  thumbPlayBadge: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: 22,
    height: 22,
    marginTop: -11,
    marginLeft: -11,
    borderRadius: 11,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
});
