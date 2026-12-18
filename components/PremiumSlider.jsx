import React, { useCallback, useEffect, useMemo } from "react";
import { View, StyleSheet, Platform } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";

const THUMB_SIZE = 28;
const TRACK_HEIGHT = 6;

const SPRING_CONFIG = {
  damping: 22,
  stiffness: 280,
  mass: 0.6,
};

/**
 * UI-thread smooth slider powered by Reanimated + Gesture Handler.
 *
 * - Thumb & active track update directly on the UI thread at 60/120fps.
 * - JS state (`onValueChange`) only fires when the snapped `step` actually changes,
 *   avoiding React re-render feedback loops and frame drops during drag.
 * - Releases with a crisp spring snap to the nearest step + subtle haptic tick.
 */
export default function PremiumSlider({
  minimumValue = 2000,
  maximumValue = 19000,
  step = 500,
  value = 10000,
  onValueChange,
  onDragChange,
  minimumTrackTintColor = "#594340",
  maximumTrackTintColor = "#E8E1DC",
  thumbTintColor = "#594340",
  style,
}) {
  const trackWidth = useSharedValue(0);
  const progress = useSharedValue(
    Math.min(1, Math.max(0, (value - minimumValue) / (maximumValue - minimumValue)))
  );
  const isDragging = useSharedValue(false);
  const thumbScale = useSharedValue(1);
  const lastReported = useSharedValue(value);

  const emitStepChange = useCallback(
    (nextVal) => {
      if (Platform.OS !== "web") {
        Haptics.selectionAsync().catch(() => {});
      }
      onValueChange?.(nextVal);
    },
    [onValueChange]
  );

  const emitDragChange = useCallback(
    (dragging) => {
      onDragChange?.(dragging);
    },
    [onDragChange]
  );

  // Sync external changes (preset buttons, milestone taps, focus reset) smoothly
  useEffect(() => {
    if (isDragging.get()) return;
    const clamped = Math.min(maximumValue, Math.max(minimumValue, value));
    const ratio = (clamped - minimumValue) / (maximumValue - minimumValue);
    lastReported.set(clamped);
    progress.set(withSpring(ratio, SPRING_CONFIG));
  }, [value, minimumValue, maximumValue, isDragging, lastReported, progress]);

  const handleLayout = useCallback(
    (e) => {
      const w = e.nativeEvent.layout.width;
      if (w > 0) {
        trackWidth.set(w);
      }
    },
    [trackWidth]
  );

  const gesture = useMemo(() => {
    const range = maximumValue - minimumValue;

    const panGesture = Gesture.Pan()
      .activeOffsetX([-3, 3])
      .failOffsetY([-22, 22])
      .hitSlop({ top: 18, bottom: 18, left: 16, right: 16 })
      .onStart((e) => {
        "worklet";
        isDragging.set(true);
        thumbScale.set(withTiming(1.16, { duration: 110 }));
        runOnJS(emitDragChange)(true);

        const w = trackWidth.get();
        if (w <= 0) return;
        const ratio = Math.min(1, Math.max(0, e.x / w));
        progress.set(ratio);

        const raw = minimumValue + ratio * range;
        const snapped = Math.min(
          maximumValue,
          Math.max(minimumValue, Math.round((raw - minimumValue) / step) * step + minimumValue)
        );
        if (snapped !== lastReported.get()) {
          lastReported.set(snapped);
          runOnJS(emitStepChange)(snapped);
        }
      })
      .onUpdate((e) => {
        "worklet";
        const w = trackWidth.get();
        if (w <= 0) return;
        const ratio = Math.min(1, Math.max(0, e.x / w));
        progress.set(ratio);

        const raw = minimumValue + ratio * range;
        const snapped = Math.min(
          maximumValue,
          Math.max(minimumValue, Math.round((raw - minimumValue) / step) * step + minimumValue)
        );
        if (snapped !== lastReported.get()) {
          lastReported.set(snapped);
          runOnJS(emitStepChange)(snapped);
        }
      })
      .onFinalize(() => {
        "worklet";
        const snappedRatio = (lastReported.get() - minimumValue) / range;
        progress.set(withSpring(snappedRatio, SPRING_CONFIG));
        thumbScale.set(withTiming(1, { duration: 140 }));
        if (isDragging.get()) {
          isDragging.set(false);
          runOnJS(emitDragChange)(false);
        }
      });

    const tapGesture = Gesture.Tap()
      .hitSlop({ top: 18, bottom: 18, left: 12, right: 12 })
      .onEnd((e) => {
        "worklet";
        const w = trackWidth.get();
        if (w <= 0) return;
        const ratio = Math.min(1, Math.max(0, e.x / w));
        const raw = minimumValue + ratio * range;
        const snapped = Math.min(
          maximumValue,
          Math.max(minimumValue, Math.round((raw - minimumValue) / step) * step + minimumValue)
        );
        const snappedRatio = (snapped - minimumValue) / range;
        progress.set(withSpring(snappedRatio, SPRING_CONFIG));
        if (snapped !== lastReported.get()) {
          lastReported.set(snapped);
          runOnJS(emitStepChange)(snapped);
        }
      });

    return Gesture.Race(panGesture, tapGesture);
  }, [
    minimumValue,
    maximumValue,
    step,
    trackWidth,
    progress,
    isDragging,
    thumbScale,
    lastReported,
    emitDragChange,
    emitStepChange,
  ]);

  const activeTrackStyle = useAnimatedStyle(() => {
    const w = trackWidth.get();
    const p = progress.get();
    return {
      width: w > 0 ? p * w : `${p * 100}%`,
    };
  });

  const thumbStyle = useAnimatedStyle(() => {
    const w = trackWidth.get();
    const p = progress.get();
    const tx = w > 0 ? p * w - THUMB_SIZE / 2 : 0;
    return {
      transform: [{ translateX: tx }, { scale: thumbScale.get() }],
      opacity: w > 0 ? 1 : 0,
    };
  });

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={[styles.container, style]}
        onLayout={handleLayout}
        accessible
        accessibilityRole="adjustable"
        accessibilityValue={{ min: minimumValue, max: maximumValue, now: value }}
      >
        <View style={[styles.track, { backgroundColor: maximumTrackTintColor }]}>
          <Animated.View
            style={[
              styles.activeTrack,
              { backgroundColor: minimumTrackTintColor },
              activeTrackStyle,
            ]}
          />
        </View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.thumb,
            { backgroundColor: thumbTintColor },
            thumbStyle,
          ]}
        />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    height: 44,
    justifyContent: "center",
    ...(Platform.OS === "web" ? { cursor: "pointer", userSelect: "none", touchAction: "pan-y" } : {}),
  },
  track: {
    width: "100%",
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    overflow: "hidden",
  },
  activeTrack: {
    height: "100%",
    borderRadius: TRACK_HEIGHT / 2,
  },
  thumb: {
    position: "absolute",
    left: 0,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    shadowColor: "#270F05",
    shadowOpacity: 0.22,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 5,
  },
});
