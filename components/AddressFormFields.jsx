import React, { useRef, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet, Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { IndiaPhonePrefix } from "@/components/auth/AuthUI";
import { lookupPincodeLocation } from "@/lib/api";
import { toTenDigitMobile, cleanPhoneInput } from "@/lib/formatAddress";
import { getMobileError, getEmailError, cleanEmailInput, EMAIL_MAX_LENGTH } from "@/utils/validation";

export const ERROR_RED = "#C2453F";

export const EMPTY_ADDRESS_FORM = {
  country: "India",
  firstName: "",
  lastName: "",
  company: "",
  gstin: "",
  address1: "",
  apartment: "",
  city: "",
  state: "",
  zip: "",
  phone: "",
  email: "",
};

/** Build initial form state from an existing saved address (or account profile on Add). */
export function buildInitialAddressForm(address = null, user = null) {
  if (address) {
    return {
      country: address.country || "India",
      firstName: address.firstName || "",
      lastName: address.lastName || "",
      company: address.company || "",
      gstin: address.gstin || "",
      address1: address.address1 || "",
      apartment: address.address2 || address.apartment || "",
      city: address.city || "",
      state: address.province || address.state || "",
      zip: address.zip || "",
      phone: toTenDigitMobile(address.phone) || toTenDigitMobile(user?.phone || user?.mobile),
      email: address.email || user?.email || "",
    };
  }
  return {
    ...EMPTY_ADDRESS_FORM,
    firstName: user?.firstName || user?.first_name || "",
    lastName: user?.lastName || user?.last_name || "",
    phone: toTenDigitMobile(user?.phone || user?.mobile),
    email: user?.email || "",
  };
}

/** Per-field validation messages matching the checkout address sheet. */
export function getAddressFieldErrors(form = {}) {
  const zip = String(form.zip || "");
  return {
    firstName: String(form.firstName || "").trim() ? "" : "First name is required",
    lastName: String(form.lastName || "").trim() ? "" : "Last name is required",
    phone: getMobileError(form.phone),
    email: getEmailError(form.email),
    address1: String(form.address1 || "").trim() ? "" : "Address is required",
    zip: !zip ? "PIN code is required" : /^[1-9][0-9]{5}$/.test(zip) ? "" : "Enter a valid 6-digit PIN code",
    city: String(form.city || "").trim() ? "" : "City is required",
    state: String(form.state || "").trim() ? "" : "State is required",
  };
}

export const AddressField = ({ label, optional, style, editable = true, error, prefix, ...inputProps }) => {
  const [focused, setFocused] = useState(false);
  const hasError = Boolean(error);
  const boxStyle = [
    styles.input,
    inputProps.multiline && styles.inputMultiline,
    focused && styles.inputFocused,
    hasError && styles.inputError,
    !editable && styles.inputReadOnly,
  ];
  const input = (
    <TextInput
      {...inputProps}
      editable={editable}
      placeholderTextColor="#A39793"
      textAlignVertical={inputProps.multiline ? "top" : "center"}
      onFocus={(e) => {
        setFocused(true);
        inputProps.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        inputProps.onBlur?.(e);
      }}
      accessibilityLabel={inputProps.accessibilityLabel || label}
      accessibilityHint={hasError ? error : undefined}
      style={prefix ? styles.inputBare : boxStyle}
    />
  );

  return (
    <View style={[styles.field, style]}>
      <Text style={styles.fieldLabel}>
        {label}
        {optional ? <Text style={styles.fieldOptional}> (optional)</Text> : null}
      </Text>
      {prefix ? (
        <View style={[boxStyle, styles.inputRow]}>
          {prefix === "+91" ? (
            <IndiaPhonePrefix textStyle={styles.inputPrefix} />
          ) : (
            <Text style={styles.inputPrefix}>{prefix}</Text>
          )}
          <View style={styles.inputPrefixDivider} />
          {input}
        </View>
      ) : (
        input
      )}
      {hasError && (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={13} color={ERROR_RED} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
    </View>
  );
};

/**
 * Shared form body for adding or editing a delivery address (used by both
 * Checkout AddressFormSheet and Account Saved Addresses).
 */
export default function AddressFormFields({
  ScrollComponent = ScrollView,
  form,
  setForm,
  errors,
  touched,
  setTouched,
  submitted,
  pinStatus,
  setPinStatus,
  isDefault,
  setIsDefault,
  showDefaultToggle = true,
  contentContainerStyle,
}) {
  const latestPinRef = useRef("");
  const shown = (key) => (submitted || touched[key] ? errors[key] : "");
  const markTouched = (key) => () => setTouched((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  const updateField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  // Typing a full 6-digit PIN auto-fills City and State; the user can still edit both afterwards.
  const handlePinChange = async (text) => {
    const pin = String(text || "").replace(/\D/g, "").slice(0, 6);
    updateField("zip", pin);
    latestPinRef.current = pin;
    if (pin.length < 6) {
      setPinStatus("idle");
      return;
    }
    setPinStatus("loading");
    const place = await lookupPincodeLocation(pin);
    if (latestPinRef.current !== pin) return;
    if (place && (place.city || place.state)) {
      setForm((prev) => ({
        ...prev,
        city: place.city || prev.city,
        state: place.state || prev.state,
      }));
      setPinStatus("found");
    } else {
      setPinStatus("notfound");
    }
  };

  return (
    <ScrollComponent
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, contentContainerStyle]}
    >
      {/* Contact */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Contact details</Text>
        <View style={styles.row}>
          <AddressField
            label="First name"
            style={styles.flex1}
            value={form.firstName}
            error={shown("firstName")}
            onBlur={markTouched("firstName")}
            onChangeText={(t) => updateField("firstName", t)}
            autoCapitalize="words"
            textContentType="givenName"
          />
          <AddressField
            label="Last name"
            style={styles.flex1}
            value={form.lastName}
            error={shown("lastName")}
            onBlur={markTouched("lastName")}
            onChangeText={(t) => updateField("lastName", t)}
            autoCapitalize="words"
            textContentType="familyName"
          />
        </View>
        <AddressField
          label="Phone"
          prefix="+91"
          placeholder="10-digit mobile number"
          keyboardType="number-pad"
          maxLength={10}
          value={form.phone}
          error={shown("phone")}
          onBlur={markTouched("phone")}
          onChangeText={(t) => updateField("phone", cleanPhoneInput(t))}
          textContentType="telephoneNumber"
          autoComplete="tel"
        />
        <AddressField
          label="Email"
          optional
          placeholder="For order updates"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={EMAIL_MAX_LENGTH}
          value={form.email}
          error={shown("email")}
          onBlur={markTouched("email")}
          onChangeText={(t) => updateField("email", cleanEmailInput(t))}
          textContentType="emailAddress"
          autoComplete="email"
        />
      </View>

      {/* Address */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Address</Text>
        <AddressField
          label="Address"
          placeholder="House no., building, street, area"
          multiline
          numberOfLines={3}
          maxLength={255}
          value={form.address1}
          error={shown("address1")}
          onBlur={markTouched("address1")}
          onChangeText={(t) => updateField("address1", t.replace(/\n+/g, " "))}
          textContentType="streetAddressLine1"
        />
        <AddressField
          label="Apartment, suite, etc."
          optional
          value={form.apartment}
          onChangeText={(t) => updateField("apartment", t)}
          textContentType="streetAddressLine2"
        />
        <View>
          <View style={styles.row}>
            <AddressField
              label="PIN code"
              style={styles.flex1}
              keyboardType="number-pad"
              maxLength={6}
              value={form.zip}
              error={shown("zip")}
              onBlur={markTouched("zip")}
              onChangeText={handlePinChange}
              textContentType="postalCode"
            />
            <AddressField label="Country" style={styles.flex1} value={form.country} editable={false} />
          </View>
          {pinStatus !== "idle" && !shown("zip") && (
            <View style={styles.pinHint}>
              {pinStatus === "loading" ? (
                <ActivityIndicator size="small" color={CART_INK.tertiary} />
              ) : (
                <Ionicons
                  name={pinStatus === "found" ? "checkmark-circle" : "information-circle-outline"}
                  size={14}
                  color={pinStatus === "found" ? CART_INK.success : CART_INK.tertiary}
                />
              )}
              <Text style={[styles.pinHintText, pinStatus === "found" && { color: CART_INK.success }]}>
                {pinStatus === "loading"
                  ? "Finding city and state…"
                  : pinStatus === "found"
                    ? "City and state filled from PIN code"
                    : "Couldn't find this PIN. Please enter city and state."}
              </Text>
            </View>
          )}
        </View>
        <View style={styles.row}>
          <AddressField
            label="City"
            style={styles.flex1}
            value={form.city}
            error={shown("city")}
            onBlur={markTouched("city")}
            onChangeText={(t) => updateField("city", t)}
            textContentType="addressCity"
          />
          <AddressField
            label="State"
            style={styles.flex1}
            value={form.state}
            error={shown("state")}
            onBlur={markTouched("state")}
            onChangeText={(t) => updateField("state", t)}
            textContentType="addressState"
          />
        </View>
      </View>

      {/* Business */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Business purchase</Text>
        <View style={styles.row}>
          <AddressField
            label="Company"
            optional
            style={styles.flex1}
            value={form.company}
            onChangeText={(t) => updateField("company", t)}
          />
          <AddressField
            label="GSTIN"
            optional
            style={styles.flex1}
            autoCapitalize="characters"
            value={form.gstin}
            onChangeText={(t) => updateField("gstin", t)}
          />
        </View>
      </View>

      {/* Default */}
      {showDefaultToggle && (
        <TouchableOpacity
          style={styles.checkboxRow}
          activeOpacity={0.8}
          onPress={() => setIsDefault(!isDefault)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: isDefault }}
        >
          <View style={[styles.checkbox, isDefault && styles.checkboxActive]}>
            {isDefault && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
          </View>
          <Text style={styles.checkboxLabel}>Use this as my default shipping address</Text>
        </TouchableOpacity>
      )}
    </ScrollComponent>
  );
}

const styles = StyleSheet.create({
  pinHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
  },
  pinHintText: {
    ...CART_TYPE.caption,
    color: CART_INK.tertiary,
    flexShrink: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 12,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#EFEAE7",
    padding: 14,
    gap: 12,
  },
  cardTitle: {
    ...CART_TYPE.heading,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  flex1: {
    flex: 1,
  },
  field: {
    gap: 6,
  },
  fieldLabel: {
    ...CART_TYPE.meta,
    fontWeight: "500",
  },
  fieldOptional: {
    fontWeight: "400",
    color: CART_INK.tertiary,
  },
  input: {
    fontFamily: "Figtree",
    fontSize: Platform.OS === "ios" ? 16 : 14,
    fontWeight: "500",
    color: CART_INK.primary,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === "ios" ? 13 : 10,
    borderWidth: 1,
    borderColor: "transparent",
    borderRadius: 12,
    backgroundColor: "#FAFAFA",
  },
  inputFocused: {
    borderColor: "#594340",
    borderWidth: 1,
    backgroundColor: "#FAFAFA",
  },
  inputMultiline: {
    minHeight: 76,
    paddingTop: Platform.OS === "ios" ? 13 : 10,
  },
  inputError: {
    borderColor: ERROR_RED,
    borderWidth: 1,
    backgroundColor: "#FFF5F5",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 0,
  },
  inputPrefix: {
    ...CART_TYPE.value,
    fontSize: Platform.OS === "ios" ? 16 : 14,
    color: CART_INK.primary,
  },
  inputPrefixDivider: {
    width: 1,
    height: 20,
    backgroundColor: "#E5DDD9",
    marginHorizontal: 10,
  },
  inputBare: {
    flex: 1,
    alignSelf: "stretch",
    fontFamily: "Figtree",
    fontSize: Platform.OS === "ios" ? 16 : 14,
    fontWeight: "500",
    color: CART_INK.primary,
    paddingVertical: 0,
    ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  errorText: {
    ...CART_TYPE.caption,
    color: ERROR_RED,
    flexShrink: 1,
  },
  inputReadOnly: {
    backgroundColor: "#F3F1EF",
    color: CART_INK.secondary,
  },
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 1.5,
    borderColor: "#C4B8B4",
    borderRadius: 6,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  checkboxActive: {
    backgroundColor: "#594340",
    borderColor: "#594340",
  },
  checkboxLabel: {
    ...CART_TYPE.value,
    flex: 1,
  },
});
