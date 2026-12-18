import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, View, Text, StyleSheet, TouchableOpacity, BackHandler, ScrollView, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { requireOptionalNativeModule } from "expo-modules-core";
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import ConfettiBurst from "@/components/ConfettiBurst";

// Paper sliding out of the slot (loudness follows the paper's speed), a soft flap as it stops,
// then a quiet chime. Timed to PRINT_MS; generated in-house, no third-party audio.
const PRINT_SOUND = require("@/assets/sounds/receipt-paper.mp3");

// expo-audio is a native module that older store binaries don't include. Its entry file
// throws on import when the module is missing, so an OTA update would crash this screen
// right after payment. Load it only when the native side exists; otherwise play no sound.
function loadCreateAudioPlayer() {
  try {
    if (Platform.OS !== "web" && !requireOptionalNativeModule("ExpoAudio")) return null;
    return require("expo-audio").createAudioPlayer ?? null;
  } catch {
    return null;
  }
}
import { SIZES } from "@/constants/colors";
import {
  pushPageView,
  pushPromoClick,
  logPurchase,
} from "@/lib/analytics";

// Payment success: a gold "printer slot" feeds the order receipt out from the top (the
// bottom edge appears first), then confetti bursts from the slot.
const PAGE_BG = "#F4F3F6";
const SLOT_HEIGHT = 36;
const SHEEN_WIDTH = 90;
// Paper visible under the slot before printing (8px of it sits behind the slot body).
const PAPER_STUB = 30;
const RECEIPT_INSET = 14; // receipt is narrower than the slot on each side
const PRINT_DELAY_MS = 350;
const PRINT_MS = 1900;

const source = Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web";

const formatINR = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  return `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const formatNow = () => {
  const d = new Date();
  const pad = (x) => String(x).padStart(2, "0");
  return `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function Notch({ side }) {
  return <View style={[styles.notch, side === "left" ? { left: -10 } : { right: -10 }]} />;
}

function Receipt({ details, printedAt }) {
  const items = details.items || [];
  const first = items[0];
  const more = items.length - 1;
  const orderRef = details.shopifyOrderName || details.orderId || "";

  return (
    <View style={styles.receipt}>
      <View style={styles.receiptHead}>
        <View style={styles.brandCircle}>
          <Image source={require("@/assets/logo-small.png")} style={styles.brandLogo} contentFit="contain" />
        </View>
        <Text style={styles.thanks}>Thank you!</Text>
        <Text style={styles.thanksSub}>Your order has been placed successfully</Text>
      </View>

      <View style={styles.tearRow}>
        <Notch side="left" />
        <View style={styles.dashed} />
        <Notch side="right" />
      </View>

      <View style={styles.grid}>
        <View style={styles.cell}>
          <Text style={styles.k}>ORDER NO</Text>
          <Text style={styles.v} numberOfLines={1}>{orderRef || "—"}</Text>
        </View>
        <View style={[styles.cell, styles.cellRight]}>
          <Text style={styles.k}>AMOUNT</Text>
          <Text style={styles.amount}>{formatINR(details.totalAmount)}</Text>
        </View>
        <View style={styles.cell}>
          <Text style={styles.k}>DATE & TIME</Text>
          <Text style={styles.v}>{printedAt}</Text>
        </View>
        <View style={[styles.cell, styles.cellRight]}>
          <Text style={styles.k}>STATUS</Text>
          <View style={styles.paidPill}><Text style={styles.paidText}>Paid</Text></View>
        </View>
      </View>

      {first ? (
        <View style={styles.itemRow}>
          {first.image ? (
            <Image source={{ uri: first.image }} style={styles.itemImg} contentFit="cover" />
          ) : (
            <View style={styles.itemImg} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.itemTitle} numberOfLines={1}>{first.title}</Text>
            <Text style={styles.itemMeta} numberOfLines={1}>
              {more > 0 ? `+ ${more} more item${more > 1 ? "s" : ""}` : `Qty ${first.quantity || 1}`}
            </Text>
          </View>
        </View>
      ) : null}

      {details.paymentId ? (
        <View style={styles.payRow}>
          <Text style={styles.k}>PAYMENT ID</Text>
          <Text style={styles.payId} numberOfLines={1}>{details.paymentId}</Text>
        </View>
      ) : null}
    </View>
  );
}

export default function SuccessScreen() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const { height: windowHeight } = useWindowDimensions();
  const printerRef = useRef(null);
  // The screen slides in when it opens; printing must wait until it has arrived,
  // otherwise the whole receipt animation plays while the screen is still off position.
  const [screenSettled, setScreenSettled] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState(null);
  const [receiptHeight, setReceiptHeight] = useState(0);
  const [slotWidth, setSlotWidth] = useState(320);
  const [printed, setPrinted] = useState(false);
  const printedAt = useMemo(formatNow, []);

  const feed = useSharedValue(0); // 0 = inside the slot, 1 = fully printed
  const done = useSharedValue(0);

  useEffect(() => {
    // Disable hardware back button
    const backHandler = BackHandler.addEventListener("hardwareBackPress", () => true);

    const loadDetails = async () => {
      try {
        const data = await AsyncStorage.getItem("checkout_payment_result");
        const parsed = data ? JSON.parse(data) : null;

        if (parsed?.status !== "success") {
          router.replace("/checkout/cart");
          return;
        }

        setPaymentDetails(parsed);
      } catch (e) {
        router.replace("/checkout/cart");
      }
    };

    loadDetails();

    return () => backHandler.remove();
  }, [router]);

  useEffect(() => {
    if (paymentDetails) {
      pushPageView({
        page_name: "Order Success",
        location_id: "order_success",
        source,
      });

      logPurchase({
        paymentId: paymentDetails.paymentId,
        orderId: paymentDetails.orderId,
        coupon: paymentDetails.coupon || "",
        totalAmount: paymentDetails.totalAmount,
        items: paymentDetails.items || [],
        currency: "INR",
        source,
      });
    }
  }, [paymentDetails]);

  const printStartedRef = useRef(false);

  // Receipt print sound. Loaded up front so it starts exactly with the paper; respects the
  // iOS silent switch (expo-audio default). Any audio failure is ignored: the animation still runs.
  const soundRef = useRef(null);
  const soundTimerRef = useRef(null);
  useEffect(() => {
    let player = null;
    try {
      const createAudioPlayer = loadCreateAudioPlayer();
      if (createAudioPlayer) {
        player = createAudioPlayer(PRINT_SOUND);
        player.volume = 0.6;
        soundRef.current = player;
      }
    } catch {}
    return () => {
      clearTimeout(soundTimerRef.current);
      try {
        player?.pause();
        player?.remove();
      } catch {}
      soundRef.current = null;
    };
  }, []);

  const playPrintSound = useCallback(() => {
    const p = soundRef.current;
    if (!p) return;
    try {
      p.seekTo(0);
      const r = p.play();
      if (r && typeof r.catch === "function") r.catch(() => {}); // web autoplay block
    } catch {}
  }, []);

  const onPrinted = useCallback(() => {
    setPrinted(true);
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }, []);

  // Wait until the printer is on screen and has stopped moving (covers the screen's
  // push transition and the app's startup reveal) before printing.
  useEffect(() => {
    if (!receiptHeight || screenSettled) return;
    let lastY = null;
    let stableCount = 0;
    const started = Date.now();
    const iv = setInterval(() => {
      if (Date.now() - started > 6000) {
        setScreenSettled(true); // hard cap: always print eventually
        return;
      }
      printerRef.current?.measureInWindow?.((x, y) => {
        const onScreen = typeof y === "number" && y >= 0 && y < windowHeight;
        stableCount = onScreen && lastY !== null && Math.abs(y - lastY) < 1 ? stableCount + 1 : 0;
        lastY = y;
        if (stableCount >= 2) setScreenSettled(true);
      });
    }, 100);
    return () => clearInterval(iv);
  }, [receiptHeight, screenSettled, windowHeight]);

  // Start printing once the receipt has been measured and the screen is in place.
  useEffect(() => {
    if (!receiptHeight || !screenSettled || printStartedRef.current) return;
    printStartedRef.current = true; // a later re-measure must not restart the print
    if (reduceMotion) {
      feed.value = 1;
      done.value = 1;
      onPrinted();
      return;
    }
    feed.value = withDelay(
      PRINT_DELAY_MS,
      withTiming(1, { duration: PRINT_MS, easing: Easing.bezier(0.33, 0.0, 0.2, 1) }, (finished) => {
        if (finished) scheduleOnRN(onPrinted);
      })
    );
    soundTimerRef.current = setTimeout(playPrintSound, PRINT_DELAY_MS);
  }, [receiptHeight, screenSettled, reduceMotion, feed, done, onPrinted, playPrintSound]);

  useEffect(() => {
    if (printed && !reduceMotion) done.value = withTiming(1, { duration: 450 });
  }, [printed, reduceMotion, done]);

  const receiptStyle = useAnimatedStyle(() => ({
    // A short stub of paper already sticks out of the slot before printing starts,
    // so the receipt grows out of it instead of appearing from nothing.
    transform: [{ translateY: (feed.value - 1) * Math.max(0, receiptHeight - PAPER_STUB) }],
  }));

  // A soft highlight that glides once across the gold body while the receipt prints.
  const sheenStyle = useAnimatedStyle(() => ({
    opacity: feed.value > 0.001 && feed.value < 0.999 ? 1 : 0,
    transform: [{ translateX: -SHEEN_WIDTH + feed.value * (slotWidth + SHEEN_WIDTH) }, { skewX: "-20deg" }],
  }));

  // Light breathes while printing, then settles on green.
  const ledStyle = useAnimatedStyle(() => {
    const printing = feed.value > 0.001 && done.value < 0.01;
    return {
      backgroundColor: interpolateColor(done.value, [0, 1], ["#F0A43A", "#2FBF5B"]),
      opacity: printing ? 0.6 + 0.4 * Math.cos(feed.value * Math.PI * 8) ** 2 : 1,
    };
  });

  const ledGlowStyle = useAnimatedStyle(() => ({
    opacity: done.value * 0.28,
    transform: [{ scale: 0.6 + done.value * 0.4 }],
  }));

  const footerStyle = useAnimatedStyle(() => ({
    opacity: done.value,
    transform: [{ translateY: (1 - done.value) * 16 }],
  }));

  if (!paymentDetails) return null;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} bounces={false} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Payment Successful</Text>
        <Text style={styles.subtitle}>{printed ? "Your order is confirmed" : "Printing your receipt…"}</Text>

        <View ref={printerRef} collapsable={false} style={styles.printer}>
          {/* Receipt feeding out of the slot */}
          <View style={[styles.clip, { height: receiptHeight || undefined }]}>
            <Animated.View
              style={[receiptHeight ? receiptStyle : styles.measuring]}
              onLayout={(e) => {
                const h = Math.round(e.nativeEvent.layout.height);
                // Re-measure if the content changes (e.g. item image/font load), so the clip
                // always matches the receipt and leaves no empty gap below it.
                if (h > 0 && h !== receiptHeight) setReceiptHeight(h);
              }}
            >
              <Receipt details={paymentDetails} printedAt={printedAt} />
            </Animated.View>
            {/* Shadow the slot casts on the paper as it comes out */}
            <LinearGradient
              pointerEvents="none"
              colors={["rgba(90,64,22,0.22)", "rgba(90,64,22,0)"]}
              style={styles.slotShadow}
            />
          </View>

          {/* Printer slot, drawn over the top edge of the receipt */}
          <View
            style={styles.slotWrap}
            onLayout={(e) => setSlotWidth(Math.round(e.nativeEvent.layout.width))}
          >
            <LinearGradient
              colors={["#F5E2B0", "#E4C384", "#D1A75C", "#BF9348"]}
              locations={[0, 0.35, 0.7, 1]}
              style={styles.slot}
            >
              <View style={styles.slotShine} />

              {/* Sheen sweep while printing */}
              <Animated.View pointerEvents="none" style={[styles.sheen, sheenStyle]}>
                <LinearGradient
                  colors={["rgba(255,255,255,0)", "rgba(255,250,235,0.55)", "rgba(255,255,255,0)"]}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={StyleSheet.absoluteFill}
                />
              </Animated.View>

              {/* Status light */}
              <View style={styles.ledWell}>
                <Animated.View style={[styles.ledGlow, ledGlowStyle]} />
                <Animated.View style={[styles.led, ledStyle]} />
              </View>

              {/* Recessed paper slot */}
              <LinearGradient colors={["#3A2709", "#6A4D1E"]} style={styles.slit} />
            </LinearGradient>
          </View>

          <View style={styles.confettiAnchor}>
            <ConfettiBurst fire={printed && !reduceMotion} />
          </View>
        </View>

        <Animated.View style={[styles.footer, footerStyle]}>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => {
              pushPromoClick({
                creative_name: "Order Success Go To My Orders",
                promo_id: "go_to_orders",
                promo_name: "Go to My Orders",
                location_id: "order_success",
                source,
              });
              router.replace("/(tabs)/profile");
            }}
          >
            <Text style={styles.primaryBtnText}>GO TO MY ORDERS</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => {
              pushPromoClick({
                creative_name: "Order Success Continue Shopping",
                promo_id: "continue_shopping",
                promo_name: "Continue Shopping",
                location_id: "order_success",
                source,
              });
              router.replace("/(tabs)");
            }}
          >
            <Text style={styles.secondaryBtnText}>CONTINUE SHOPPING</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: PAGE_BG,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 24,
  },
  title: {
    fontFamily: SIZES.headingFont,
    fontWeight: SIZES.sectionWeight,
    fontSize: 26,
    lineHeight: 32,
    color: "#270F05",
    textAlign: "center",
  },
  subtitle: {
    fontFamily: "Figtree",
    fontSize: 14,
    color: "#6E5F5B",
    textAlign: "center",
    marginTop: 4,
    marginBottom: 26,
  },

  printer: {
    width: "100%",
    paddingTop: SLOT_HEIGHT - 8, // receipt starts just under the slit
  },
  slotWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 2,
    borderRadius: SLOT_HEIGHT / 2,
    ...Platform.select({
      ios: { shadowColor: "#7A5A1E", shadowOpacity: 0.28, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
      android: { elevation: 6 },
      default: { boxShadow: "0 4px 12px rgba(122,90,30,0.28)" },
    }),
  },
  slot: {
    height: SLOT_HEIGHT,
    borderRadius: SLOT_HEIGHT / 2,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  slotShine: {
    position: "absolute",
    top: 1.5,
    left: 18,
    right: 18,
    height: 1.5,
    borderRadius: 1,
    backgroundColor: "rgba(255,255,255,0.7)",
  },
  sheen: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    width: SHEEN_WIDTH,
  },
  ledWell: {
    position: "absolute",
    top: 8,
    left: 18,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(74,52,18,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  ledGlow: {
    position: "absolute",
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: "#2FBF5B",
  },
  led: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  slit: {
    height: 2,
    marginHorizontal: RECEIPT_INSET - 4,
    marginBottom: 6,
    borderRadius: 1,
  },
  clip: {
    overflow: "hidden",
    marginHorizontal: RECEIPT_INSET,
  },
  measuring: {
    opacity: 0,
  },
  confettiAnchor: {
    position: "absolute",
    top: SLOT_HEIGHT - 8, // bursts from the paper slot
    left: "50%",
    zIndex: 3,
  },

  receipt: {
    backgroundColor: "#FFFFFF",
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    // Faint edge so the paper reads against the light page, even the short stub before printing.
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: "rgba(90,65,63,0.10)",
    paddingTop: 22,
    paddingBottom: 20,
    overflow: "hidden",
  },
  slotShadow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 18,
  },
  receiptHead: {
    alignItems: "center",
    paddingHorizontal: 18,
  },
  brandCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F6F0EC",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  brandLogo: {
    width: 30,
    height: 30,
  },
  thanks: {
    fontFamily: SIZES.headingFont,
    fontWeight: SIZES.sectionWeight,
    fontSize: 22,
    lineHeight: 28,
    color: "#270F05",
  },
  thanksSub: {
    fontFamily: "Figtree",
    fontSize: 13,
    color: "#6E5F5B",
    marginTop: 2,
    textAlign: "center",
  },
  tearRow: {
    marginTop: 18,
    marginBottom: 14,
    height: 20,
    justifyContent: "center",
  },
  notch: {
    position: "absolute",
    top: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: PAGE_BG,
  },
  dashed: {
    marginHorizontal: 18,
    borderBottomWidth: 1,
    borderStyle: "dashed",
    borderColor: "#DDD5D1",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 18,
    rowGap: 12,
  },
  cell: {
    width: "50%",
  },
  cellRight: {
    alignItems: "flex-end",
  },
  k: {
    fontFamily: "Figtree",
    fontSize: 10.5,
    letterSpacing: 0.8,
    color: "#9A8E8A",
    marginBottom: 3,
  },
  v: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    fontWeight: "600",
    color: "#1C1C1C",
  },
  amount: {
    fontFamily: "Figtree",
    fontSize: 17,
    fontWeight: "700",
    color: "#1C1C1C",
  },
  paidPill: {
    backgroundColor: "#E7F6EC",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
  },
  paidText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "600",
    color: "#1E8A44",
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 18,
    marginTop: 14,
    padding: 10,
    borderRadius: 10,
    backgroundColor: "#F7F6F8",
  },
  itemImg: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: "#ECE8E6",
  },
  itemTitle: {
    fontFamily: "Figtree",
    fontSize: 13,
    fontWeight: "600",
    color: "#1C1C1C",
  },
  itemMeta: {
    fontFamily: "Figtree",
    fontSize: 12,
    color: "#7A6E6A",
    marginTop: 1,
  },
  payRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginHorizontal: 18,
    marginTop: 12,
  },
  payId: {
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
    fontSize: 12,
    color: "#3A3A3A",
    flexShrink: 1,
    marginLeft: 12,
  },

  footer: {
    marginTop: 26,
  },
  primaryBtn: {
    backgroundColor: "#594340",
    width: "100%",
    paddingVertical: Platform.OS === "ios" ? 16 : 14,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 12,
  },
  primaryBtnText: {
    fontFamily: "Figtree",
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
    letterSpacing: 0.8,
  },
  secondaryBtn: {
    backgroundColor: "#FFFFFF",
    width: "100%",
    paddingVertical: Platform.OS === "ios" ? 16 : 14,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#594340",
  },
  secondaryBtnText: {
    fontFamily: "Figtree",
    color: "#594340",
    fontSize: 14,
    fontWeight: "600",
    letterSpacing: 0.8,
  },
});
