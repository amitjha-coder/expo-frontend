import { Animated, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import { SKELETON } from "@/constants/skeleton";

/**
 * Skeleton block with a moving shimmer band.
 * width / height accept numbers or percentages ("100%"); pass `style={{ aspectRatio: 1 }}`
 * with no height for square image placeholders.
 */
export default function Shimmer({ width, height, radius, borderRadius, delay = 0, style }) {
  // Several screens pass `borderRadius`; accept it as an alias so their corners apply.
  const cornerRadius = radius ?? borderRadius ?? 14;
  const translateX = useRef(new Animated.Value(-1)).current;
  // Measured width drives the band travel, so % widths animate correctly too.
  const [measured, setMeasured] = useState(typeof width === "number" ? width : 0);

  useEffect(() => {
    const anim = Animated.loop(
      Animated.timing(translateX, {
        toValue: 1,
        duration: 1200,
        delay,
        useNativeDriver: true,
      })
    );
    anim.start();
    return () => anim.stop();
  }, []);

  const travel = measured || 400;
  const translate = translateX.interpolate({
    inputRange: [-1, 1],
    outputRange: [-travel, travel],
  });

  return (
    <Animated.View
      onLayout={typeof width === "number" ? undefined : (e) => setMeasured(e.nativeEvent.layout.width)}
      style={[styles.container, { width, height, borderRadius: cornerRadius }, style]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: translate }] }]}>
        <LinearGradient
          colors={[SKELETON.base, SKELETON.highlight, SKELETON.base]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: SKELETON.base,
    overflow: "hidden",
  },
});
