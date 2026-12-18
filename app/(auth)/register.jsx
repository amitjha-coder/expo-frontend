import React, { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet, Keyboard, BackHandler } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useDispatch, useSelector } from "react-redux";
import Toast from "react-native-toast-message";

import { getEmailError, cleanEmailInput, EMAIL_MAX_LENGTH } from "@/utils/validation";
import { registerCustomer } from "@/lib/api";
import { loginSuccess } from "@/store/slices/authSlice";
import { pushPageView, logSignUp, setAnalyticsUserId } from "@/lib/analytics";
import {
  AuthScreen,
  AuthPrimaryButton,
  AUTH_COLORS as C,
  authStyles,
  getAuthSource,
} from "@/components/auth/AuthUI";

// One labelled, borderless field with an inline error underneath
function Field({ label, error, focused, inputRef, onLayout, style, ...inputProps }) {
  return (
    <View style={style} onLayout={onLayout}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={() => inputRef.current?.focus()}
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

export default function RegisterScreen() {
  const dispatch = useDispatch();
  const { returnUrl, mobile: paramMobile } = useLocalSearchParams();

  const { isLoggedIn, mobile: authMobile } = useSelector((s) => s.auth);
  const mobile = paramMobile || authMobile || "";

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [focused, setFocused] = useState(null); // "first" | "last" | "email" | null
  // Fields the user has left; their errors show without waiting for submit.
  const [touched, setTouched] = useState({});
  const leave = (key) => () => {
    setFocused((f) => (f === key ? null : f));
    setTouched((t) => (t[key] ? t : { ...t, [key]: true }));
  };
  const [rowY, setRowY] = useState({ names: 0, email: 0 });

  const firstRef = useRef(null);
  const lastRef = useRef(null);
  const emailRef = useRef(null);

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

  // 📊 Analytics: Page View
  useEffect(() => {
    pushPageView({
      page_name: "Register",
      location_id: "register_page",
      source: getAuthSource(),
    });
  }, []);

  // 🔒 Disable hardware back on registration
  useEffect(() => {
    const backAction = () => true;
    const sub = BackHandler.addEventListener("hardwareBackPress", backAction);
    return () => sub.remove();
  }, []);

  const errors = {
    first: firstName.trim() ? "" : "First name is required",
    last: lastName.trim() ? "" : "Last name is required",
    email: getEmailError(email, { required: true }),
  };
  const shown = (key) => (submitted || (touched[key] && focused !== key) ? errors[key] : "");

  const handleRegister = async () => {
    Keyboard.dismiss();
    setSubmitted(true);
    if (errors.first || errors.last || errors.email) return;

    try {
      setLoading(true);
      const res = await registerCustomer({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        mobile,
      });

      if (res.status === "REGISTER_SUCCESS") {
        const source = getAuthSource();
        const customerId = res.customer?.id
          ? String(res.customer.id).replace("gid://shopify/Customer/", "")
          : undefined;

        if (customerId) setAnalyticsUserId(customerId);
        logSignUp({
          method: "phone_otp",
          user_id: customerId,
          user: res.customer || res.user,
          mobile,
          source,
        });

        dispatch(loginSuccess(res));
        Toast.show({
          type: "success",
          text1: "Registration Successful",
          text2: "Welcome to Lucira Jewelry!",
        });

        if (returnUrl) {
          router.replace(returnUrl);
        } else {
          router.replace("/(tabs)");
        }
      } else {
        Toast.show({
          type: "error",
          text1: "Registration Failed",
          text2: res.error || "Could not create account",
        });
      }
    } catch (err) {
      Toast.show({
        type: "error",
        text1: "Error",
        text2: err.message || "Could not register",
      });
    } finally {
      setLoading(false);
    }
  };

  const focusedY =
    focused === "first" || focused === "last" ? rowY.names : focused === "email" ? rowY.email : null;

  return (
    <AuthScreen focusedFieldY={focusedY}>
      <Text style={authStyles.title}>Begin Your Lucira Journey</Text>
      <Text style={authStyles.subtitle} maxFontSizeMultiplier={1.3}>
        Discover Timeless Jewelry
      </Text>

      <View
        style={styles.nameRow}
        onLayout={(e) => {
          const y = e.nativeEvent.layout.y;
          setRowY((prev) => ({ ...prev, names: y }));
        }}
      >
        <Field
          style={styles.nameColumn}
          label="First Name*"
          inputRef={firstRef}
          error={shown("first")}
          focused={focused === "first"}
          placeholder="Enter First Name"
          value={firstName}
          onChangeText={setFirstName}
          onFocus={() => setFocused("first")}
          onBlur={leave("first")}
          autoCapitalize="words"
          autoComplete="given-name"
          textContentType="givenName"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => lastRef.current?.focus()}
          editable={!loading}
          accessibilityLabel="First name"
        />
        <Field
          style={styles.nameColumn}
          label="Last Name*"
          inputRef={lastRef}
          error={shown("last")}
          focused={focused === "last"}
          placeholder="Enter Last Name"
          value={lastName}
          onChangeText={setLastName}
          onFocus={() => setFocused("last")}
          onBlur={leave("last")}
          autoCapitalize="words"
          autoComplete="family-name"
          textContentType="familyName"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => emailRef.current?.focus()}
          editable={!loading}
          accessibilityLabel="Last name"
        />
      </View>

      <Field
        style={styles.emailBlock}
        onLayout={(e) => {
          const y = e.nativeEvent.layout.y;
          setRowY((prev) => ({ ...prev, email: y }));
        }}
        label="Email Address*"
        inputRef={emailRef}
        error={shown("email")}
        focused={focused === "email"}
        placeholder="Enter Email Address"
        value={email}
        onChangeText={(t) => setEmail(cleanEmailInput(t))}
        maxLength={EMAIL_MAX_LENGTH}
        onFocus={() => setFocused("email")}
        onBlur={leave("email")}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="done"
        onSubmitEditing={handleRegister}
        editable={!loading}
        accessibilityLabel="Email address"
      />

      <AuthPrimaryButton label="Create Account" onPress={handleRegister} loading={loading} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  nameRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginTop: 4,
  },
  nameColumn: {
    flex: 1,
  },
  emailBlock: {
    marginTop: 0,
  },
  // Same as authStyles.fieldLabel, minus the large top margin (rows space themselves)
  label: {
    marginTop: 16,
    marginBottom: 6,
    fontSize: 12,
    color: C.ink,
    fontFamily: "Figtree",
    fontWeight: "600",
  },
});
