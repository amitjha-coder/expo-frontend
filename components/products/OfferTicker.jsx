import React, { useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import Animated, { Easing, Extrapolation, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { COLORS } from "@/constants/colors";
import { createPdpStyleSheet, IS_PDP_IOS } from "@/utils/pdpStyles";
import { PROFILE_REWARD_COINS } from "@/lib/profileCompletion";

/* ================= TOKENS ================= */
export const LUCIRA_COIN_URL = "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/lucira-coin.png";

const STRIP_HEIGHT = IS_PDP_IOS ? 42 : 38;
const TEXT_SCALE_CAP = 1.2; // keep each message on one line in the fixed-height strip
// PDP offerSlides ids whose % comes from the price breakup.
const BREAKUP_OFFER_IDS = new Set(["diamond", "mc"]);
const STRIP_BG = COLORS.primaryHighlight; // same brown as the original PDP promo banner
const HOLD_MS = 4000; // how long each message rests
const SWAP_MS = 700; // glide duration
const GLIDE = STRIP_HEIGHT * 0.85; // distance a message travels in/out
// Gentle start, long soft landing — reads as one continuous glide rather than a jump.
const SWAP_EASING = Easing.bezier(0.45, 0, 0.15, 1);

/**
 * One message layer. Its look is a pure function of d = position − slot:
 *   d = −1 → waiting below · d = 0 → resting · d = +1 → gone above.
 * Outgoing and incoming share the same mapping, so they move together like a belt,
 * and a layer keeps its animation when it changes role (current → previous).
 */
const TickerLayer = ({ slot, position, reduceMotion, isCurrent, children }) => {
  const animatedStyle = useAnimatedStyle(() => {
    const d = position.value - slot;
    const dist = Math.abs(d);
    return {
      opacity: interpolate(dist, [0, 0.7], [1, 0], Extrapolation.CLAMP),
      transform: [{ translateY: reduceMotion ? 0 : interpolate(d, [-1, 0, 1], [GLIDE, 0, -GLIDE], Extrapolation.CLAMP) }],
    };
  });

  return (
    <Animated.View
      style={[styles.layer, animatedStyle]}
      renderToHardwareTextureAndroid
      accessibilityElementsHidden={!isCurrent}
      importantForAccessibility={isCurrent ? "auto" : "no-hide-descendants"}
      aria-hidden={!isCurrent}
    >
      {children}
    </Animated.View>
  );
};

/* ================= ICONS ================= */
const OfferIcon = ({ icon }) => {
  switch (icon) {
    case "lucira-coin":
      return <Image source={{ uri: LUCIRA_COIN_URL }} style={styles.coin} contentFit="contain" cachePolicy="memory-disk" transition={0} />;
    case "diamond":
      return <Ionicons name="diamond-outline" size={14} color="#FFFFFF" />;
    case "making":
      return <Ionicons name="hammer-outline" size={14} color="#FFFFFF" />;
    default:
      return null;
  }
};

/**
 * PDP offer strip: rotates "FREE ₹500 on completing your profile" + the product's live offers
 * (diamond discount, making-charge discount, complimentary gold coin) with a smooth vertical glide.
 *
 * offers: [{ id, icon: "diamond" | "making" | "lucira-coin", text: <Text/> }]  (PDP's offerSlides)
 * showProfilePromo: show the profile message only for signed-in customers whose profile is
 *   incomplete (lib/profileCompletion — same rule as the website's rewards page).
 */
const OfferTicker = ({ offers = [], showProfilePromo = false, onProfilePress, onOfferPress }) => {
  const reduceMotion = useReducedMotion();

  const items = useMemo(
    () => [
      ...(showProfilePromo
        ? [
            {
              id: "profile",
              icon: "lucira-coin",
              text: (
                <Text style={styles.text}>
                  <Text style={styles.textBold}>FREE ₹{PROFILE_REWARD_COINS}</Text> on completing your profile
                </Text>
              ),
              cta: "Claim now",
              onPress: onProfilePress,
              a11yLabel: `Claim FREE ₹${PROFILE_REWARD_COINS} on completing your profile`,
            },
          ]
        : []),
      // Diamond / making-charge "% OFF" messages open the price breakup (that's where the % lives).
      ...offers.map((offer) => {
        const opensBreakup = BREAKUP_OFFER_IDS.has(offer.id);
        return {
          ...offer,
          onPress: offer.onPress || (opensBreakup ? onOfferPress : undefined),
          a11yLabel: offer.a11yLabel || (opensBreakup ? "View price breakup" : undefined),
        };
      }),
    ],
    [offers, showProfilePromo, onProfilePress, onOfferPress]
  );
  const count = items.length;

  // Warm the coin into the image cache so it never pops in mid-glide.
  useEffect(() => {
    Image.prefetch(LUCIRA_COIN_URL).catch(() => {});
  }, []);

  // slot = monotonically increasing animation slot; cur/prev = item indices shown in it.
  // Indices are carried forward (not derived from slot % count) so the order never jumps
  // when offers arrive after the price breakup loads.
  const [ticker, setTicker] = useState({ slot: 0, cur: 0, prev: null });
  const countRef = useRef(count);
  useEffect(() => {
    countRef.current = count;
  }, [count]);

  useEffect(() => {
    if (count < 2) return undefined;
    const id = setInterval(() => {
      setTicker((t) => ({ slot: t.slot + 1, prev: t.cur, cur: (t.cur + 1) % countRef.current }));
    }, HOLD_MS);
    return () => clearInterval(id);
  }, [count]);

  const position = useSharedValue(0);
  useEffect(() => {
    position.set(withTiming(ticker.slot, { duration: SWAP_MS, easing: SWAP_EASING }));
  }, [ticker.slot, position]);

  // Nothing to say (profile complete / signed out, and no live offers) → no strip.
  if (count === 0) return null;

  const cur = Math.min(ticker.cur, count - 1);
  const current = items[cur];

  // previous (gliding out) · current · next (pre-mounted below, invisible) — nothing mounts mid-animation.
  const layers = [];
  if (ticker.prev != null && ticker.slot > 0) layers.push({ slot: ticker.slot - 1, item: items[Math.min(ticker.prev, count - 1)] });
  layers.push({ slot: ticker.slot, item: current });
  if (count > 1) layers.push({ slot: ticker.slot + 1, item: items[(cur + 1) % count] });

  // The strip is a plain, stable View: the message layers must never remount mid-rotation
  // (on web, toggling a Pressable's role swaps <div>/<button> and remounts everything → jump-cut).
  // Tapping is handled by a fixed overlay whose element type never changes.
  return (
    <View style={styles.strip}>
      {layers.map(({ slot, item }) => (
        <TickerLayer key={slot} slot={slot} position={position} reduceMotion={reduceMotion} isCurrent={slot === ticker.slot}>
          <View style={styles.row}>
            <OfferIcon icon={item.icon} />
            <View style={styles.textWrap}>
              {React.isValidElement(item.text)
                ? React.cloneElement(item.text, { numberOfLines: 1, maxFontSizeMultiplier: TEXT_SCALE_CAP })
                : item.text}
            </View>
            {item.cta ? (
              <View style={styles.cta}>
                <Text style={styles.ctaText} maxFontSizeMultiplier={TEXT_SCALE_CAP}>{item.cta}</Text>
                <Ionicons name="chevron-forward" size={11} color="#FFFFFF" />
              </View>
            ) : null}
          </View>
        </TickerLayer>
      ))}
      <Pressable
        style={[styles.tapTarget, { pointerEvents: current?.onPress ? "auto" : "none" }]}
        onPress={current?.onPress}
        disabled={!current?.onPress}
        accessibilityRole="button"
        accessibilityLabel={current?.a11yLabel}
        accessibilityElementsHidden={!current?.onPress}
        importantForAccessibility={current?.onPress ? "auto" : "no-hide-descendants"}
      />
    </View>
  );
};

export default OfferTicker;

const styles = createPdpStyleSheet({
  strip: {
    height: STRIP_HEIGHT,
    backgroundColor: STRIP_BG,
    overflow: "hidden",
  },
  layer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  tapTarget: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    // Web: no browser focus ring framing the strip after a tap.
    ...(Platform.OS === "web" ? { outlineStyle: "none", outlineWidth: 0 } : null),
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    maxWidth: "100%",
  },
  textWrap: {
    flexShrink: 1,
  },
  text: {
    fontFamily: "Figtree",
    fontSize: 12,
    lineHeight: 16,
    color: "#FFFFFF",
  },
  textBold: {
    fontWeight: "600",
    color: "#FFFFFF",
  },
  coin: {
    width: 16,
    height: 16,
  },
  cta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    marginLeft: 2,
  },
  ctaText: {
    fontFamily: "Figtree",
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "600",
    color: "#FFFFFF",
    textTransform: "uppercase",
    letterSpacing: 0.2,
  },
});
