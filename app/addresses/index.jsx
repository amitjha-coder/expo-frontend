import React, { useState, useEffect } from "react";
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, ActivityIndicator, Alert, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import AppHeader from "@/components/AppHeader";
import Shimmer from "@/components/Shimmer";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { THEME, THEME_UI } from "@/constants/appTheme";
import { useSelector } from "react-redux";
import { StatusBar } from "expo-status-bar";
import { useFocusStatusBar } from "@/hooks/useFocusStatusBar";
import Toast from "react-native-toast-message";
import { 
  fetchCustomerAddresses, 
  createCustomerAddressApi, 
  updateCustomerAddressApi, 
  deleteCustomerAddressApi, 
  setDefaultCustomerAddressApi,
} from "@/lib/api";
import { useRouter } from "expo-router";
import { pushPageView, pushPromoClick, trackAddressAdded } from "@/lib/analytics";
import { IndiaFlag } from "@/components/auth/AuthUI";
import { formatPhone } from "@/lib/formatAddress";
import AddressFormFields, {
  EMPTY_ADDRESS_FORM,
  ERROR_RED,
  buildInitialAddressForm,
  getAddressFieldErrors,
} from "@/components/AddressFormFields";

export default function AddressesPage() {
  const { accessToken, user } = useSelector((state) => state.auth);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(Boolean(accessToken));
  const [saving, setSaving] = useState(false);

  const [isFormVisible, setIsFormVisible] = useState(false);
  const statusBarStyle = isFormVisible ? "dark" : "light";
  useFocusStatusBar(statusBarStyle);
  const [editingId, setEditingId] = useState(null);
  const [isDefault, setIsDefault] = useState(false);
  const [pinStatus, setPinStatus] = useState("idle");
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState(EMPTY_ADDRESS_FORM);
  const errors = getAddressFieldErrors(formData);
  const hasErrors = Object.values(errors).some(Boolean);

  const loadAddresses = async () => {
    if (!accessToken) return;
    try {
      setLoading(true);
      const data = await fetchCustomerAddresses(accessToken);
      if (data?.addresses) {
        setAddresses(data.addresses);
      } else {
        setAddresses([]);
      }
    } catch (error) {
      console.error(error);
      Toast.show({ type: "error", text1: "Error", text2: "Failed to load addresses" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    if (accessToken) {
      fetchCustomerAddresses(accessToken)
        .then((data) => {
          if (active) setAddresses(data?.addresses || []);
        })
        .catch((error) => {
          console.error(error);
          if (active) Toast.show({ type: "error", text1: "Error", text2: "Failed to load addresses" });
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }
    pushPageView({
      page_name: "Saved Addresses",
      location_id: "addresses_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    return () => {
      active = false;
    };
  }, [accessToken]);

  const handleOpenForm = (address = null) => {
    setPinStatus("idle");
    setTouched({});
    setSubmitted(false);
    pushPromoClick({
      creative_name: address ? "edit address button" : "add new address button",
      promo_id: address ? `edit_address_${address.id}` : "add_new_address",
      promo_name: address ? "Edit Address CTA" : "Add New Address CTA",
      location_id: "addresses_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    setEditingId(address ? address.id : null);
    setIsDefault(Boolean(address?.isDefault));
    setFormData(buildInitialAddressForm(address, user));
    setIsFormVisible(true);
  };

  const handleSave = async () => {
    setSubmitted(true);
    if (hasErrors) return;

    const isEditing = Boolean(editingId);
    const payload = {
      firstName: formData.firstName,
      lastName: formData.lastName,
      address1: formData.address1,
      address2: formData.apartment,
      city: formData.city,
      province: formData.state,
      country: formData.country,
      zip: formData.zip,
      phone: `+91${formData.phone}`,
      email: formData.email.trim() || undefined,
      company: formData.company,
      gstin: formData.gstin.trim() || undefined,
    };

    try {
      setSaving(true);
      if (isEditing) {
        await updateCustomerAddressApi(accessToken, editingId, payload, isDefault);
        Toast.show({ type: "success", text1: "Updated", text2: "Address updated successfully" });
      } else {
        await createCustomerAddressApi(accessToken, payload, isDefault);
        trackAddressAdded({
          city: payload.city,
          state: payload.province,
          country: payload.country || "India",
          pincode: payload.zip,
        });
        Toast.show({ type: "success", text1: "Created", text2: "Address saved successfully" });
      }
      setIsFormVisible(false);
      await loadAddresses();
    } catch (err) {
      console.error(err);
      Toast.show({ type: "error", text1: "Error", text2: err.message || "Failed to save address" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id) => {
    Alert.alert("Delete Address", "Are you sure you want to remove this address?", [
      { text: "Cancel", style: "cancel" },
      { 
        text: "Delete", 
        style: "destructive", 
        onPress: async () => {
          try {
            setLoading(true);
            await deleteCustomerAddressApi(accessToken, id);
            Toast.show({ type: "success", text1: "Deleted", text2: "Address removed" });
            loadAddresses();
          } catch (_err) {
            Toast.show({ type: "error", text1: "Error", text2: "Failed to delete address" });
            setLoading(false);
          }
        }
      }
    ]);
  };

  const handleMakeDefault = async (id) => {
    try {
      setLoading(true);
      await setDefaultCustomerAddressApi(accessToken, id);
      Toast.show({ type: "success", text1: "Success", text2: "Default address updated" });
      loadAddresses();
    } catch (_err) {
      Toast.show({ type: "error", text1: "Error", text2: "Failed to update default address" });
      setLoading(false);
    }
  };

  if (isFormVisible) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StatusBar style={statusBarStyle} />
        <AppHeader title={editingId ? "Edit Address" : "Add New Address"} onBackPress={() => setIsFormVisible(false)} isAddress={true} centerTitle={true} />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
          <AddressFormFields
            form={formData}
            setForm={setFormData}
            errors={errors}
            touched={touched}
            setTouched={setTouched}
            submitted={submitted}
            pinStatus={pinStatus}
            setPinStatus={setPinStatus}
            isDefault={isDefault}
            setIsDefault={setIsDefault}
            contentContainerStyle={styles.formScrollContent}
          />
          <View style={[styles.formFooter, { paddingBottom: Math.max(16, insets.bottom + 10) }]}>
            {submitted && hasErrors && (
              <View style={styles.footerError}>
                <Ionicons name="alert-circle" size={14} color={ERROR_RED} />
                <Text style={styles.footerErrorText}>Please fix the highlighted fields</Text>
              </View>
            )}
            <TouchableOpacity style={[styles.saveBtn, saving && { opacity: 0.7 }]} onPress={handleSave} disabled={saving} activeOpacity={0.85}>
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveBtnText}>{editingId ? "UPDATE ADDRESS" : "SAVE ADDRESS"}</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    );
  }

  const fName = user?.firstName || user?.first_name || "";
  const lName = user?.lastName || user?.last_name || "";

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      {/* Top Blue/Brand Color Section from Account */}
      <View style={styles.headerBackground}>
        <SafeAreaView edges={["top"]}>
          <View style={styles.headerTop}>
            <TouchableOpacity onPress={() => router.back()} style={styles.headerIconBtn}>
              <Ionicons name="arrow-back" size={22} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Addresses</Text>
            <View style={{ width: 40 }} />
          </View>
          
          <View style={styles.avatarSection}>
            <Text style={styles.profileNameWhite}>{fName} {lName}</Text>
            <Text style={styles.profileDesignation}>{user?.email}</Text>
          </View>
        </SafeAreaView>
      </View>
      
      <View style={styles.pageSheet}>
        {loading ? (
          // Same structure as an address card: name + badge, address lines, phone, Edit / Delete row
          <View style={styles.listContent}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Shimmer width={140} height={16} radius={4} />
                  {i === 0 && <Shimmer width={64} height={20} radius={999} />}
                </View>
                <Shimmer width="90%" height={13} radius={4} style={{ marginBottom: 6 }} />
                <Shimmer width="70%" height={13} radius={4} style={{ marginBottom: 6 }} />
                <Shimmer width="30%" height={13} radius={4} />
                <Shimmer width={150} height={14} radius={4} style={{ marginTop: 10, marginBottom: 14 }} />
                <View style={styles.cardActions}>
                  <View style={styles.actionRow}>
                    <Shimmer width={52} height={18} radius={4} />
                    <Shimmer width={64} height={18} radius={4} style={{ marginLeft: 16 }} />
                  </View>
                  {i !== 0 && <Shimmer width={96} height={18} radius={4} />}
                </View>
              </View>
            ))}
          </View>
        ) : addresses.length === 0 ? (
          <View style={styles.centerContent}>
            <View style={styles.iconWrapper}>
              <Ionicons name="location-outline" size={30} color={THEME.brand} />
            </View>
            <Text style={styles.title}>No Addresses Found</Text>
            <Text style={styles.subtext}>You haven&apos;t saved any addresses yet.</Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.listContent}>
            {addresses.map((addr) => (
              <View key={addr.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.name}>{addr.firstName} {addr.lastName}</Text>
                  {addr.isDefault && (
                    <View style={styles.defaultBadge}>
                      <Text style={styles.defaultBadgeText}>DEFAULT</Text>
                    </View>
                  )}
                </View>
                
                <Text style={styles.addressText}>{addr.address1} {addr.address2}</Text>
                <Text style={styles.addressText}>{addr.city}, {addr.province} {addr.zip}</Text>
                <Text style={styles.addressText}>{addr.country}</Text>
                {!!addr.gstin && <Text style={styles.gstinText}>GSTIN: {addr.gstin}</Text>}
                {!!addr.phone && (
                  <View style={styles.cardPhoneRow}>
                    {(formatPhone(addr.phone) || "").startsWith("+91") && <IndiaFlag width={18} height={12} />}
                    <Text style={styles.phoneText}>{formatPhone(addr.phone) || addr.phone}</Text>
                  </View>
                )}

                <View style={styles.cardActions}>
                  <View style={styles.actionRow}>
                    <TouchableOpacity onPress={() => handleOpenForm(addr)} style={styles.actionBtn}>
                      <Ionicons name="create-outline" size={16} color={CART_INK.link} />
                      <Text style={styles.actionText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(addr.id)} style={[styles.actionBtn, { marginLeft: 16 }]}>
                      <Ionicons name="trash-outline" size={16} color="#B42318" />
                      <Text style={[styles.actionText, styles.actionTextDanger]}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                  
                  {!addr.isDefault && (
                    <TouchableOpacity onPress={() => handleMakeDefault(addr.id)} style={styles.setDefaultBtn}>
                      <Text style={styles.setDefaultText}>Set as Default</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      <View style={[styles.footer, { paddingBottom: Math.max(16, insets.bottom + 10) }]}>
        <TouchableOpacity style={styles.addBtn} onPress={() => handleOpenForm()}>
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={styles.addBtnText}>ADD NEW ADDRESS</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// Themed to match home / PLP / PDP / checkout (CART_TYPE + appTheme).
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.pageBg },
  centerContent: { flex: 1, justifyContent: "center", alignItems: "center", padding: 32 },
  iconWrapper: { width: 68, height: 68, borderRadius: 34, backgroundColor: THEME.warmTint, justifyContent: "center", alignItems: "center", marginBottom: 16 },
  title: { ...CART_TYPE.pageTitle, marginBottom: 4 },
  subtext: { ...CART_TYPE.body, textAlign: "center" },

  listContent: { padding: 16, paddingTop: 20, paddingBottom: 130 },
  card: { ...THEME_UI.card, borderWidth: 1, borderColor: THEME.border },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  name: { ...CART_TYPE.heading, fontSize: CART_TYPE.title.fontSize },
  defaultBadge: { ...THEME_UI.pill },
  defaultBadgeText: { ...THEME_UI.pillText },
  addressText: { ...CART_TYPE.body, marginBottom: 2 },
  gstinText: { ...CART_TYPE.caption, color: CART_INK.secondary, marginTop: 4 },
  cardPhoneRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8, marginBottom: 14 },
  phoneText: { ...CART_TYPE.value },

  cardActions: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, borderTopColor: THEME.border, paddingTop: 12 },
  actionRow: { flexDirection: "row" },
  actionBtn: { flexDirection: "row", alignItems: "center", paddingVertical: 4 },
  actionText: { ...CART_TYPE.link, marginLeft: 4 },
  actionTextDanger: { color: "#B42318" },
  setDefaultBtn: { borderWidth: 1, borderColor: THEME.brand, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  setDefaultText: { ...CART_TYPE.badge, color: THEME.brand },

  footer: { position: "absolute", bottom: 0, width: "100%", paddingHorizontal: 16, paddingTop: 12, backgroundColor: "#FFFFFF", borderTopWidth: 1, borderTopColor: "#EEEEEE" },
  addBtn: { ...THEME_UI.primaryBtn },
  addBtnText: { ...THEME_UI.primaryBtnText },

  formScrollContent: { paddingTop: 12, paddingBottom: 24 },
  formFooter: {
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#EEEEEE",
  },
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
  saveBtn: { ...THEME_UI.primaryBtn },
  saveBtnText: { ...THEME_UI.primaryBtnText },

  // Brand header — curve the page body upward over it (matching Profile / Rewards)
  headerBackground: {
    backgroundColor: "#270F05", // Home / My Account header colour
    paddingBottom: 42,
  },
  pageSheet: {
    flex: 1,
    backgroundColor: THEME.pageBg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -24,
    overflow: "hidden",
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingTop: 6,
  },
  headerIconBtn: { width: 40, height: 40, justifyContent: "center", alignItems: "center" },
  headerTitle: { ...CART_TYPE.pageTitle, color: "#FFFFFF" },
  avatarSection: { alignItems: "flex-start", marginTop: 8, paddingHorizontal: 20 },
  profileNameWhite: { ...CART_TYPE.pageTitle, color: "#FFFFFF", marginBottom: 2 },
  profileDesignation: { ...CART_TYPE.body, color: "rgba(255,255,255,0.8)" },
});
