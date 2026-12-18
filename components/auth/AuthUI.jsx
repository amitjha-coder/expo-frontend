// Shared building blocks for the auth flow (login → OTP → register).
// The video itself lives in AuthVideoBackground, mounted once by app/(auth)/_layout.jsx,
// so it keeps playing while the user moves between these screens.
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Platform,
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import Animated, { FadeIn } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Rect, Circle } from "react-native-svg";

import LuciraWordmark from "@/components/LuciraWordmark";

export const AUTH_COLORS = {
  ink: "#2E1E1C",
  body: "#6B5F5D",
  muted: "#A39694",
  brand: "#523C3B",
  fieldBg: "#FAFAFA",
  fieldFocusedBg: "#FAFAFA",
  fieldBorder: "#EAEAEA",
  placeholder: "#7C7C7C",
  hairline: "#F0EAE7",
  success: "#1BAA4B",
  error: "#C2453F",
};
const C = AUTH_COLORS;

export const HEADING_FONT = Platform.OS === "web" ? "Abhaya Libre" : "AbhayaLibre-Bold";

export const getAuthSource = () =>
  Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web";

// "9876543210" -> "98765 43210"
export const formatMobile = (digits = "") =>
  digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits;

// Drawn instead of the 🇮🇳 emoji: some Android system fonts render flag emoji
// as plain "IN" text, so a vector flag looks the same on every device.
export function IndiaFlag({ width = 20, height = 14 }) {
  return (
    <View style={{ width, height, borderRadius: 2, overflow: "hidden" }}>
      <Svg width={width} height={height} viewBox="0 0 30 20">
        <Rect x="0" y="0" width="30" height="20" fill="#FFFFFF" />
        <Rect x="0" y="0" width="30" height="6.67" fill="#FF9933" />
        <Rect x="0" y="13.33" width="30" height="6.67" fill="#138808" />
        <Circle cx="15" cy="10" r="2.6" fill="none" stroke="#000080" strokeWidth="0.4" />
        <Circle cx="15" cy="10" r="0.45" fill="#000080" />
      </Svg>
    </View>
  );
}

/** Shared India flag + "+91" calling-code prefix slot for phone inputs. */
export function IndiaPhonePrefix({ style, textStyle, flagWidth = 20, flagHeight = 14 }) {
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", gap: 6 }, style]}>
      <IndiaFlag width={flagWidth} height={flagHeight} />
      <Text
        style={[
          {
            fontFamily: "Figtree",
            fontSize: Platform.OS === "ios" ? 16 : 14,
            fontWeight: "500",
            color: AUTH_COLORS.ink,
            includeFontPadding: false,
          },
          textStyle,
        ]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.15}
      >
        +91
      </Text>
    </View>
  );
}

/**
 * Page frame for every auth screen: transparent top area over the shared video
 * (brand lockup + optional Skip) and a white card that hugs its content.
 *
 * Keyboard: the app draws edge-to-edge on Android, so the window no longer
 * shrinks for the keyboard. KeyboardAvoidingView("padding") lifts the card,
 * the top area collapses to a strip, and the scroll view keeps the focused
 * field (or, by default, the bottom of the card) in view.
 *
 * focusedFieldY: y of the focused field inside the card, so long forms scroll
 * to it instead of to the bottom.
 */
export function AuthScreen({ children, onSkip, onClose, focusedFieldY = null }) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const scrollRef = useRef(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const keyboardVisibleRef = useRef(false);
  const layout = useRef({ cardY: 0, contentH: 0, viewportH: 0 });
  const focusYRef = useRef(focusedFieldY);

  const pinForm = useCallback(() => {
    if (!keyboardVisibleRef.current) return;
    const { cardY, contentH, viewportH } = layout.current;
    const endY = Math.max(0, contentH - viewportH);
    let y = endY;
    const fy = focusYRef.current;
    if (fy != null) {
      const fieldTop = cardY + fy - 16;
      if (fieldTop < endY) y = Math.max(0, fieldTop);
    }
    scrollRef.current?.scrollTo({ y, animated: true });
  }, []);

  useEffect(() => {
    const showEvt = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvt, () => {
      keyboardVisibleRef.current = true;
      setKeyboardVisible(true);
      setTimeout(pinForm, 150);
    });
    const hideSub = Keyboard.addListener(hideEvt, () => {
      keyboardVisibleRef.current = false;
      setKeyboardVisible(false);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [pinForm]);

  useEffect(() => {
    focusYRef.current = focusedFieldY;
    pinForm();
  }, [focusedFieldY, pinForm]);

  return (
    <KeyboardAvoidingView style={styles.root} behavior="padding">
      <ScrollView
        ref={scrollRef}
        style={styles.root}
        contentContainerStyle={styles.scrollContent}
        bounces={false}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onLayout={(e) => {
          layout.current.viewportH = e.nativeEvent.layout.height;
          pinForm();
        }}
        onContentSizeChange={(_, h) => {
          layout.current.contentH = h;
          pinForm();
        }}
      >
        {/* Transparent top area: the shared video shows through */}
        <View
          style={[
            styles.hero,
            keyboardVisible
              ? { minHeight: insets.top + 64 }
              : { minHeight: Math.max(260, windowHeight * 0.4) },
          ]}
        >
          <LinearGradient
            colors={["rgba(28,18,16,0)", "rgba(28,18,16,0.35)", "rgba(28,18,16,0.82)"]}
            locations={[0, 0.45, 1]}
            style={styles.bottomScrim}
            pointerEvents="none"
          />

          {onClose && (
            <Pressable
              onPress={onClose}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={({ pressed }) => [
                styles.closeButton,
                { top: Math.max(insets.top, 12) + 6 },
                pressed && { opacity: 0.7 },
              ]}
            >
              <Ionicons name="close" size={20} color="#FFFFFF" />
            </Pressable>
          )}

          {onSkip && !onClose && (
            <Pressable
              onPress={onSkip}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Skip login"
              style={({ pressed }) => [
                styles.skipButton,
                { top: Math.max(insets.top, 12) + 6 },
                pressed && { opacity: 0.7 },
              ]}
            >
              {/* flexGrow + min-width pill gives the label spare room: Android
                  clips text whose box is sized exactly to its own measurement */}
              <Text style={styles.skipText} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                Skip
              </Text>
              <Ionicons name="chevron-forward" size={12} color="#FFFFFF" />
            </Pressable>
          )}

          {!keyboardVisible && (
            <Animated.View entering={FadeIn.duration(600).delay(150)} style={styles.brandLockup}>
              <LuciraWordmark width={118} color="#FFFFFF" showSparkle={true} />
              <Text style={styles.tagline}>Exclusive designs at unbelievable prices</Text>
            </Animated.View>
          )}
        </View>

        {/* Plain fade (no spring), so the card doesn't bounce on every screen change */}
        <Animated.View
          entering={FadeIn.duration(250)}
          onLayout={(e) => {
            layout.current.cardY = e.nativeEvent.layout.y;
          }}
          style={[
            styles.card,
            { paddingBottom: keyboardVisible ? 16 : Math.max(insets.bottom, 12) + 10 },
          ]}
        >
          {children}
          <AuthTerms />
          {/* Not needed while typing, and it frees room above the keyboard */}
          {!keyboardVisible && <AuthTrustStrip />}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Always brand-colored and tappable; screens validate on press and show inline errors.
export function AuthPrimaryButton({ label, onPress, loading = false }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: loading }}
      style={({ pressed }) => [styles.cta, pressed && !loading && styles.ctaPressed]}
    >
      {loading ? (
        <ActivityIndicator color="#FFFFFF" size="small" />
      ) : (
        <>
          {/* Spacer mirrors the arrow so the label is truly centered; the label
              grows to fill the button, so Android can never clip it */}
          <View style={styles.ctaIconSlot} />
          <Text style={styles.ctaText} numberOfLines={1} maxFontSizeMultiplier={1.15}>
            {label}
          </Text>
          <View style={styles.ctaIconSlot}>
            <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
          </View>
        </>
      )}
    </Pressable>
  );
}

export function AuthTerms() {
  return (
    <Text style={styles.termsText} maxFontSizeMultiplier={1.3}>
      By continuing you agree to our{" "}
      <Text style={styles.link} onPress={() => router.push("/privacy-policy")}>
        Privacy Policy
      </Text>
      {" & "}
      <Text style={styles.link} onPress={() => router.push("/terms-of-use")}>
        T&amp;Cs
      </Text>
    </Text>
  );
}

export function AuthTrustStrip() {
  return (
    <View style={styles.trustStrip}>
      <View style={styles.badgesRow}>
        <Image source={require("@/assets/BIS.png")} style={styles.badge} contentFit="contain" />
        <Image source={require("@/assets/SGL.png")} style={styles.badge} contentFit="contain" />
        <Image source={require("@/assets/hallmark.png")} style={styles.badge} contentFit="contain" />
      </View>
      <View style={styles.trustDivider} />
      {/* Fixed font scale + a min width a little wider than the text, so
          Android can't clip it when it sizes the box to the text */}
      <Text style={styles.trustText} maxFontSizeMultiplier={1}>
        100% Certified Products
      </Text>
    </View>
  );
}

// Text + field styles shared by the three screens
export const authStyles = StyleSheet.create({
  title: {
    fontSize: 20,
    lineHeight: 26,
    color: C.ink,
    fontFamily: "Figtree",
    fontWeight: "600",
    letterSpacing: 0,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 13.5,
    lineHeight: 19,
    color: C.body,
    fontFamily: "Figtree",
  },
  fieldLabel: {
    marginTop: 20,
    marginBottom: 6,
    fontSize: 12,
    color: C.ink,
    fontFamily: "Figtree",
    fontWeight: "600",
  },
  // Borderless field; the transparent 1px keeps layout stable when the error border shows
  field: {
    flexDirection: "row",
    alignItems: "center",
    height: 54,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "transparent",
    backgroundColor: C.fieldBg,
    paddingHorizontal: 14,
  },
  fieldFocused: {
    backgroundColor: C.fieldFocusedBg,
    ...Platform.select({
      ios: {
        shadowColor: C.brand,
        shadowOpacity: 0.08,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
      },
      web: { boxShadow: "0 0 0 2px rgba(82,60,59,0.08)" },
      default: {},
    }),
  },
  fieldError: {
    borderColor: C.error,
  },
  // Regular weight, like Home's search bar
  input: {
    flex: 1,
    height: "100%",
    fontSize: 14,
    fontFamily: "Figtree",
    fontWeight: "400",
    color: C.ink,
    letterSpacing: 0.3,
    paddingVertical: 0,
    includeFontPadding: false,
    ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
  },
  errorText: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 16,
    color: C.error,
    fontFamily: "Figtree",
  },
  link: {
    color: C.ink,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "transparent",
  },
  scrollContent: {
    flexGrow: 1,
  },
  hero: {
    flex: 1,
  },
  bottomScrim: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "55%",
  },
  closeButton: {
    position: "absolute",
    right: 16,
    zIndex: 20,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  skipButton: {
    position: "absolute",
    right: 16,
    zIndex: 20,
    minWidth: 72,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 6,
    paddingLeft: 12,
    paddingRight: 8,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  skipText: {
    flexGrow: 1,
    textAlign: "center",
    color: "#FFFFFF",
    fontFamily: "Figtree",
    fontWeight: "600",
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
  },
  brandLockup: {
    position: "absolute",
    left: 24,
    right: 24,
    bottom: 24 + 22, // clears the card's overlap
  },
  tagline: {
    marginTop: 10,
    color: "rgba(255,255,255,0.88)",
    fontFamily: "Figtree",
    fontSize: 13.5,
    letterSpacing: 0.2,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    marginTop: -22,
    paddingHorizontal: 24,
    paddingTop: 26,
  },
  cta: {
    marginTop: 14,
    height: 54,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
    gap: 8,
    backgroundColor: C.brand,
  },
  ctaPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  ctaIconSlot: {
    width: 20,
    alignItems: "center",
  },
  ctaText: {
    flexGrow: 1,
    flexShrink: 1,
    textAlign: "center",
    color: "#FFFFFF",
    fontSize: 15,
    lineHeight: 20,
    fontFamily: "Figtree",
    fontWeight: "400",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    includeFontPadding: false,
  },
  termsText: {
    marginTop: 14,
    textAlign: "center",
    fontSize: 11.5,
    lineHeight: 17,
    color: C.body,
    fontFamily: "Figtree",
  },
  link: {
    color: C.ink,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  trustStrip: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: C.hairline,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  badgesRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  badge: {
    width: 24,
    height: 24,
  },
  trustDivider: {
    width: 1,
    height: 16,
    backgroundColor: C.hairline,
    marginHorizontal: 12,
  },
  trustText: {
    minWidth: 148,
    fontSize: 12,
    lineHeight: 16,
    color: C.body,
    fontFamily: "Figtree",
    fontWeight: "600",
    includeFontPadding: false,
  },
});


// Labelled text field used across registration & modals
export function AuthField({ label, error, focused, inputRef, onLayout, style, ...inputProps }) {
  return (
    <View style={style} onLayout={onLayout}>
      <Text style={authStyles.fieldLabel}>{label}</Text>
      <Pressable
        onPress={() => inputRef?.current?.focus()}
        style={[authStyles.field, focused && authStyles.fieldFocused, Boolean(error) && authStyles.fieldError]}
      >
        <TextInput
          ref={inputRef}
          style={authStyles.input}
          placeholderTextColor={C.placeholder}
          selectionColor={C.brand}
          cursorColor={C.brand}
          maxFontSizeMultiplier={1.3}
          textAlignVertical="center"
          {...inputProps}
        />
      </Pressable>
      {Boolean(error) && <Text style={authStyles.errorText}>{error}</Text>}
    </View>
  );
}
