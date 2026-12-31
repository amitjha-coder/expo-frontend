import React, { useEffect, useState, useRef } from "react";
import { View, Text, TextInput, Pressable, StyleSheet, Platform, Keyboard } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useDispatch, useSelector } from "react-redux";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Toast from "react-native-toast-message";

import { loginSuccess, requestOtp } from "@/store/slices/authSlice";
import { verifyOtpApi, sendOtpApi, attachCartApi, getCartSessionId } from "@/lib/api";
import { pushPageView, logLogin, setAnalyticsUserId, trackOtpRequested, trackOtpEntered } from "@/lib/analytics";
import {
  AuthScreen,
  AuthPrimaryButton,
  AUTH_COLORS as C,
  authStyles,
  formatMobile,
  getAuthSource,
} from "@/components/auth/AuthUI";

import {
  getAndroidAppHash,
  armAndroidSmsListener,
  armAndroidSmsListenerBeforeSend,
  syncAndroidSmsListenerMode,
  stopAndroidSmsListener,
  subscribeAndroidSmsOtp,
} from "@/utils/smsUserConsent";

const OTP_LENGTH = 4;
const RESEND_SECONDS = 30;
const EMPTY_OTP = ["", "", "", ""];

export default function OtpScreen() {
  const dispatch = useDispatch();
  const { returnUrl, mobile: paramMobile } = useLocalSearchParams();

  const [otp, setOtp] = useState(EMPTY_OTP);
  const [loading, setLoading] = useState(false);
  const [timer, setTimer] = useState(RESEND_SECONDS);
  const [error, setError] = useState("");
  const [otpFocused, setOtpFocused] = useState(false);
  const [boxesY, setBoxesY] = useState(null);

  const otpInputRef = useRef(null);
  const isVerifying = useRef(false);

  const { otpRequested, isLoggedIn, mobile: reduxMobile } = useSelector((s) => s.auth);
  const mobile = paramMobile || reduxMobile || "";

  // 📊 Analytics: Page View
  useEffect(() => {
    pushPageView({
      page_name: "OTP Verification",
      location_id: "auth_otp",
      source: getAuthSource(),
    });
  }, []);

  // 🔒 Redirect logic
  useEffect(() => {
    if (!otpRequested && !isLoggedIn && !mobile) {
      router.replace("/(auth)/login");
    }
    if (isLoggedIn) {
      if (returnUrl) {
        router.replace(returnUrl);
      } else {
        router.replace("/(tabs)");
      }
    }
  }, [otpRequested, isLoggedIn, returnUrl, mobile]);

  // ⏱ Countdown timer for resend
  useEffect(() => {
    let interval;
    if (timer > 0) {
      interval = setInterval(() => setTimer((prev) => prev - 1), 1000);
    }
    return () => clearInterval(interval);
  }, [timer]);

  // 📲 Android SMS autofill listener (zero-tap SMS Retriever when hash template active, else SMS User Consent)
  useEffect(() => {
    if (Platform.OS !== "android") return;

    const unsubscribe = subscribeAndroidSmsOtp((code) => {
      setOtp(code.slice(0, OTP_LENGTH).split(""));
      setError("");
      Keyboard.dismiss();
    });

    armAndroidSmsListener().catch(() => {});

    return () => {
      unsubscribe();
      stopAndroidSmsListener();
    };
  }, []);

  // Auto focus OTP input on mount
  useEffect(() => {
    const timeout = setTimeout(() => {
      otpInputRef.current?.focus();
    }, 400);
    return () => clearTimeout(timeout);
  }, []);

  // Single-input OTP handler: eliminates stale-closure / rapid-keystroke race conditions
  // when Android Gboard or iOS keyboard autofills/pastes all 4 digits.
  const handleOtpChange = (value) => {
    const cleaned = value.replace(/[^0-9]/g, "").slice(0, OTP_LENGTH);
    setError("");
    setOtp(EMPTY_OTP.map((_, i) => cleaned[i] || ""));
  };

  const otpString = otp.join("");

  // Resend OTP
  const handleResend = async () => {
    if (timer > 0 || loading) return;
    try {
      setLoading(true);
      const hash = Platform.OS === "android" ? await getAndroidAppHash() : null;
      // Listen before sending: a fast SMS that lands before the reply is otherwise missed.
      const armedMode = await armAndroidSmsListenerBeforeSend(hash);

      const res = await sendOtpApi(mobile, hash);
      if (res.type === "success") {
        syncAndroidSmsListenerMode(armedMode, res.smsMode);
        trackOtpRequested({ mobile, method: "phone_otp", source: getAuthSource() });
        Toast.show({
          type: "success",
          text1: "OTP Resent",
          text2: "A new OTP has been sent to your mobile",
        });
        setTimer(RESEND_SECONDS);
        setOtp(EMPTY_OTP);
        setError("");
        otpInputRef.current?.focus();
      } else {
        Toast.show({
          type: "error",
          text1: "Failed",
          text2: res.message || "Could not send OTP",
        });
      }
    } catch (err) {
      Toast.show({
        type: "error",
        text1: "Error",
        text2: err.message || "Failed to resend OTP",
      });
    } finally {
      setLoading(false);
    }
  };

  // Verify OTP
  const handleVerify = async () => {
    if (isVerifying.current) return;
    if (otpString.length < OTP_LENGTH) {
      setError(otpString.length === 0 ? "OTP is required" : "Enter the 4-digit OTP");
      return;
    }

    try {
      isVerifying.current = true;
      setLoading(true);
      Keyboard.dismiss();

      const res = await verifyOtpApi(mobile, otpString);

      if (res.status === "LOGIN") {
        trackOtpEntered({ mobile, method: "phone_otp", source: getAuthSource() });
        const authToken = res.accessToken || res.token;

        if (res.user?.id) {
          setAnalyticsUserId(res.user.id);
        }
        logLogin({
          method: "phone_otp",
          user: res.user,
          mobile,
          source: getAuthSource(),
        });

        // 1️⃣ Save login state in Redux
        dispatch(loginSuccess({ ...res, token: authToken }));

        // 2️⃣ Cart linking
        try {
          const sessionId = await getCartSessionId();
          if (res.user?.id && sessionId) {
            await attachCartApi({
              userId: res.user.id,
              sessionId,
            });
          }
        } catch (cartErr) {
          console.warn("Cart linking failed silently:", cartErr);
        }

        Toast.show({
          type: "success",
          text1: "Login Successful",
          text2: "Welcome back!",
        });

        if (returnUrl) {
          router.replace(returnUrl);
        } else {
          router.replace("/(tabs)");
        }
      } else if (res.status === "REGISTER_REQUIRED") {
        trackOtpEntered({ mobile, method: "phone_otp", source: getAuthSource() });
        dispatch(requestOtp(mobile));
        Toast.show({
          type: "info",
          text1: "Registration Required",
          text2: "Please complete your profile to continue",
        });
        router.push({
          pathname: "/(auth)/register",
          params: { returnUrl, mobile },
        });
      } else {
        // Wrong code: clear the boxes and let them retype
        setError(res.message || "Incorrect OTP. Please try again.");
        setOtp(EMPTY_OTP);
        setTimeout(() => otpInputRef.current?.focus(), 50);
      }
    } catch (err) {
      setError(err.message || "OTP verification failed. Please try again.");
    } finally {
      setLoading(false);
      isVerifying.current = false;
    }
  };

  // Auto trigger verification when 4 digits are entered
  // (handleVerify reads the latest otp each render; re-running on every new
  // handleVerify identity would re-verify, so only the code itself is a trigger)
  useEffect(() => {
    if (otpString.length === OTP_LENGTH && !isVerifying.current) {
      handleVerify();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otpString]);

  const goChangeNumber = () =>
    router.replace({ pathname: "/(auth)/login", params: { returnUrl } });

  const mm = Math.floor(timer / 60);
  const ss = String(timer % 60).padStart(2, "0");

  return (
    <AuthScreen focusedFieldY={otpFocused ? boxesY : null}>
      <Text style={authStyles.title}>Enter OTP</Text>
      {/* One full-width line with a nested link — never clipped on Android */}
      <Text style={authStyles.subtitle} maxFontSizeMultiplier={1.3}>
        Sent to +91 {formatMobile(String(mobile))}
        {"  ·  "}
        <Text style={authStyles.link} onPress={goChangeNumber}>
          Change
        </Text>
      </Text>

      <Pressable
        style={styles.otpWrap}
        onLayout={(e) => setBoxesY(e.nativeEvent.layout.y)}
        onPress={() => otpInputRef.current?.focus()}
      >
        <View style={styles.otpRow} pointerEvents="none">
          {[0, 1, 2, 3].map((index) => {
            const digit = otp[index] || "";
            const isActiveBox =
              otpFocused &&
              (index === otpString.length ||
                (otpString.length === OTP_LENGTH && index === OTP_LENGTH - 1));
            return (
              <View
                key={index}
                style={[
                  styles.otpBox,
                  isActiveBox && styles.otpBoxFocused,
                  Boolean(error) && authStyles.fieldError,
                ]}
              >
                <Text
                  style={[styles.otpDigit, !digit && styles.otpPlaceholder]}
                  maxFontSizeMultiplier={1.2}
                >
                  {digit || "–"}
                </Text>
              </View>
            );
          })}
        </View>
        <TextInput
          ref={otpInputRef}
          style={styles.hiddenOtpInput}
          value={otpString}
          onChangeText={handleOtpChange}
          keyboardType="number-pad"
          maxLength={OTP_LENGTH}
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          importantForAutofill="yes"
          caretHidden
          editable={!loading}
          onFocus={() => setOtpFocused(true)}
          onBlur={() => setOtpFocused(false)}
          accessibilityLabel="Enter 4-digit OTP"
        />
      </Pressable>

      {Boolean(error) && <Text style={authStyles.errorText}>{error}</Text>}

      <Text style={styles.resendText} maxFontSizeMultiplier={1.3}>
        Didn&apos;t get it?{" "}
        {timer > 0 ? (
          <Text>
            Resend in <Text style={styles.timerText}>{mm}:{ss}</Text>
          </Text>
        ) : (
          <Text style={authStyles.link} onPress={handleResend}>
            Resend OTP
          </Text>
        )}
      </Text>

      <AuthPrimaryButton label="Verify OTP" onPress={handleVerify} loading={loading} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  otpWrap: {
    position: "relative",
    marginTop: 22,
  },
  otpRow: {
    flexDirection: "row",
    gap: 12,
  },
  // Covers the whole row of OTP boxes so a tap anywhere focuses it. Explicit fill:
  // RN 0.88 native no longer exports StyleSheet.absoluteFillObject (it spread nothing).
  hiddenOtpInput: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.01,
    color: "transparent",
    backgroundColor: "transparent",
    zIndex: 2,
    ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
  },
  otpBox: {
    flex: 1,
    height: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "transparent",
    backgroundColor: "#FAFAFA",
    justifyContent: "center",
    alignItems: "center",
  },
  otpBoxFocused: {
    backgroundColor: "#FAFAFA",
    borderColor: C.brand,
  },
  otpDigit: {
    textAlign: "center",
    fontSize: 20,
    lineHeight: 24,
    fontFamily: "Figtree",
    fontWeight: "500",
    color: C.ink,
    includeFontPadding: false,
  },
  otpPlaceholder: {
    color: C.placeholder,
  },
  resendText: {
    marginTop: 14,
    textAlign: "center",
    fontSize: 12.5,
    lineHeight: 18,
    color: C.body,
    fontFamily: "Figtree",
  },
  timerText: {
    fontWeight: "600",
    color: C.ink,
  },
});
