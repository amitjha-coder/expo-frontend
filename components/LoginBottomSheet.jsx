import React, { forwardRef, useImperativeHandle, useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Platform,
  Keyboard,
  Modal,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useDispatch } from "react-redux";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Toast from "react-native-toast-message";

import { requestOtp, loginSuccess } from "@/store/slices/authSlice";
import { sendOtpApi, verifyOtpApi, getCartSessionId, attachCartApi, registerCustomer, mergeWishlistApi } from "@/lib/api";
import { logLogin, logSignUp, setAnalyticsUserId, pushPromoClick, trackOtpRequested, trackOtpEntered } from "@/lib/analytics";
import {
  isValidEmail,
  isValidMobile,
  getMobileError,
  getEmailError,
  cleanEmailInput,
  EMAIL_MAX_LENGTH,
} from "@/utils/validation";

import {
  AuthScreen,
  AuthPrimaryButton,
  AuthField,
  IndiaFlag,
  AUTH_COLORS as C,
  authStyles,
  formatMobile,
  getAuthSource,
} from "@/components/auth/AuthUI";
import AuthVideoBackground from "@/components/auth/AuthVideoBackground";
import SlideUpModal from "@/components/SlideUpModal";

import {
  getAndroidAppHash,
  armAndroidSmsListener,
  armAndroidSmsListenerBeforeSend,
  syncAndroidSmsListenerMode,
  stopAndroidSmsListener,
  subscribeAndroidSmsOtp,
} from "@/utils/smsUserConsent";

const toNationalNumber = (text = "") => {
  let digits = text.replace(/\D/g, "");
  if (digits.length >= 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
};

const OTP_LENGTH = 4;
const RESEND_SECONDS = 30;
const EMPTY_OTP = ["", "", "", ""];

export const LoginBottomSheet = forwardRef(
  (
    {
      onSuccess,
      variant = "default",
      drawerTitle = "Checkout Securely",
      drawerSubtitle = "Login / Signup to proceed checkout",
    },
    ref
  ) => {
  const dispatch = useDispatch();

  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState("phone"); // 'phone' | 'otp' | 'register'
  const [mobile, setMobile] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState(EMPTY_OTP);
  const [loading, setLoading] = useState(false);
  const [timer, setTimer] = useState(RESEND_SECONDS);

  // Focus and error states
  const [isPhoneFocused, setIsPhoneFocused] = useState(false);
  const [phoneSubmitted, setPhoneSubmitted] = useState(false);
  const [otpFocused, setOtpFocused] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [boxesY, setBoxesY] = useState(null);
  const [registerSubmitted, setRegisterSubmitted] = useState(false);
  const [registerFocused, setRegisterFocused] = useState(null);
  // Errors also show once a field is left (not only after submit).
  const [phoneBlurred, setPhoneBlurred] = useState(false);
  const [registerTouched, setRegisterTouched] = useState({});

  const phoneInputRef = useRef(null);
  const otpInputRef = useRef(null);
  const firstRef = useRef(null);
  const lastRef = useRef(null);
  const emailRef = useRef(null);
  const isVerifying = useRef(false);
  const dynamicOnSuccess = useRef(null);

  const handleClose = () => {
    setVisible(false);
    Keyboard.dismiss();
    setStep("phone");
    setMobile("");
    setFirstName("");
    setLastName("");
    setEmail("");
    setOtp(EMPTY_OTP);
    setPhoneSubmitted(false);
    setOtpError("");
    setRegisterSubmitted(false);
  };

  useImperativeHandle(ref, () => ({
    open(initialMode = "login", onSuccessCb = null) {
      dynamicOnSuccess.current = onSuccessCb;
      setStep(initialMode === "register" ? "register" : "phone");
      setMobile("");
      setFirstName("");
      setLastName("");
      setEmail("");
      setOtp(EMPTY_OTP);
      setPhoneSubmitted(false);
      setOtpError("");
      setRegisterSubmitted(false);
      setVisible(true);
    },
    present(initialMode = "login", onSuccessCb = null) {
      dynamicOnSuccess.current = onSuccessCb;
      setStep(initialMode === "register" ? "register" : "phone");
      setMobile("");
      setFirstName("");
      setLastName("");
      setEmail("");
      setOtp(EMPTY_OTP);
      setPhoneSubmitted(false);
      setOtpError("");
      setRegisterSubmitted(false);
      setVisible(true);
    },
    close() {
      handleClose();
    },
    dismiss() {
      handleClose();
    },
  }));

  /* ================= OTP TIMER ================= */
  useEffect(() => {
    let interval;
    if (step === "otp" && timer > 0) {
      interval = setInterval(() => setTimer((prev) => prev - 1), 1000);
    }
    return () => clearInterval(interval);
  }, [step, timer]);

  /* ================= ANDROID SMS AUTOFILL LISTENER (zero-tap SMS Retriever / 1-tap User Consent) ================= */
  useEffect(() => {
    if (!visible || step !== "otp" || Platform.OS !== "android") return;

    const unsubscribe = subscribeAndroidSmsOtp((code) => {
      setOtp(code.slice(0, OTP_LENGTH).split(""));
      setOtpError("");
      Keyboard.dismiss();
    });

    armAndroidSmsListener().catch(() => {});

    return () => {
      unsubscribe();
      stopAndroidSmsListener();
    };
  }, [visible, step]);

  /* ================= AUTO FOCUS OTP INPUT (iOS/Android Keyboard Autofill) ================= */
  useEffect(() => {
    if (visible && step === "otp") {
      const t = setTimeout(() => {
        otpInputRef.current?.focus();
      }, 350);
      return () => clearTimeout(t);
    }
  }, [visible, step]);

  const otpString = otp.join("");

  /* ================= AUTO VERIFY OTP ================= */
  useEffect(() => {
    if (step === "otp" && otpString.length === OTP_LENGTH && !isVerifying.current) {
      handleVerify();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otpString, step]);

  // Single-input OTP handler: eliminates stale-closure / rapid-keystroke race conditions
  // when Android Gboard or iOS keyboard autofills/pastes all 4 digits.
  const handleOtpChange = (value) => {
    setOtpError("");
    const cleaned = value.replace(/[^0-9]/g, "").slice(0, OTP_LENGTH);
    setOtp(EMPTY_OTP.map((_, i) => cleaned[i] || ""));
  };

  /* ================= SEND OTP ================= */
  const handleSendOtp = async () => {
    if (!isValidMobile(mobile)) {
      Keyboard.dismiss();
      setPhoneSubmitted(true);
      return;
    }
    setPhoneSubmitted(false);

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
          location_id: "bottom_sheet_login",
          source: getAuthSource(),
        });

        dispatch(requestOtp(mobile));
        setStep("otp");
        setTimer(RESEND_SECONDS);
        setOtp(EMPTY_OTP);
        setOtpError("");
        Toast.show({ type: "success", text1: "OTP Sent", text2: "Please check your messages" });
      } else {
        // No OTP is coming: stop listening, or an unrelated SMS with a code can pop
        // Google's consent sheet over other screens for the next 5 minutes.
        stopAndroidSmsListener();
        Toast.show({ type: "error", text1: "Failed", text2: res.message || "Could not send OTP" });
      }
    } catch (err) {
      stopAndroidSmsListener();
      Toast.show({ type: "error", text1: "Error", text2: err.message || "Something went wrong" });
    } finally {
      setLoading(false);
    }
  };

  /* ================= RESEND OTP ================= */
  const handleResendOtp = async () => {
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
        setOtpError("");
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

  const linkGuestDataAfterAuth = async (userId) => {
    try {
      const sessionId = await getCartSessionId();
      if (userId && sessionId) {
        await attachCartApi({ userId, sessionId });
        await mergeWishlistApi(userId, sessionId);
      }
    } catch (e) {
      console.warn("Cart linking failed silently:", e);
    }
  };

  /* ================= VERIFY OTP ================= */
  const handleVerify = async () => {
    if (isVerifying.current) return;
    if (otpString.length < OTP_LENGTH) {
      setOtpError(otpString.length === 0 ? "OTP is required" : "Enter the 4-digit OTP");
      return;
    }
    Keyboard.dismiss();
    try {
      isVerifying.current = true;
      setLoading(true);
      const res = await verifyOtpApi(mobile, otpString);

      if (res.status === "LOGIN") {
        trackOtpEntered({ mobile, method: "phone_otp", source: getAuthSource() });
        const userData = res.user;
        const authToken = res.accessToken || res.token;

        if (userData?.id) {
          setAnalyticsUserId(userData.id);
          logLogin({
            method: "phone_otp",
            user: userData,
            mobile,
            source: getAuthSource(),
          });
          dispatch(
            loginSuccess({
              token: authToken,
              user: userData,
              shopifyAccessToken: res.shopifyAccessToken || null,
            })
          );

          await linkGuestDataAfterAuth(userData.id);

          Toast.show({ type: "success", text1: "Verified", text2: "Logged in successfully" });

          handleClose();
          if (dynamicOnSuccess.current) {
            const cb = dynamicOnSuccess.current;
            dynamicOnSuccess.current = null;
            setTimeout(() => cb(), 300);
          } else if (onSuccess) {
            setTimeout(() => onSuccess(), 300);
          }
        }
      } else if (res.status === "REGISTER_REQUIRED") {
        trackOtpEntered({ mobile, method: "phone_otp", source: getAuthSource() });
        setStep("register");
        Toast.show({ type: "info", text1: "Registration Required", text2: "Please complete your profile" });
      } else {
        setOtpError(res.message || "Incorrect OTP. Please try again.");
        setOtp(EMPTY_OTP);
        setTimeout(() => otpInputRef.current?.focus(), 50);
      }
    } catch (err) {
      setOtpError(err.message || "OTP verification failed. Please try again.");
    } finally {
      setLoading(false);
      isVerifying.current = false;
    }
  };

  /* ================= REGISTER ================= */
  const handleRegister = async () => {
    Keyboard.dismiss();
    setRegisterSubmitted(true);
    if (!firstName.trim() || !lastName.trim() || !isValidEmail(email.trim())) {
      return;
    }
    try {
      setLoading(true);
      const res = await registerCustomer({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        mobile: mobile.trim(),
      });

      if (res.status === "LOGIN" || res.user) {
        const userData = res.user;
        const authToken = res.accessToken || res.token;

        if (userData?.id) {
          setAnalyticsUserId(userData.id);
        }
        logSignUp({
          method: "phone_otp",
          user: userData,
          mobile,
          source: getAuthSource(),
        });

        dispatch(
          loginSuccess({
            token: authToken,
            user: userData,
            shopifyAccessToken: res.shopifyAccessToken || null,
          })
        );

        await linkGuestDataAfterAuth(userData.id);

        Toast.show({ type: "success", text1: "Success", text2: "Account created successfully" });

        handleClose();
        if (dynamicOnSuccess.current) {
          const cb = dynamicOnSuccess.current;
          dynamicOnSuccess.current = null;
          setTimeout(() => cb(), 300);
        } else if (onSuccess) {
          setTimeout(() => onSuccess(), 300);
        }
      } else {
        Toast.show({ type: "error", text1: "Registration Failed", text2: res.error || res.message || "Something went wrong" });
      }
    } catch (err) {
      Toast.show({ type: "error", text1: "Error", text2: err.message || "Could not register" });
    } finally {
      setLoading(false);
    }
  };

  const mobileError = getMobileError(mobile);
  const isMobileComplete = !mobileError;
  const showPhoneError =
    Boolean(mobileError) && (phoneSubmitted || (phoneBlurred && !isPhoneFocused && mobile.length > 0));

  const registerErrors = {
    first: firstName.trim() ? "" : "First name is required",
    last: lastName.trim() ? "" : "Last name is required",
    email: getEmailError(email, { required: true }),
  };
  const registerShown = (key) =>
    registerSubmitted || (registerTouched[key] && registerFocused !== key) ? registerErrors[key] : "";
  const leaveRegisterField = (key) => () => {
    setRegisterFocused((c) => (c === key ? null : c));
    setRegisterTouched((t) => (t[key] ? t : { ...t, [key]: true }));
  };

  if (variant === "checkoutDrawer") {
    return (
      <SlideUpModal
        visible={visible}
        onClose={handleClose}
        contentStyle={styles.drawerSheet}
      >
            <View style={styles.drawerHandle} />
            <TouchableOpacity
              style={styles.drawerCloseBtn}
              onPress={handleClose}
              hitSlop={10}
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={20} color="#270F05" />
            </TouchableOpacity>

            <ScrollView
              bounces={false}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {step === "phone" && (
                <View style={styles.drawerBody}>
                  <Text style={styles.drawerTitle}>{drawerTitle}</Text>
                  {!!drawerSubtitle && (
                    <Text style={styles.drawerSubtitle}>{drawerSubtitle}</Text>
                  )}

                  {/* Same field as the full-screen login (phone step below) */}
                  <Pressable
                    onPress={() => phoneInputRef.current?.focus()}
                    style={[
                      authStyles.field,
                      isPhoneFocused && authStyles.fieldFocused,
                      showPhoneError && authStyles.fieldError,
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
                      ref={phoneInputRef}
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
                      maxLength={12}
                      value={formatMobile(mobile)}
                      onChangeText={(text) => {
                        setMobile(toNationalNumber(text));
                        setPhoneSubmitted(false);
                      }}
                      editable={!loading}
                      onFocus={() => setIsPhoneFocused(true)}
                      onBlur={() => {
                        setIsPhoneFocused(false);
                        setPhoneBlurred(true);
                      }}
                      onSubmitEditing={handleSendOtp}
                      returnKeyType="done"
                      selectionColor={C.brand}
                      cursorColor={C.brand}
                      accessibilityLabel="Mobile number"
                      textAlignVertical="center"
                    />

                    {isMobileComplete ? (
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

                  {showPhoneError && (
                    <Text style={authStyles.errorText}>{mobileError}</Text>
                  )}

                  <Text style={styles.drawerTerms}>
                    By proceeding you accept Lucira&apos;s{" "}
                    <Text
                      style={styles.drawerTermsLink}
                      onPress={() =>
                        Linking.openURL("https://www.lucirajewelry.com/pages/exclusive-promotions-page")
                      }
                    >
                      Terms &amp; Conditions
                    </Text>{" "}
                    &amp;{" "}
                    <Text
                      style={styles.drawerTermsLink}
                      onPress={() =>
                        Linking.openURL("https://www.lucirajewelry.com/pages/privacy-policy")
                      }
                    >
                      Privacy Policy
                    </Text>
                  </Text>

                  <TouchableOpacity
                    style={[styles.drawerPrimaryBtn, loading && { opacity: 0.7 }]}
                    onPress={handleSendOtp}
                    disabled={loading}
                    activeOpacity={0.85}
                  >
                    {loading ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Text style={styles.drawerPrimaryBtnText}>CONTINUE</Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {step === "otp" && (
                <View style={styles.drawerBody}>
                  <View style={styles.drawerOtpHeader}>
                    <Text style={styles.drawerOtpPhone}>+91 {formatMobile(String(mobile))}</Text>
                    <TouchableOpacity
                      onPress={() => {
                        setStep("phone");
                        setOtp(EMPTY_OTP);
                        setOtpError("");
                      }}
                      hitSlop={8}
                    >
                      <Ionicons name="create-outline" size={16} color="#594340" />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.drawerSubtitle}>Enter OTP sent to given Number</Text>

                  <Pressable
                    style={styles.drawerOtpWrap}
                    onPress={() => otpInputRef.current?.focus()}
                  >
                    <View style={styles.drawerOtpRow} pointerEvents="none">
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
                              styles.drawerOtpBox,
                              isActiveBox && styles.drawerBoxFocused,
                              Boolean(otpError) && styles.drawerBoxError,
                            ]}
                          >
                            <Text
                              style={[
                                styles.drawerOtpDigit,
                                !digit && styles.otpPlaceholder,
                              ]}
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

                  <Text style={styles.drawerResendText}>
                    {timer > 0 ? (
                      <>
                        Resend OTP in{" "}
                        <Text style={styles.drawerResendBold}>
                          {String(Math.floor(timer / 60)).padStart(2, "0")}:
                          {String(timer % 60).padStart(2, "0")}
                        </Text>
                      </>
                    ) : (
                      <Text style={styles.drawerResendLink} onPress={handleResendOtp}>
                        Resend OTP
                      </Text>
                    )}
                  </Text>

                  {Boolean(otpError) && (
                    <Text style={[styles.drawerErrorText, { textAlign: "center" }]}>
                      {otpError}
                    </Text>
                  )}

                  <TouchableOpacity
                    style={[styles.drawerPrimaryBtn, loading && { opacity: 0.7 }]}
                    onPress={() => handleVerify()}
                    disabled={loading}
                    activeOpacity={0.85}
                  >
                    {loading ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Text style={styles.drawerPrimaryBtnText}>VERIFY</Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {step === "register" && (
                <View style={styles.drawerBody}>
                  <View style={styles.drawerVerifiedRow}>
                    <Ionicons name="checkmark-circle-outline" size={20} color="#15803D" />
                    <Text style={styles.drawerVerifiedTitle}>Verified Successfully</Text>
                  </View>
                  <Text style={styles.drawerSubtitle}>Welcome to Lucira Jewelry</Text>

                  <View style={styles.drawerNameRow}>
                    <TextInput
                      ref={firstRef}
                      style={[
                        styles.drawerFieldInput,
                        { flex: 1 },
                        Boolean(registerShown("first")) && styles.drawerBoxError,
                      ]}
                      placeholder="First Name *"
                      placeholderTextColor="#7A6E68"
                      value={firstName}
                      onChangeText={setFirstName}
                      onBlur={leaveRegisterField("first")}
                      autoCapitalize="words"
                      returnKeyType="next"
                      onSubmitEditing={() => lastRef.current?.focus()}
                    />
                    <TextInput
                      ref={lastRef}
                      style={[
                        styles.drawerFieldInput,
                        { flex: 1 },
                        Boolean(registerShown("last")) && styles.drawerBoxError,
                      ]}
                      placeholder="Last Name *"
                      placeholderTextColor="#7A6E68"
                      value={lastName}
                      onChangeText={setLastName}
                      onBlur={leaveRegisterField("last")}
                      autoCapitalize="words"
                      returnKeyType="next"
                      onSubmitEditing={() => emailRef.current?.focus()}
                    />
                  </View>

                  <TextInput
                    ref={emailRef}
                    style={[
                      styles.drawerFieldInput,
                      { marginTop: 10 },
                      Boolean(registerShown("email")) && styles.drawerBoxError,
                    ]}
                    placeholder="Enter Your Mail Id *"
                    placeholderTextColor="#7A6E68"
                    value={email}
                    onChangeText={(t) => setEmail(cleanEmailInput(t))}
                    onBlur={leaveRegisterField("email")}
                    maxLength={EMAIL_MAX_LENGTH}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="emailAddress"
                    returnKeyType="done"
                    onSubmitEditing={handleRegister}
                  />
                  {Boolean(registerShown("email")) && (
                    <Text style={styles.drawerErrorText}>{registerShown("email")}</Text>
                  )}

                  <TouchableOpacity
                    style={[styles.drawerPrimaryBtn, { marginTop: 16 }, loading && { opacity: 0.7 }]}
                    onPress={handleRegister}
                    disabled={loading}
                    activeOpacity={0.85}
                  >
                    {loading ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Text style={styles.drawerPrimaryBtnText}>VERIFY</Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
      </SlideUpModal>
    );
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View style={styles.modalRoot}>
        {visible && <StatusBar style="light" />}
        {visible && <AuthVideoBackground />}

        <AuthScreen
          onClose={handleClose}
          focusedFieldY={step === "otp" && otpFocused ? boxesY : null}
        >
          {/* STEP: PHONE */}
          {step === "phone" && (
            <>
              <Text style={authStyles.title}>Log in or Sign Up</Text>
              <Text style={authStyles.subtitle} maxFontSizeMultiplier={1.3}>
                We&apos;ll send a 4-digit OTP to this number.
              </Text>

              {/* Phone field */}
              <Text style={authStyles.fieldLabel}>Mobile number</Text>
              <Pressable
                onPress={() => phoneInputRef.current?.focus()}
                style={[
                  authStyles.field,
                  isPhoneFocused && authStyles.fieldFocused,
                  showPhoneError && authStyles.fieldError,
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
                  ref={phoneInputRef}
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
                    setPhoneSubmitted(false);
                  }}
                  editable={!loading}
                  onFocus={() => setIsPhoneFocused(true)}
                  onBlur={() => {
                    setIsPhoneFocused(false);
                    setPhoneBlurred(true);
                  }}
                  onSubmitEditing={handleSendOtp}
                  returnKeyType="done"
                  selectionColor={C.brand}
                  cursorColor={C.brand}
                  accessibilityLabel="Mobile number"
                  textAlignVertical="center"
                />

                {isMobileComplete ? (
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

              {showPhoneError && (
                <Text style={authStyles.errorText}>{mobileError}</Text>
              )}

              <AuthPrimaryButton label="Request OTP" onPress={handleSendOtp} loading={loading} />
            </>
          )}

          {/* STEP: OTP */}
          {step === "otp" && (
            <>
              <Text style={authStyles.title}>Enter OTP</Text>
              <Text style={authStyles.subtitle} maxFontSizeMultiplier={1.3}>
                Sent to +91 {formatMobile(String(mobile))}
                {"  ·  "}
                <Text
                  style={authStyles.link}
                  onPress={() => {
                    setStep("phone");
                    setOtp(EMPTY_OTP);
                    setOtpError("");
                  }}
                >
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
                          Boolean(otpError) && authStyles.fieldError,
                        ]}
                      >
                        <Text
                          style={[
                            styles.otpDigit,
                            !digit && styles.otpPlaceholder,
                          ]}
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

              {Boolean(otpError) && <Text style={authStyles.errorText}>{otpError}</Text>}

              <Text style={styles.resendText} maxFontSizeMultiplier={1.3}>
                Didn&apos;t get it?{" "}
                {timer > 0 ? (
                  <Text>
                    Resend in <Text style={styles.timerText}>{Math.floor(timer / 60)}:{String(timer % 60).padStart(2, "0")}</Text>
                  </Text>
                ) : (
                  <Text style={authStyles.link} onPress={handleResendOtp}>
                    Resend OTP
                  </Text>
                )}
              </Text>

              <AuthPrimaryButton label="Verify OTP" onPress={handleVerify} loading={loading} />
            </>
          )}

          {/* STEP: REGISTER */}
          {step === "register" && (
            <>
              <Text style={authStyles.title}>Almost there</Text>
              <Text style={authStyles.subtitle} maxFontSizeMultiplier={1.3}>
                Tell us your name to finish setting up your account.
              </Text>

              <View style={styles.nameRow}>
                <AuthField
                  label="First name"
                  error={registerShown("first")}
                  focused={registerFocused === "first"}
                  inputRef={firstRef}
                  style={{ flex: 1 }}
                  placeholder="First name"
                  value={firstName}
                  onChangeText={setFirstName}
                  onFocus={() => setRegisterFocused("first")}
                  onBlur={leaveRegisterField("first")}
                  autoCapitalize="words"
                  returnKeyType="next"
                  onSubmitEditing={() => lastRef.current?.focus()}
                />
                <AuthField
                  label="Last name"
                  error={registerShown("last")}
                  focused={registerFocused === "last"}
                  inputRef={lastRef}
                  style={{ flex: 1 }}
                  placeholder="Last name"
                  value={lastName}
                  onChangeText={setLastName}
                  onFocus={() => setRegisterFocused("last")}
                  onBlur={leaveRegisterField("last")}
                  autoCapitalize="words"
                  returnKeyType="next"
                  onSubmitEditing={() => emailRef.current?.focus()}
                />
              </View>

              <AuthField
                label="Email address"
                error={registerShown("email")}
                focused={registerFocused === "email"}
                inputRef={emailRef}
                style={{ marginTop: 14 }}
                placeholder="you@example.com"
                value={email}
                onChangeText={(t) => setEmail(cleanEmailInput(t))}
                maxLength={EMAIL_MAX_LENGTH}
                onFocus={() => setRegisterFocused("email")}
                onBlur={leaveRegisterField("email")}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={handleRegister}
              />

              <AuthPrimaryButton label="Complete Sign Up" onPress={handleRegister} loading={loading} />
            </>
          )}
        </AuthScreen>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    backgroundColor: "#1C1412",
  },
  prefix: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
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
  nameRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 10,
  },
  /* Website Checkout Bottom Drawer Styles */
  drawerSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 0,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === "ios" ? 32 : 24,
    minHeight: 0,
  },
  drawerHandle: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#EFE8E4",
    marginBottom: 10,
  },
  drawerCloseBtn: {
    position: "absolute",
    top: 16,
    right: 16,
    zIndex: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F5F1EF",
    alignItems: "center",
    justifyContent: "center",
  },
  drawerBody: {
    paddingTop: 4,
  },
  drawerTitle: {
    fontFamily: "Figtree",
    fontSize: 19,
    fontWeight: "600",
    color: "#270F05",
    marginBottom: 4,
    paddingRight: 48,
  },
  drawerSubtitle: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "400",
    color: "#6E5E59",
    marginBottom: 16,
  },
  drawerBoxFocused: {
    backgroundColor: "#FAFAFA",
    borderColor: "#594340",
  },
  drawerBoxError: {
    backgroundColor: "#F9E3E2",
  },
  drawerErrorText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "500",
    color: "#EF4444",
    marginTop: 6,
  },
  drawerTerms: {
    fontFamily: "Figtree",
    fontSize: 11,
    lineHeight: 17,
    color: "#3A312F",
    marginTop: 12,
    marginBottom: 16,
  },
  drawerTermsLink: {
    fontFamily: "Figtree",
    fontWeight: "600",
    color: "#270F05",
    textDecorationLine: "underline",
  },
  drawerPrimaryBtn: {
    width: "100%",
    height: 48,
    borderRadius: 14,
    backgroundColor: "#594340",
    alignItems: "center",
    justifyContent: "center",
  },
  drawerPrimaryBtnText: {
    fontFamily: "Figtree",
    fontSize: 14,
    fontWeight: "600",
    color: "#FFFFFF",
    letterSpacing: 0.6,
  },
  drawerOtpHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  drawerOtpPhone: {
    fontFamily: "Figtree",
    fontSize: 18,
    fontWeight: "700",
    color: "#270F05",
  },
  drawerOtpWrap: {
    position: "relative",
    marginBottom: 14,
  },
  drawerOtpRow: {
    flexDirection: "row",
    gap: 12,
  },
  drawerOtpBox: {
    flex: 1,
    height: 54,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "transparent",
    backgroundColor: "#FAFAFA",
    justifyContent: "center",
    alignItems: "center",
  },
  drawerOtpDigit: {
    textAlign: "center",
    fontFamily: "Figtree",
    fontSize: 20,
    lineHeight: 24,
    fontWeight: "600",
    color: "#270F05",
    includeFontPadding: false,
  },
  drawerResendText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "500",
    color: "#6E5E59",
    textAlign: "center",
    marginBottom: 16,
  },
  drawerResendBold: {
    fontWeight: "700",
    color: "#270F05",
  },
  drawerResendLink: {
    fontWeight: "700",
    color: "#270F05",
    textDecorationLine: "underline",
  },
  drawerVerifiedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  drawerVerifiedTitle: {
    fontFamily: "Figtree",
    fontSize: 16,
    fontWeight: "600",
    color: "#270F05",
  },
  drawerNameRow: {
    flexDirection: "row",
    gap: 10,
  },
  drawerFieldInput: {
    height: 48,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontFamily: "Figtree",
    fontSize: 14,
    fontWeight: "500",
    color: "#270F05",
    backgroundColor: C.fieldBg,
    ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
  },
});

export default LoginBottomSheet;
LoginBottomSheet.displayName = "LoginBottomSheet";
