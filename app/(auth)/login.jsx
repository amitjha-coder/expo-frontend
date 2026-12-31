import React, { useEffect, useState, useRef } from "react";
import { View, Text, TextInput, Pressable, StyleSheet, Platform, Keyboard, BackHandler } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useDispatch, useSelector } from "react-redux";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";

import { requestOtp } from "@/store/slices/authSlice";
import { isValidMobile, getMobileError } from "@/utils/validation";
import { sendOtpApi } from "@/lib/api";
import { pushPageView, pushPromoClick, trackOtpRequested } from "@/lib/analytics";
import {
  AuthScreen,
  AuthPrimaryButton,
  IndiaFlag,
  AUTH_COLORS as C,
  authStyles,
  formatMobile,
  getAuthSource,
} from "@/components/auth/AuthUI";

import {
  getAndroidAppHash,
  armAndroidSmsListenerBeforeSend,
  syncAndroidSmsListenerMode,
  stopAndroidSmsListener,
} from "@/utils/smsUserConsent";

// Accepts typed, pasted or autofilled input ("+91 98765 43210", "09876543210")
// and returns the 10-digit national number.
const toNationalNumber = (text) => {
  let digits = text.replace(/\D/g, "");
  if (digits.length >= 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
};

export default function LoginScreen() {
  const dispatch = useDispatch();
  const { returnUrl } = useLocalSearchParams();
  const inputRef = useRef(null);

  const [mobile, setMobile] = useState("");
  const [loading, setLoading] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  // Show the phone error once the field is left with something typed, or on submit.
  const [blurred, setBlurred] = useState(false);

  const isLoggedIn = useSelector((s) => s.auth.isLoggedIn);

  // 🔒 Redirect if already logged in
  useEffect(() => {
    if (isLoggedIn) {
      if (returnUrl) {
        router.replace(returnUrl);
      } else {
        router.replace("/(tabs)");
      }
    }
  }, [isLoggedIn, returnUrl]);

  // 🔒 Disable hardware back on login screen
  useEffect(() => {
    const backAction = () => true;
    const sub = BackHandler.addEventListener("hardwareBackPress", backAction);
    return () => sub.remove();
  }, []);

  // 📊 Analytics: Page View
  useEffect(() => {
    pushPageView({
      page_name: "Login",
      location_id: "login_page",
      source: getAuthSource(),
    });
  }, []);

  const handleSkip = () => {
    pushPromoClick({
      creative_name: "skip login",
      promo_id: "login_skip",
      promo_name: "Skip Login CTA",
      location_id: "login_page",
      source: getAuthSource(),
    });
    router.replace(returnUrl || "/(tabs)");
  };

  const handleRequestOtp = async () => {
    Keyboard.dismiss();

    if (!isValidMobile(mobile)) {
      setSubmitted(true);
      return;
    }
    setSubmitted(false);

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }

    try {
      setLoading(true);
      const hash = Platform.OS === "android" ? await getAndroidAppHash() : null;
      // Listen before sending: a fast SMS that lands before the reply is otherwise missed.
      const armedMode = await armAndroidSmsListenerBeforeSend(hash);

      const res = await sendOtpApi(mobile, hash);

      if (res.type === "success") {
        syncAndroidSmsListenerMode(armedMode, res.smsMode);
        trackOtpRequested({ mobile, method: "phone_otp", source: getAuthSource() });
        pushPromoClick({
          creative_name: "request otp button",
          promo_id: "login_request_otp",
          promo_name: "Request OTP CTA",
          location_id: "login_page",
          source: getAuthSource(),
        });

        dispatch(requestOtp(mobile));
        Toast.show({
          type: "success",
          text1: "OTP Sent",
          text2: "Please check your messages",
        });

        router.push({
          pathname: "/(auth)/otp",
          params: { returnUrl, mobile },
        });
      } else {
        // No OTP is coming: stop listening, or an unrelated SMS with a code can pop
        // Google's consent sheet over other screens for the next 5 minutes.
        stopAndroidSmsListener();
        Toast.show({
          type: "error",
          text1: "Failed",
          text2: res.message || "Could not send OTP",
        });
      }
    } catch (err) {
      stopAndroidSmsListener();
      Toast.show({
        type: "error",
        text1: "Error",
        text2: err.message || "Something went wrong",
      });
    } finally {
      setLoading(false);
    }
  };

  const mobileError = getMobileError(mobile);
  const isComplete = !mobileError;
  const showError = Boolean(mobileError) && (submitted || (blurred && !isFocused && mobile.length > 0));

  return (
    <AuthScreen onSkip={handleSkip}>
      <Text style={authStyles.title}>Log in or Sign Up</Text>
      <Text style={authStyles.subtitle} maxFontSizeMultiplier={1.3}>
        We&apos;ll send a 4-digit OTP to this number.
      </Text>

      {/* Phone field */}
      <Text style={authStyles.fieldLabel}>Mobile number</Text>
      <Pressable
        onPress={() => inputRef.current?.focus()}
        style={[
          authStyles.field,
          isFocused && authStyles.fieldFocused,
          showError && authStyles.fieldError,
        ]}
      >
        <View style={styles.prefix}>
          <IndiaFlag width={20} height={14} />
          <Text style={styles.prefixText} numberOfLines={1} maxFontSizeMultiplier={1.15}>
            +91
          </Text>
        </View>
        <View style={styles.prefixDivider} />

        <TextInput
          ref={inputRef}
          style={authStyles.input}
          placeholder="Enter Mobile Number"
          placeholderTextColor={C.placeholder}
          keyboardType="number-pad"
          textContentType="telephoneNumber"
          autoComplete="tel-national"
          autoCapitalize="none"
          autoCorrect={false}
          importantForAutofill="yes"
          maxFontSizeMultiplier={1.3}
          value={formatMobile(mobile)}
          onChangeText={(text) => {
            setMobile(toNationalNumber(text));
            setSubmitted(false);
          }}
          editable={!loading}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false);
            setBlurred(true);
          }}
          onSubmitEditing={handleRequestOtp}
          returnKeyType="done"
          selectionColor={C.brand}
          cursorColor={C.brand}
          accessibilityLabel="Mobile number"
          textAlignVertical="center"
        />

        {isComplete ? (
          <Ionicons name="checkmark-circle" size={20} color={C.success} style={styles.trailingIcon} />
        ) : mobile.length > 0 ? (
          <Pressable
            onPress={() => setMobile("")}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Clear mobile number"
            style={styles.trailingIcon}
          >
            <Ionicons name="close-circle" size={18} color="#A89895" />
          </Pressable>
        ) : null}
      </Pressable>

      {showError && (
        <Text style={authStyles.errorText} accessibilityLiveRegion="polite">
          {mobileError}
        </Text>
      )}

      <AuthPrimaryButton label="Request OTP" onPress={handleRequestOtp} loading={loading} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  prefix: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  // Fixed slot wider than the text: Android clips text sized exactly to itself
  prefixText: {
    minWidth: 34,
    fontSize: 14,
    lineHeight: 18,
    fontFamily: "Figtree",
    fontWeight: "400",
    color: C.ink,
    includeFontPadding: false,
  },
  prefixDivider: {
    width: 1,
    height: 22,
    backgroundColor: C.fieldBorder,
    marginLeft: 4,
    marginRight: 12,
  },
  trailingIcon: {
    marginLeft: 8,
  },
});
