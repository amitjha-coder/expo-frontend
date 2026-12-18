import React, { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

// One-shot confetti burst from a single point (the receipt printer slot on the payment
// success screen). Each piece follows a simple ballistic path driven by one shared clock.
const DURATION_S = 2.4;
const GRAVITY = 1100; // px / s^2
const COLORS = ["#C9A15A", "#E9CF96", "#5A413F", "#D4537E", "#7F77DD", "#1D9E75", "#F0997B", "#85B7EB"];

const rand = (min, max) => min + Math.random() * (max - min);

function Piece({ clock, p }) {
  const style = useAnimatedStyle(() => {
    const t = clock.value * DURATION_S;
    const x = p.vx * t;
    const y = p.vy * t + 0.5 * GRAVITY * t * t;
    const fade = t < DURATION_S - 0.6 ? 1 : Math.max(0, (DURATION_S - t) / 0.6);
    return {
      opacity: clock.value === 0 ? 0 : fade,
      transform: [
        { translateX: x },
        { translateY: y },
        { rotate: `${p.spin * t}deg` },
        // Flutter: squash on one axis like paper turning over.
        { scaleX: Math.cos(t * p.flip) },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.piece,
        {
          width: p.w,
          height: p.h,
          borderRadius: p.round ? p.w / 2 : 1.5,
          backgroundColor: p.color,
          marginLeft: -p.w / 2,
          marginTop: -p.h / 2,
        },
        style,
      ]}
    />
  );
}

export default function ConfettiBurst({ fire, count = 46, spread = 1 }) {
  const clock = useSharedValue(0);

  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const round = i % 5 === 0;
        const w = round ? rand(6, 8) : rand(5, 8);
        return {
          vx: rand(-300, 300) * spread,
          vy: rand(-720, -320),
          spin: rand(-540, 540),
          flip: rand(4, 11),
          w,
          h: round ? w : rand(9, 14),
          round,
          color: COLORS[i % COLORS.length],
        };
      }),
    [count, spread]
  );

  useEffect(() => {
    if (!fire) return;
    clock.value = 0;
    clock.value = withTiming(1, { duration: DURATION_S * 1000, easing: Easing.linear });
  }, [fire, clock]);

  return (
    <View pointerEvents="none" style={styles.origin}>
      {pieces.map((p, i) => (
        <Piece key={i} clock={clock} p={p} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  origin: {
    position: "absolute",
    width: 0,
    height: 0,
    overflow: "visible",
  },
  piece: {
    position: "absolute",
    left: 0,
    top: 0,
  },
});
