import React, { useState, useEffect } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  TextInput, ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Modal, Keyboard
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Toast from 'react-native-toast-message';
import Slider from "@react-native-community/slider";
import { fetchOrnaverseCustomer, updateOrnaverseCustomer, createOrnaverseCustomer } from "@/lib/api";
import { TYPOGRAPHY } from "@/constants/typography";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { SCHEME, SCHEME_UI } from "@/constants/schemeTheme";
import CheckoutHeader from "@/components/CheckoutHeader";
import { BottomSheetModal, BottomSheetBackdrop, BottomSheetView } from "@gorhom/bottom-sheet";
import { pushPageView, pushPromoClick } from "@/lib/analytics";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_BACKGROUND_STYLE,
  DRAWER_WRAPPER_STYLE,
  DRAWER_HEADER_STYLE,
  DRAWER_TITLE_STYLE,
  DRAWER_CLOSE_STYLE,
} from "@/constants/drawerStyles";

export default function Enroll() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { amount: queryAmount, relation, name, age } = useLocalSearchParams();
  const user = useSelector((s) => s.auth?.user);
  const token = useSelector((s) => s.auth?.accessToken || s.auth?.token);

  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState({});
  const [amount, setAmount] = useState(queryAmount || 10000);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  // 📊 Analytics: Page View
  useEffect(() => {
    pushPageView({
      page_name: "Scheme Enrollment",
      location_id: "scheme_enroll_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  useEffect(() => {
    const showSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const relationSheetRef = React.useRef(null);
  const renderBackdrop = React.useCallback(
    (props) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="close"
        style={[props.style, DRAWER_BACKDROP_STYLE]}
      />
    ),
    []
  );

  const calculateGift = (amt) => {
    if (amt >= 3000 && amt <= 4500) return 5000;
    if (amt >= 5000 && amt <= 19000) return 10000;
    return 0;
  };

  const giftValue = calculateGift(amount);
  const totalReturns = (amount * 10) + giftValue;

  const [form, setForm] = useState({
    address: "",
    pincode: "",
    city: "",
    state: "",
    nominee_name: "",
    nominee_age: "",
    nominee_relation: "father",
  });

  const mobile = user?.mobile || user?.phone;

  // Split Name
  const splitFullName = (fullName = "") => {
    const trimmed = fullName.trim();
    if (!trimmed) return { first_name: "", last_name: "" };
    const parts = trimmed.split(/\s+/);
    return {
      first_name: parts[0],
      last_name: parts.length > 1 ? parts.slice(1).join(" ") : "",
    };
  };

  const party_name = profile.party_name || user?.name || user?.firstName || "";
  const { first_name, last_name } = splitFullName(party_name);

  // Load Ornaverse Customer
  useEffect(() => {
    if (!mobile) return;
    const loadProfile = async () => {
      try {
        let mobile10 = mobile.replace(/\D/g, "");
        if (mobile10.length > 10) mobile10 = mobile10.slice(-10);

        const data = await fetchOrnaverseCustomer(mobile10, token);
        const ornaProfile = data?.Entities?.[0] || {};
        setProfile(ornaProfile);
      } catch (error) {
        console.error("Failed to fetch customer from Ornaverse:", error);
      }
    };
    loadProfile();
  }, [mobile]);

  // Autofill Address from Ornaverse
  useEffect(() => {
    if (!profile.party_id) return;
    setForm(prev => ({
      ...prev,
      address: prev.address || profile.address || profile.address_1 || "",
      pincode: prev.pincode || (profile.pin_code ? String(profile.pin_code) : "") || (profile.pincode ? String(profile.pincode) : "") || "",
      city: prev.city || profile.city_name || profile.city || "",
      state: prev.state || profile.state_name || profile.state || "",
    }));
  }, [profile]);

  // Handle Continue
  const handleContinue = async () => {
    if (!String(form.address || "").trim()) {
      Toast.show({ type: "error", text1: "Please enter your permanent address." });
      return;
    }
    const safePincode = String(form.pincode || "").trim();
    if (!safePincode) {
      Toast.show({ type: "error", text1: "Please enter the pincode." });
      return;
    }
    if (safePincode.length !== 6) {
      Toast.show({ type: "error", text1: "Please enter a valid 6-digit pincode." });
      return;
    }
    if (!String(form.city || "").trim()) {
      Toast.show({ type: "error", text1: "Please enter your city." });
      return;
    }
    if (!String(form.state || "").trim()) {
      Toast.show({ type: "error", text1: "Please enter your state." });
      return;
    }

    try {
      setLoading(true);
      let mobile10 = mobile.replace(/\D/g, "");
      if (mobile10.length > 10) mobile10 = mobile10.slice(-10);

      // Update or Create Ornaverse customer and capture returned party_id
      let currentPartyId = profile.party_id || profile.Id || null;
      if (currentPartyId) {
        const updateRes = await updateOrnaverseCustomer({
          id: currentPartyId,
          party_id: currentPartyId,
          first_name: first_name,
          last_name: last_name,
          email: profile.email || user?.email || "",
          phone: mobile10,
          address: form.address,
          address1: "",
          city: form.city,
          state: form.state,
          country: "India",
          zip: form.pincode,
        }, token);
        if (updateRes?.party_id || updateRes?.EntityId) {
          currentPartyId = updateRes.party_id || updateRes.EntityId;
        }
      } else {
        const createRes = await createOrnaverseCustomer({
          first_name: first_name || mobile10 || "User",
          last_name: last_name || "",
          email: user?.email || `${mobile10}@lucira.internal`,
          phone: mobile10,
          address: form.address,
          city: form.city,
          state: form.state,
          zip: form.pincode,
        }, token);
        if (createRes?.party_id || createRes?.EntityId) {
          currentPartyId = createRes.party_id || createRes.EntityId;
          setProfile((prev) => ({ ...prev, party_id: currentPartyId }));
        }
      }

      // Final safety check: re-fetch from Ornaverse if party_id is still missing
      if (!currentPartyId && mobile10) {
        try {
          const refetched = await fetchOrnaverseCustomer(mobile10, token);
          const found = refetched?.Entity || refetched?.Entities?.[0];
          if (found?.party_id || found?.Id) {
            currentPartyId = found.party_id || found.Id;
            setProfile(found);
          }
        } catch (_e) {}
      }

      if (!currentPartyId) {
        throw new Error("Could not register your customer profile for scheme enrollment. Please try again.");
      }

      // Save to AsyncStorage
      await AsyncStorage.setItem("scheme_enrollment", JSON.stringify({
        amount: Number(amount),
        tenure: 9,
        nominee_name: form.nominee_name,
        nominee_age: form.nominee_age,
        nominee_relation: form.nominee_relation,
        address: form.address,
        pincode: form.pincode,
        city: form.city,
        state: form.state,
        party_id: currentPartyId,
        party_name: party_name || `${first_name} ${last_name}`.trim() || mobile10,
        email: profile.email || user?.email || "",
        firstName: first_name || user?.firstName || "",
        phone: mobile10,
        mobile: mobile10,
      }));

      // Changed route to root scheme
      pushPromoClick({
        creative_name: "proceed to payment button",
        promo_id: "scheme_enroll_proceed",
        promo_name: "Scheme Proceed To Payment CTA",
        location_id: "scheme_enroll_page",
        price: Number(amount),
        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
      });
      router.push("/scheme/payment");
    } catch (err) {
      console.error(err);
      Toast.show({ type: "error", text1: "Error", text2: "Failed to update customer details." });
    } finally {
      setLoading(false);
    }
  };

  const fmt = (val) => new Intl.NumberFormat("en-IN").format(val);

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <CheckoutHeader title="Enrollment Details" badgeText="Step 1/2" onBackPress={() => router.back()} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 0}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: keyboardVisible ? 200 : 20 }]}
          keyboardShouldPersistTaps="handled"
        >

          {/* ADDRESS */}
          <View style={SCHEME_UI.card}>
            <View style={SCHEME_UI.cardHeaderRow}>
              <View style={SCHEME_UI.iconBadgeSmall}>
                <Ionicons name="location-outline" size={18} color={SCHEME.brand} />
              </View>
              <Text style={SCHEME_UI.cardTitle}>Address Details</Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={SCHEME_UI.fieldLabel}>Permanent Address</Text>
              <TextInput
                style={SCHEME_UI.input}
                placeholder="Enter Full Address"
                placeholderTextColor={SCHEME.placeholder}
                value={form.address}
                onChangeText={t => setForm({ ...form, address: t })}
              />
            </View>

            <View style={styles.row}>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={SCHEME_UI.fieldLabel}>Pincode</Text>
                <TextInput
                  style={SCHEME_UI.input}
                  placeholder="6-digit Pincode"
                  placeholderTextColor={SCHEME.placeholder}
                  keyboardType="numeric"
                  value={form.pincode}
                  onChangeText={t => setForm({ ...form, pincode: t })}
                />
              </View>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={SCHEME_UI.fieldLabel}>City</Text>
                <TextInput
                  style={SCHEME_UI.input}
                  placeholder="City"
                  placeholderTextColor={SCHEME.placeholder}
                  value={form.city}
                  onChangeText={t => setForm({ ...form, city: t })}
                />
              </View>
            </View>

            <View style={[styles.row, styles.lastRow]}>
              <View style={[styles.inputGroup, styles.lastGroup, { flex: 1 }]}>
                <Text style={SCHEME_UI.fieldLabel}>State</Text>
                <TextInput
                  style={SCHEME_UI.input}
                  placeholder="State"
                  placeholderTextColor={SCHEME.placeholder}
                  value={form.state}
                  onChangeText={t => setForm({ ...form, state: t })}
                />
              </View>
              <View style={[styles.inputGroup, styles.lastGroup, { flex: 1 }]}>
                <Text style={SCHEME_UI.fieldLabel}>Country</Text>
                <TextInput
                  style={[SCHEME_UI.input, SCHEME_UI.inputDisabled]}
                  value="India"
                  editable={false}
                />
              </View>
            </View>
          </View>

          {/* NOMINEE */}
          <View style={SCHEME_UI.card}>
            <View style={SCHEME_UI.cardHeaderRow}>
              <View style={SCHEME_UI.iconBadgeSmall}>
                <Ionicons name="person-add-outline" size={17} color={SCHEME.brand} />
              </View>
              <Text style={SCHEME_UI.cardTitle}>Nominee Details</Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={SCHEME_UI.fieldLabel}>Nominee Full Name *</Text>
              <TextInput
                style={SCHEME_UI.input}
                placeholder="Enter Nominee Full Name"
                placeholderTextColor={SCHEME.placeholder}
                value={form.nominee_name}
                onChangeText={t => setForm({ ...form, nominee_name: t })}
              />
            </View>

            <View style={[styles.row, styles.lastRow]}>
              <View style={[styles.inputGroup, styles.lastGroup, { flex: 1 }]}>
                <Text style={SCHEME_UI.fieldLabel}>Nominee Age *</Text>
                <TextInput
                  style={SCHEME_UI.input}
                  placeholder="Age"
                  placeholderTextColor={SCHEME.placeholder}
                  keyboardType="numeric"
                  value={form.nominee_age}
                  onChangeText={t => setForm({ ...form, nominee_age: t })}
                />
              </View>
              <View style={[styles.inputGroup, styles.lastGroup, { flex: 1 }]}>
                <Text style={SCHEME_UI.fieldLabel}>Relation</Text>
                <TouchableOpacity
                  style={[SCHEME_UI.input, styles.selectField]}
                  activeOpacity={0.8}
                  onPress={() => relationSheetRef.current?.present()}
                  accessibilityRole="button"
                  accessibilityLabel={`Nominee relation: ${form.nominee_relation}. Change`}
                >
                  <Text style={styles.selectText}>{form.nominee_relation}</Text>
                  <Ionicons name="chevron-down" size={16} color={CART_INK.secondary} />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* PREMIUM SUMMARY */}
          <View style={styles.sectionHead}>
            <Text style={SCHEME_UI.sectionTitle}>Premium Summary</Text>
            <Text style={SCHEME_UI.cardSub}>Review your investment and expected returns.</Text>
          </View>

          <View style={SCHEME_UI.card}>
            <View style={styles.summaryItem}>
              <View style={SCHEME_UI.iconBadgeSmall}>
                <Ionicons name="wallet-outline" size={17} color={SCHEME.brand} />
              </View>
              <Text style={styles.summaryLabel}>Monthly Premium</Text>
              <Text style={SCHEME_UI.rowValue}>₹{fmt(amount)}</Text>
            </View>

            <View style={styles.summaryItem}>
              <View style={SCHEME_UI.iconBadgeSmall}>
                <Ionicons name="calendar-outline" size={17} color={SCHEME.brand} />
              </View>
              <Text style={styles.summaryLabel}>Total Installments (9 mo)</Text>
              <Text style={SCHEME_UI.rowValue}>₹{fmt(amount * 9)}</Text>
            </View>

            <View style={styles.summaryItem}>
              <View style={SCHEME_UI.iconBadgeSmall}>
                <Ionicons name="gift-outline" size={17} color={SCHEME.brand} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.summaryLabelInline}>10th Month Bonus</Text>
                <Text style={styles.summarySub}>We pay for you</Text>
              </View>
              <View style={styles.valueCol}>
                <Text style={[SCHEME_UI.rowValue, SCHEME_UI.success]}>+₹{fmt(amount)}</Text>
                <View style={[SCHEME_UI.pill, styles.pillGap]}><Text style={SCHEME_UI.pillText}>Free</Text></View>
              </View>
            </View>

            {giftValue > 0 && (
              <View style={styles.summaryItem}>
                <View style={[SCHEME_UI.iconBadgeSmall, styles.goldBadge]}>
                  <Ionicons name="diamond-outline" size={16} color={SCHEME.gold} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.summaryLabelInline}>Promotional Gift</Text>
                  <Text style={[styles.summarySub, { color: CART_INK.warning }]}>Free diamond pendant</Text>
                </View>
                <View style={styles.valueCol}>
                  <Text style={[SCHEME_UI.rowValue, SCHEME_UI.success]}>+₹{fmt(giftValue)}</Text>
                  <View style={[SCHEME_UI.pill, styles.pillGap]}><Text style={SCHEME_UI.pillText}>Free</Text></View>
                </View>
              </View>
            )}

            <View style={[SCHEME_UI.divider, { marginBottom: 14 }]} />

            {/* TOTAL RETURNS */}
            <View style={SCHEME_UI.row}>
              <View style={{ flexShrink: 1 }}>
                <View style={styles.totalLabelRow}>
                  <Ionicons name="trending-up-outline" size={16} color={CART_INK.success} />
                  <Text style={SCHEME_UI.rowLabelStrong}>Total Returns</Text>
                </View>
                <Text style={styles.summarySub}>Total value after 10 months</Text>
              </View>
              <Text style={[styles.totalValue, SCHEME_UI.success]}>₹{fmt(totalReturns)}</Text>
            </View>
          </View>

          {/* ADJUST MONTHLY PREMIUM */}
          <View style={SCHEME_UI.card}>
            <View style={SCHEME_UI.cardHeaderRow}>
              <View style={SCHEME_UI.iconBadgeSmall}>
                <Text style={styles.rupeeBadgeText}>₹</Text>
              </View>
              <Text style={SCHEME_UI.cardTitle}>Adjust Monthly Premium</Text>
            </View>

            <View style={styles.adjustRow}>
              <View style={[SCHEME_UI.input, styles.adjustInputWrap]}>
                <Text style={styles.rupeeSign}>₹</Text>
                <TextInput
                  style={styles.adjustInput}
                  value={String(amount)}
                  onChangeText={(val) => {
                    const num = parseInt(val.replace(/[^0-9]/g, '')) || 0;
                    setAmount(num);
                  }}
                  keyboardType="numeric"
                />
              </View>
              <TouchableOpacity style={[SCHEME_UI.outlineBtn, styles.updateBtn]} activeOpacity={0.85}>
                <Text style={SCHEME_UI.outlineBtnText}>Update</Text>
              </TouchableOpacity>
            </View>

            <Slider
              style={{ width: "100%", height: 40 }}
              minimumValue={2000}
              maximumValue={19000}
              step={500}
              value={Number(amount)}
              onValueChange={(val) => setAmount(Number(val))}
              minimumTrackTintColor={SCHEME.brand}
              maximumTrackTintColor={SCHEME.track}
              thumbTintColor={SCHEME.brand}
            />
            <View style={styles.sliderLabels}>
              <Text style={styles.sliderLabelText}>₹2,000</Text>
              <Text style={styles.sliderLabelText}>₹19,000</Text>
            </View>
          </View>

          {/* INFO NOTE */}
          <View style={SCHEME_UI.note}>
            <Ionicons name="information-circle-outline" size={16} color={CART_INK.secondary} style={{ marginTop: 1 }} />
            <Text style={SCHEME_UI.noteText}>
              The 10th month installment is completely free! {giftValue > 0 ? `Plus you get a free diamond pendant worth ₹${fmt(giftValue)}!` : "Start saving today to unlock more benefits."} For example, if you pay ₹10,000 for 9 months, we add a ₹10,000 bonus and a ₹10,000 gift, making your total gold value ₹1,10,000.
            </Text>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>

      {/* STICKY FOOTER (matches the cart's checkout bar) */}
      <View style={[SCHEME_UI.bottomBar, styles.footer]}>
        <View style={SCHEME_UI.bottomBarSummary}>
          <View>
            <Text style={SCHEME_UI.bottomBarLabel}>Monthly premium</Text>
            <Text style={SCHEME_UI.bottomBarValue}>₹{fmt(amount)}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={SCHEME_UI.bottomBarLabel}>Bonus applied</Text>
            <Text style={[styles.bonusValue, SCHEME_UI.success]}>+1 Month Free</Text>
          </View>
        </View>
        <TouchableOpacity
          style={[SCHEME_UI.primaryBtn, loading && SCHEME_UI.btnDisabled]}
          activeOpacity={0.85}
          onPress={handleContinue}
          disabled={loading}
          accessibilityRole="button"
        >
          {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={SCHEME_UI.primaryBtnText}>Proceed to Payment</Text>}
        </TouchableOpacity>
      </View>

      <BottomSheetModal
        ref={relationSheetRef}
        // Sized to its content (header + 5 options) so it opens fully, no drag needed
        enableDynamicSizing
        enablePanDownToClose
        handleComponent={null}
        containerStyle={DRAWER_CONTAINER_STYLE}
        backgroundStyle={styles.sheetBackground}
        backdropComponent={renderBackdrop}
      >
        <BottomSheetView style={styles.sheetWrapper}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Select Relation</Text>
            <TouchableOpacity
              style={styles.sheetClose}
              hitSlop={8}
              accessibilityLabel="Close Drawer"
              onPress={() => relationSheetRef.current?.dismiss()}
            >
              <Ionicons name="close" size={20} color={CART_INK.primary} />
            </TouchableOpacity>
          </View>
          <View style={[styles.sheetContainer, { paddingBottom: Math.max(24, insets.bottom + 16) }]}>
            {["father", "mother", "spouse", "son", "daughter"].map((rel) => {
              const isSelected = form.nominee_relation === rel;
              return (
                <TouchableOpacity
                  key={rel}
                  activeOpacity={0.8}
                  style={[SCHEME_UI.sheetOption, isSelected && SCHEME_UI.sheetOptionActive]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    setForm({ ...form, nominee_relation: rel });
                    relationSheetRef.current?.dismiss();
                  }}
                >
                  <Text style={[SCHEME_UI.sheetOptionText, isSelected && SCHEME_UI.sheetOptionTextActive]}>
                    {rel.charAt(0).toUpperCase() + rel.slice(1)}
                  </Text>
                  <Ionicons
                    name={isSelected ? "radio-button-on" : "radio-button-off"}
                    size={20}
                    color={isSelected ? SCHEME.brand : SCHEME.checkboxOff}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </BottomSheetView>
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: SCHEME.pageBg },
  scrollContent: { padding: 16, paddingBottom: 40 },
  inputGroup: { marginBottom: 14 },
  lastGroup: { marginBottom: 0 },
  row: { flexDirection: "row", gap: 12 },
  lastRow: { marginBottom: 0 },
  selectField: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  selectText: { ...CART_TYPE.value, textTransform: "capitalize" },

  sectionHead: { marginTop: 12, marginBottom: 12, paddingHorizontal: 2 },
  summaryItem: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  summaryLabel: { ...CART_TYPE.label, flex: 1 },
  summaryLabelInline: { ...CART_TYPE.label },
  summarySub: { ...CART_TYPE.caption, marginTop: 2 },
  valueCol: { alignItems: "flex-end" },
  pillGap: { marginTop: 4, alignSelf: "flex-end" },
  goldBadge: { backgroundColor: SCHEME.goldSoft },
  totalLabelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  totalValue: { ...CART_TYPE.totalLarge },

  rupeeBadgeText: { ...CART_TYPE.price, color: SCHEME.brand },
  adjustRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  adjustInputWrap: { flex: 1, flexDirection: "row", alignItems: "center" },
  rupeeSign: { ...CART_TYPE.price, color: CART_INK.secondary, marginRight: 6 },
  adjustInput: { flex: 1, ...CART_TYPE.price, paddingVertical: 0 },
  updateBtn: { minHeight: 48, paddingHorizontal: 16 },
  sliderLabels: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 4, marginTop: -4 },
  sliderLabelText: { ...CART_TYPE.caption, fontWeight: "500" },

  footer: { paddingBottom: 12 },
  bonusValue: { ...CART_TYPE.total, marginTop: 2 },

  sheetBackground: DRAWER_BACKGROUND_STYLE,
  // Shared drawer wrapper minus flex:1, so dynamic sizing can measure the content
  sheetWrapper: { ...DRAWER_WRAPPER_STYLE, flex: undefined },
  sheetHeader: DRAWER_HEADER_STYLE,
  sheetTitle: DRAWER_TITLE_STYLE,
  sheetClose: DRAWER_CLOSE_STYLE,
  sheetContainer: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 32 },
});
