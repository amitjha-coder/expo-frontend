import React, { useEffect, useMemo } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedProps,
  withTiming,
  withDelay,
  interpolateColor,
  runOnJS,
  Easing,
} from "react-native-reanimated";
import Svg, { G, Path } from "react-native-svg";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import {
  LuciraWordmarkPaths,
  WORDMARK_VIEWBOX,
  WORDMARK_SPARKLE,
} from "./LuciraWordmark";

const AnimatedPath = Animated.createAnimatedComponent(Path);

const BRAND_COLOR = "#5A413F";

// Smooth, slightly slower luxury pacing for the Lucira splash flow
const MAROON_HOLD = 380;
// Sparkle size and position settle on a softer overdamped spring; its quarter turn flows smoothly
const REVEAL_SECONDS = 1.75;
const TURN_SECONDS = 1.15;
const BACKGROUND_FADE_SECONDS = 1.15;
const LOGO_HOLD = 650;
// The app slides up on a gentle, fluent spring while the splash drifts up behind it
const EXIT_SECONDS = 1.8;
const EXIT_PARALLAX = 0.75;

const LOGO_WIDTH_RATIO = 0.572;

// Bezier handle length of the logo's sparkle curves, relative to its tip radius
const SPARKLE_HANDLE = 0.6745;
// Closest point of the sparkle's concave edge to its centre, relative to its tip radius
const SPARKLE_INNER_RADIUS = 0.535;

// Easing that follows an overdamped spring (mass 1) and landsUpdated exactly on 1 after `seconds`
function springEasing(stiffness, damping, seconds) {
  const spread = Math.sqrt(damping * damping - 4 * stiffness);
  const slow = (spread - damping) / 2;
  const fast = (-spread - damping) / 2;
  const remaining = (s) => {
    "worklet";
    return (fast * Math.exp(slow * s) - slow * Math.exp(fast * s)) / (fast - slow);
  };
  const travelled = 1 - remaining(seconds);

  return (t) => {
    "worklet";
    return (1 - remaining(t * seconds)) / travelled;
  };
}

const REVEAL_EASING = springEasing(52, 16.5, REVEAL_SECONDS);
const TURN_EASING = Easing.inOut(Easing.sin);
const EXIT_EASING = springEasing(38, 14, EXIT_SECONDS);

function sparklePath(cx, cy, r, angle) {
  "worklet";
  const cos = Math.cos(angle) * r;
  const sin = Math.sin(angle) * r;
  const pt = (x, y) => `${cx + x * cos - y * sin} ${cy + x * sin + y * cos}`;
  const k = SPARKLE_HANDLE;

  return (
    `M${pt(1, 0)}` +
    `C${pt(k, 0)} ${pt(0, k)} ${pt(0, 1)}` +
    `C${pt(0, k)} ${pt(-k, 0)} ${pt(-1, 0)}` +
    `C${pt(-k, 0)} ${pt(0, -k)} ${pt(0, -1)}` +
    `C${pt(0, -k)} ${pt(k, 0)} ${pt(1, 0)}Z`
  );
}

// Keep status bar light across splash and dark initial screens (Home / Auth)
function SplashStatusBar() {
  return <StatusBar style="light" animated />;
}

// width/height: size of the root view the splash covers (on Android it is taller than the window)
export default function AnimatedSplashScreen({ width: rawWidth, height: rawHeight, exitProgress, onAnimationComplete }) {
  const width = rawWidth > 0 ? rawWidth : 390;
  const height = rawHeight > 0 ? rawHeight : 844;
  // Linear clock for the sparkle; each property applies its own curve to it
  const reveal = useSharedValue(0);
  const localExit = useSharedValue(0);
  const exit = exitProgress ?? localExit;
  const svWidth = useSharedValue(width);
  const svHeight = useSharedValue(height);

  useEffect(() => {
    if (width > 0 && height > 0) {
      svWidth.set(width);
      svHeight.set(height);
    }
  }, [width, height, svWidth, svHeight]);

  // Wordmark is centred; the sparkle lands exactly on its "i"
  const logoScale = Math.min(width * LOGO_WIDTH_RATIO, 260) / WORDMARK_VIEWBOX.width;
  const logoLeft = (width - WORDMARK_VIEWBOX.width * logoScale) / 2;
  const logoTop = (height - WORDMARK_VIEWBOX.height * logoScale) / 2;
  // Large enough that the concave edges clear every screen corner, so it starts as a solid fill
  const coverRadius = (Math.hypot(width, height) / 2 / SPARKLE_INNER_RADIUS) * 1.05;
  // Memoized on non-zero dimensions so initial iOS 27 scene layout (0x0) never produces a collapsed path
  const initialSparkleD = useMemo(
    () => sparklePath(width / 2, height / 2, coverRadius, 0),
    [width, height, coverRadius]
  );

  useEffect(() => {
    let completed = false;
    const finishSplash = () => {
      if (completed) return;
      completed = true;
      exit.set(1);
      if (onAnimationComplete) {
        onAnimationComplete();
      }
    };

    const rafId = requestAnimationFrame(() => {
      SplashScreen.hideAsync().catch(() => {});
    });

    const totalMs = MAROON_HOLD + REVEAL_SECONDS * 1000 + LOGO_HOLD + EXIT_SECONDS * 1000;
    const fallbackTimer = setTimeout(finishSplash, totalMs + 500);

    reveal.set(
      withDelay(
        MAROON_HOLD,
        withTiming(1, { duration: REVEAL_SECONDS * 1000, easing: Easing.linear })
      )
    );
    exit.set(
      withDelay(
        MAROON_HOLD + REVEAL_SECONDS * 1000 + LOGO_HOLD,
        withTiming(1, { duration: EXIT_SECONDS * 1000, easing: EXIT_EASING }, () => {
          runOnJS(finishSplash)();
        })
      )
    );

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(fallbackTimer);
    };
  }, []);

  const sparkleProps = useAnimatedProps(() => {
    const w = svWidth.get();
    const h = svHeight.get();
    const scale = Math.min(w * LOGO_WIDTH_RATIO, 260) / WORDMARK_VIEWBOX.width;
    const lLeft = (w - WORDMARK_VIEWBOX.width * scale) / 2;
    const lTop = (h - WORDMARK_VIEWBOX.height * scale) / 2;
    const dX = lLeft + WORDMARK_SPARKLE.cx * scale;
    const dY = lTop + WORDMARK_SPARKLE.cy * scale;
    const dRadius = WORDMARK_SPARKLE.r * scale;
    const cRadius = (Math.hypot(w, h) / 2 / SPARKLE_INNER_RADIUS) * 1.05;

    const t = reveal.get();
    const settle = REVEAL_EASING(t);
    const turn = TURN_EASING(Math.min((t * REVEAL_SECONDS) / TURN_SECONDS, 1));

    return {
      d: sparklePath(
        w / 2 + (dX - w / 2) * settle,
        h / 2 + (dY - h / 2) * settle,
        cRadius + (dRadius - cRadius) * settle,
        (Math.PI / 2) * turn
      ),
    };
  });

  // Outer layer's bottom edge tracks the app's top edge as it slides up, with a 2px overlap to prevent subpixel seams
  const clipStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.max(0, exit.get() * svHeight.get() - 2) }],
  }));

  const contentStyle = useAnimatedStyle(() => {
    const fade = Math.min((reveal.get() * REVEAL_SECONDS) / BACKGROUND_FADE_SECONDS, 1);
    return {
      backgroundColor: interpolateColor(fade, [0, 1], ["#D9D9D9", "#FFFFFF"]),
      transform: [{ translateY: exit.get() * svHeight.get() * (1 - EXIT_PARALLAX) }],
    };
  });

  return (
    <Animated.View style={[styles.container, clipStyle]} pointerEvents="none">
      <SplashStatusBar />
      <Animated.View style={[StyleSheet.absoluteFill, contentStyle]}>
        {/* One Svg for wordmark and sparkle, so the landed sparkle shares the wordmark's exact coordinates */}
        <Svg width={width} height={height}>
          <G transform={`translate(${logoLeft} ${logoTop}) scale(${logoScale})`}>
            <LuciraWordmarkPaths color={BRAND_COLOR} showSparkle={false} />
          </G>
          <AnimatedPath d={initialSparkleD} fill={BRAND_COLOR} animatedProps={sparkleProps} />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: "hidden",
    zIndex: 9999,
  },
});
