import React, { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

const TIMING = { duration: 220, easing: Easing.out(Easing.cubic) };

/**
 * Visual on/off switch: the thumb slides and the track colour cross-fades.
 * It is display-only; the parent row owns the press (and the switch a11y role).
 * Default size 46x28 (cart); shipping passes 44x24 / padding 4 to match the website.
 */
export default function SmoothToggle({
  value,
  activeColor = "#8C5A4C",
  inactiveColor = "#EAE2DC",
  width = 46,
  height = 28,
  padding = 3,
}) {
  const thumb = height - padding * 2;
  const travel = width - padding * 2 - thumb;
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(value ? 1 : 0, TIMING);
  }, [value, progress]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [inactiveColor, activeColor]),
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * travel }],
  }));

  return (
    <Animated.View
      style={[styles.track, { width, height, borderRadius: height / 2, padding }, trackStyle]}
      pointerEvents="none"
    >
      <Animated.View
        style={[styles.thumb, { width: thumb, height: thumb, borderRadius: thumb / 2 }, thumbStyle]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  track: {
    justifyContent: "center",
  },
  thumb: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#270F05",
    shadowOpacity: 0.18,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
});
