import React, { forwardRef, useImperativeHandle, useState, useRef, useMemo } from "react";
import { Platform, View, Text, TouchableOpacity, StyleSheet, Alert } from "react-native";
import { BottomSheetModal, BottomSheetBackdrop, BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import { createCustomerAddressApi, updateCustomerAddressApi } from "@/lib/api";
import { trackAddressAdded } from "@/lib/analytics";
import AddressFormFields, {
  EMPTY_ADDRESS_FORM,
  ERROR_RED,
  buildInitialAddressForm,
  getAddressFieldErrors,
} from "@/components/AddressFormFields";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_BACKGROUND_STYLE,
  DRAWER_HEADER_STYLE,
  DRAWER_TITLE_STYLE,
  DRAWER_CLOSE_STYLE,
} from "@/constants/drawerStyles";
import { CART_TYPE } from "@/constants/cartType";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";

const AddressFormSheet = forwardRef(({ token, reload, optimisticUpdate }, ref) => {
  const sheetRef = useRef(null);
  const insets = useSafeAreaInsets();
  const snapPoints = useMemo(() => ["92%"], []);
  const keyboardHeight = useKeyboardHeight();
  // Logged-in account: pre-fills name, phone and email (same as the website form).
  const user = useSelector((s) => s.auth?.user);

  const [editing, setEditing] = useState(null);
  const [isDefault, setIsDefault] = useState(false);
  const [form, setForm] = useState(EMPTY_ADDRESS_FORM);
  // PIN lookup status: idle | loading | found | notfound
  const [pinStatus, setPinStatus] = useState("idle");
  // Errors show once a field has been left (blur) or after Save is tapped.
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const errors = getAddressFieldErrors(form);
  const hasErrors = Object.values(errors).some(Boolean);

  const renderBackdrop = (props) => (
    <BottomSheetBackdrop
      {...props}
      appearsOnIndex={0}
      disappearsOnIndex={-1}
      pressBehavior="close"
      style={[props.style, DRAWER_BACKDROP_STYLE]}
    />
  );

  useImperativeHandle(ref, () => ({
    present(address) {
      setPinStatus("idle");
      setTouched({});
      setSubmitted(false);
      setEditing(address || null);
      setIsDefault(Boolean(address?.isDefault));
      setForm(buildInitialAddressForm(address, user));
      sheetRef.current?.present();
    },
    dismiss() {
      sheetRef.current?.dismiss();
    },
  }));

  const handleSave = async () => {
    setSubmitted(true);
    if (hasErrors) return; // inline errors + footer hint explain what to fix

    const payload = {
      firstName: form.firstName,
      lastName: form.lastName,
      address1: form.address1,
      address2: form.apartment,
      city: form.city,
      province: form.state,
      country: form.country,
      zip: form.zip,
      phone: `+91${form.phone}`,
      email: form.email.trim() || undefined,
      company: form.company,
      gstin: form.gstin.trim() || undefined,
    };

    const tempPayload = { ...payload, isDefault, id: editing ? editing.id : `temp-${Date.now()}` };
    if (optimisticUpdate) optimisticUpdate(tempPayload, editing?.id);

    sheetRef.current?.dismiss();

    try {
      if (editing) {
        const updatedAddress = await updateCustomerAddressApi(token, editing.id, payload, isDefault);
        reload(updatedAddress, false);
      } else {
        const newAddress = await createCustomerAddressApi(token, payload, isDefault);
        trackAddressAdded({
          city: payload.city,
          state: payload.province,
          country: payload.country || "India",
          pincode: payload.zip,
        });
        reload(newAddress, false);
      }
    } catch (_err) {
      Alert.alert("Error", "Failed to save address");
      reload(null, false);
    }
  };

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      handleComponent={null}
      backdropComponent={renderBackdrop}
      containerStyle={DRAWER_CONTAINER_STYLE}
      backgroundStyle={styles.sheetBackground}
      keyboardBehavior={Platform.OS === "web" ? "none" : "interactive"}
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
    >
      <View style={styles.wrapper}>
        <View style={styles.header}>
          <Text style={styles.title}>{editing ? "Edit address" : "Add new address"}</Text>
          <TouchableOpacity
            style={styles.closeBtn}
            hitSlop={8}
            accessibilityLabel="Close Drawer"
            onPress={() => sheetRef.current?.dismiss()}
          >
            <Ionicons name="close" size={20} color="#270F05" />
          </TouchableOpacity>
        </View>

        <AddressFormFields
          ScrollComponent={BottomSheetScrollView}
          contentContainerStyle={
            Platform.OS === "android" && keyboardHeight > 0
              ? { paddingBottom: 24 + keyboardHeight }
              : undefined
          }
          form={form}
          setForm={setForm}
          errors={errors}
          touched={touched}
          setTouched={setTouched}
          submitted={submitted}
          pinStatus={pinStatus}
          setPinStatus={setPinStatus}
          isDefault={isDefault}
          setIsDefault={setIsDefault}
        />

        {/* Fixed save button (cart main-button style) */}
        <View style={[styles.footer, { paddingBottom: Math.max(16, insets.bottom + 10) }]}>
          {submitted && hasErrors && (
            <View style={styles.footerError}>
              <Ionicons name="alert-circle" size={14} color={ERROR_RED} />
              <Text style={styles.footerErrorText}>Please fix the highlighted fields</Text>
            </View>
          )}
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn} activeOpacity={0.85} accessibilityRole="button">
            <Text style={styles.saveText}>{editing ? "Update address" : "Save address"}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </BottomSheetModal>
  );
});

AddressFormSheet.displayName = "AddressFormSheet";

export default AddressFormSheet;

const styles = StyleSheet.create({
  sheetBackground: { ...DRAWER_BACKGROUND_STYLE, backgroundColor: "#F8F8F8" },
  wrapper: {
    flex: 1,
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
  },
  header: { ...DRAWER_HEADER_STYLE, backgroundColor: "#FFFFFF", marginBottom: 12 },
  title: DRAWER_TITLE_STYLE,
  closeBtn: DRAWER_CLOSE_STYLE,
  footerError: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginBottom: 10,
  },
  footerErrorText: {
    ...CART_TYPE.caption,
    fontWeight: "600",
    color: ERROR_RED,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#EEEEEE",
  },
  saveBtn: {
    backgroundColor: "#594340",
    minHeight: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  saveText: {
    ...CART_TYPE.buttonCaps,
    letterSpacing: 0.6,
  },
});
