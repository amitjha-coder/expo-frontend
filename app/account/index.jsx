import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { 
  StyleSheet, 
  Text, 
  View, 
  TextInput, 
  TouchableOpacity, 
  ActivityIndicator, 
  Alert, 
  ScrollView,
  Platform,
  ActionSheetIOS,
  Modal,
  Animated,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useSelector, useDispatch } from "react-redux";
import { fetchCustomerProfile, updateCustomerProfile, fetchCustomerOrders, fetchNectorPoints } from "@/lib/api";
import { API_BASE_URL } from "@/lib/api";
import { fetchServerProgress, completeProfileReward } from "@/lib/rewardsApi";
import { mergeProfileForms, normalizeProgress, readProfileCache, saveProfileDraftCache } from "@/lib/profileCompletion";
import Toast from "react-native-toast-message";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Image as NativeImage } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useFocusStatusBar } from "@/hooks/useFocusStatusBar";
import Shimmer from "@/components/Shimmer";
import AccountHeader from "@/components/AccountHeader";
import { pushPageView, pushPromoClick, trackProfileUpdated } from "@/lib/analytics";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { THEME, THEME_UI } from "@/constants/appTheme";
import DateField from "@/components/DateField";
import SlideUpModal from "@/components/SlideUpModal";
import { DRAWER_BACKGROUND_STYLE, DRAWER_HEADER_STYLE, DRAWER_TITLE_STYLE, DRAWER_CLOSE_STYLE } from "@/constants/drawerStyles";

export default function MyProfilePage() {
  useFocusStatusBar("light");
  const dispatch = useDispatch();
  const { accessToken, user } = useSelector((state) => state.auth);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState({ orders: "...", points: "..." });
  
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
  });

  const [customerId, setCustomerId] = useState("");
  const [milestones, setMilestones] = useState({ dob: "", doa: "" });
  const [savingMilestones, setSavingMilestones] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [infoModalVisible, setInfoModalVisible] = useState(false);

  const router = useRouter();

  useEffect(() => {
    async function fetchCustomerData() {
      if (!accessToken) {
        setLoading(false);
        return;
      }

      let resolvedNumId = String(user?.id || customerId || "").split("/").pop();
      try {
        setLoading(true);
        const data = await fetchCustomerProfile(accessToken);

        if (data && data.customer) {
          setFormData({
            firstName: data.customer.firstName || "",
            lastName: data.customer.lastName || "",
            email: data.customer.email || "",
            phone: data.customer.phone || "",
          });
          if (data.customer.avatarUrl) setAvatarUrl(data.customer.avatarUrl);

          const rawId = data.customer.id || data.customer.customerId || "";
          const numId = String(rawId).split("/").pop();
          if (numId) resolvedNumId = numId;
          setCustomerId(numId);
        }

        // Fetch avatar separately to ensure we have it if metafields aren't returned by default
        try {
          const avRes = await fetch(`${API_BASE_URL}/api/customer/profile/avatar?t=${Date.now()}`, {
            headers: { Authorization: `Bearer ${accessToken}` }
          });
          if (avRes.ok) {
            const avData = await avRes.json();
            if (avData.avatar) setAvatarUrl(avData.avatar);
          }
        } catch (e) {
          console.warn("Failed to fetch avatar separately", e);
        }

      } catch (error) {
        console.error("Error fetching customer data:", error);
      } finally {
        setLoading(false);
      }

      // Fetch stats (Orders and Points) and saved milestone dates (Birthday / Anniversary)
      try {
        const targetId = user?.id || resolvedNumId;
        const [oData, nData, progData, cachedProfile] = await Promise.all([
          fetchCustomerOrders(accessToken, null, 250).catch(() => ({ orders: [] })),
          targetId ? fetchNectorPoints(targetId).catch(() => null) : Promise.resolve(null),
          targetId ? fetchServerProgress(targetId, accessToken).catch(() => null) : Promise.resolve(null),
          targetId ? readProfileCache(targetId) : Promise.resolve(null),
        ]);
        const nectarPoints = nData?.data?.points_balance ?? nData?.points_balance ?? 0;
        setStats({
          orders: oData?.orders?.length || 0,
          points: nectarPoints
        });

        const serverForm = progData ? normalizeProgress(progData).formData : {};
        const mergedForm = mergeProfileForms(serverForm, cachedProfile?.formData || {});
        if (mergedForm.date_of_birth || mergedForm.anniversary_date) {
          setMilestones((prev) => ({
            dob: mergedForm.date_of_birth || prev.dob || "",
            doa: mergedForm.anniversary_date || prev.doa || "",
          }));
        }
      } catch (e) {
        console.warn("Failed to load stats", e);
      }
    }

    fetchCustomerData();
    pushPageView({
      page_name: "My Profile",
      location_id: "profile_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, [accessToken, user?.id]);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    if (!formData.firstName || !formData.email) {
      Alert.alert("Error", "First name and email are required.");
      return;
    }

    try {
      pushPromoClick({
        creative_name: "save profile button",
        promo_id: "profile_save_changes",
        promo_name: "Save Profile Changes CTA",
        location_id: "profile_page",
        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
      });
      setSaving(true);
      const res = await updateCustomerProfile(accessToken, {
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        phone: formData.phone,
      });

      if (res?.customer) {
        dispatch({ type: "auth/setUser", payload: res.customer });
        trackProfileUpdated({
          step_1_date_of_birth: milestones.dob || "",
          step_1_anniversary_date: milestones.doa || "",
          step_1_gender: "",
          step_1_is_married: Boolean(milestones.doa),
        });
        Toast.show({ type: "success", text1: "Success", text2: "Your profile has been updated." });
      }
    } catch (err) {
      Toast.show({ type: "error", text1: "Failed to Update", text2: err.message || "Something went wrong" });
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMilestones = async () => {
    if (!customerId) {
      Toast.show({ type: "error", text1: "Error", text2: "Could not verify your account." });
      return;
    }
    const isMarried = !!milestones.doa;
    try {
      setSavingMilestones(true);
      const res = await fetch("https://personal-information-api-385594025448.asia-south1.run.app/", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: customerId,
          first_name: formData.firstName,
          last_name: formData.lastName,
          email: formData.email,
          phone: formData.phone,
          note: `dob:${milestones.dob || ""};doa:${milestones.doa || ""}`,
          date_of_birth: milestones.dob || "",
          date_of_anniversary: milestones.doa || "",
          is_married: isMarried,
        }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const milestonePatch = {
        first_name: formData.firstName || "",
        last_name: formData.lastName || "",
        email: formData.email || "",
        mobile_number: formData.phone || "",
        ...(milestones.dob ? { date_of_birth: milestones.dob } : {}),
        ...(milestones.doa ? { anniversary_date: milestones.doa, marital_status: "Married" } : {}),
      };
      await Promise.allSettled([
        saveProfileDraftCache(user?.id || customerId, milestonePatch),
        completeProfileReward(milestonePatch, customerId, accessToken),
      ]);

      trackProfileUpdated({
        step_1_date_of_birth: milestones.dob || "",
        step_1_anniversary_date: milestones.doa || "",
        step_1_gender: "",
        step_1_is_married: isMarried,
      });

      Toast.show({ type: "success", text1: "Success", text2: "Your details have been saved." });

      if (isMarried) {
        Toast.show({ type: "success", text1: "🎉 Bonus!", text2: `You earned 100 Lucira Coins!` });
      }
    } catch (err) {
      console.log("milestones save failed", err);
      Toast.show({ type: "error", text1: "Error", text2: "We could not save your details." });
    } finally {
      setSavingMilestones(false);
    }
  };

  const handleUnifiedSave = async () => {
    await handleSave();
    if (milestones.dob || milestones.doa) {
      await handleSaveMilestones();
    }
    setModalVisible(false);
  };

  const handleAvatarPress = () => {
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ["Cancel", "Take Photo", "Choose from Library"],
          cancelButtonIndex: 0,
        },
        (buttonIndex) => {
          if (buttonIndex === 1) handlePickImage("camera");
          else if (buttonIndex === 2) handlePickImage("library");
        }
      );
    } else {
      Alert.alert(
        "Profile Picture",
        "Select an option",
        [
          { text: "Take Photo", onPress: () => handlePickImage("camera") },
          { text: "Choose from Library", onPress: () => handlePickImage("library") },
          { text: "Cancel", style: "cancel" },
        ]
      );
    }
  };

  const handlePickImage = async (source) => {
    try {
      let result;
      if (source === "camera") {
        const p = await ImagePicker.requestCameraPermissionsAsync();
        if (p.status !== "granted") {
          Alert.alert("Permission required", "Camera access is needed to take a photo.");
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.5,
        });
      } else {
        const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (p.status !== "granted") {
          Alert.alert("Permission required", "Gallery access is needed to choose a photo.");
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.5,
        });
      }

      if (!result.canceled && result.assets && result.assets.length > 0) {
        uploadAvatar(result.assets[0]);
      }
    } catch (error) {
      console.warn(error);
    }
  };

  const uploadAvatar = async (asset) => {
    try {
      setIsUploadingAvatar(true);
      const data = new FormData();
      data.append("avatar", {
        uri: Platform.OS === "ios" ? asset.uri.replace("file://", "") : asset.uri,
        name: "avatar.jpg",
        type: "image/jpeg",
      });

      const res = await fetch(`${API_BASE_URL}/api/customer/profile/avatar`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: data,
      });

      if (!res.ok) throw new Error("Upload failed");
      const resData = await res.json();
      
      const newUrl = resData.url + (resData.url.includes("?") ? "&" : "?") + "t=" + Date.now();
      setAvatarUrl(newUrl);
      Toast.show({ type: "success", text1: "Success", text2: "Profile picture updated!" });
    } catch (err) {
      Toast.show({ type: "error", text1: "Upload Failed", text2: err.message });
      console.error(err);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar style="light" />
        {/* Mirrors the loaded layout below: brand header, "Personal details" card, Edit button */}
        <View style={styles.headerBackground}>
          <SafeAreaView edges={["top"]}>
            <View style={styles.headerTop}>
              <View style={styles.headerIconBtn}><Shimmer width={22} height={22} radius={11} /></View>
              <Shimmer width={80} height={18} radius={4} />
              <View style={styles.headerIconBtn}><Shimmer width={20} height={20} radius={10} /></View>
            </View>

            <View style={styles.avatarSection}>
              <Shimmer width={96} height={96} radius={48} style={{ marginBottom: 12 }} />
              <Shimmer width={150} height={20} radius={4} />
              <Shimmer width={200} height={14} radius={4} style={{ marginTop: 6 }} />
            </View>

            <View style={styles.statsRow}>
              <View style={styles.statColumn}>
                <Shimmer width={32} height={20} radius={4} />
                <Shimmer width={48} height={11} radius={4} style={{ marginTop: 6 }} />
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statColumn}>
                <Shimmer width={56} height={20} radius={4} />
                <Shimmer width={48} height={11} radius={4} style={{ marginTop: 6 }} />
              </View>
            </View>
          </SafeAreaView>
        </View>

        <View style={[styles.pageSheet, styles.listContainer]}>
          <Shimmer width={110} height={11} radius={4} style={{ marginBottom: 8, marginLeft: 4 }} />
          <View style={styles.detailsCard}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i}>
                <View style={styles.listRow}>
                  <Shimmer width={38} height={38} radius={12} style={{ marginRight: 14 }} />
                  <View style={styles.rowContent}>
                    <Shimmer width={70} height={11} radius={4} />
                    <Shimmer width={i % 2 ? 140 : 180} height={15} radius={4} style={{ marginTop: 6 }} />
                  </View>
                </View>
                {i < 3 && <View style={styles.rowDivider} />}
              </View>
            ))}
          </View>
          <Shimmer width="100%" height={48} radius={12} style={styles.editBtn} />
        </View>
      </View>
    );
  }

  const initial = formData.firstName ? formData.firstName.charAt(0).toUpperCase() : "U";

  const DETAIL_ROWS = [
    { key: "email", label: "Email", icon: "mail-outline", iconColor: "#0284C7", iconBg: "#EEF8FE", iconBorder: "#CBE8FA", value: formData.email },
    { key: "phone", label: "Mobile", icon: "phone-portrait-outline", iconColor: "#0F766E", iconBg: "#EDF9F7", iconBorder: "#CBECE6", value: formData.phone },
    { key: "dob", label: "Date of Birth", icon: "calendar-outline", iconColor: "#7C3AED", iconBg: "#F5F0FF", iconBorder: "#E4D7FE", value: milestones.dob, milestone: true },
    { key: "doa", label: "Anniversary", icon: "gift-outline", iconColor: "#BE185D", iconBg: "#FDF0F6", iconBorder: "#F7D1E2", value: milestones.doa, milestone: true },
  ];

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      {/* Brand header */}
      <View style={styles.headerBackground}>
        <SafeAreaView edges={["top"]}>
          <View style={styles.headerTop}>
            <TouchableOpacity onPress={() => router.back()} style={styles.headerIconBtn} accessibilityLabel="Go back">
              <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Profile</Text>
            <TouchableOpacity onPress={() => setModalVisible(true)} style={styles.headerIconBtn} accessibilityLabel="Edit profile">
              <Ionicons name="create-outline" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.avatarSection}>
            <TouchableOpacity onPress={handleAvatarPress} style={styles.avatarCircle} activeOpacity={0.85} accessibilityLabel="Change profile picture">
              {avatarUrl ? (
                <NativeImage
                  source={{ uri: avatarUrl.startsWith('/') ? `${API_BASE_URL}${avatarUrl}` : avatarUrl }}
                  style={styles.avatarImage}
                  resizeMode="cover"
                />
              ) : (
                <Text style={styles.avatarInitial}>{initial}</Text>
              )}
              {isUploadingAvatar && (
                <View style={styles.avatarOverlay}>
                  <ActivityIndicator size="large" color={THEME.brand} />
                </View>
              )}
              <View style={styles.cameraBadge}>
                <Ionicons name="camera" size={14} color={THEME.brand} />
              </View>
            </TouchableOpacity>
            <Text style={styles.profileNameWhite}>{formData.firstName} {formData.lastName}</Text>
            <Text style={styles.profileDesignation}>{formData.email}</Text>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statColumn}>
              <Text style={styles.statValue}>{stats.orders}</Text>
              <Text style={styles.statLabel}>Orders</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statColumn}>
              <Text style={styles.statValue}>{stats.points}</Text>
              <Text style={styles.statLabel}>Points</Text>
            </View>
          </View>
        </SafeAreaView>
      </View>

      {/* Details */}
      <ScrollView style={styles.pageSheet} contentContainerStyle={styles.listContainer} showsVerticalScrollIndicator={false}>
        <Text style={styles.groupLabel}>Personal details</Text>
        <View style={styles.detailsCard}>
          {DETAIL_ROWS.map((row, i) => (
            <View key={row.key}>
              <View style={styles.listRow}>
                <View
                  style={[
                    styles.iconCircle,
                    { backgroundColor: row.iconBg, borderWidth: 1, borderColor: row.iconBorder },
                  ]}
                >
                  <Ionicons name={row.icon} size={18} color={row.iconColor} />
                </View>
                <View style={styles.rowContent}>
                  <Text style={styles.rowLabel}>{row.label}</Text>
                  {row.value ? (
                    <Text style={styles.rowValue}>{row.value}</Text>
                  ) : row.milestone ? (
                    <TouchableOpacity style={styles.rowValueWithIcon} onPress={() => setInfoModalVisible(true)} activeOpacity={0.7}>
                      <Text style={styles.rowValueUnavailable}>Not added yet</Text>
                      <Ionicons name="information-circle-outline" size={16} color={CART_INK.link} style={{ marginLeft: 4 }} />
                    </TouchableOpacity>
                  ) : (
                    <Text style={styles.rowValue}>-</Text>
                  )}
                </View>
              </View>
              {i < DETAIL_ROWS.length - 1 && <View style={styles.rowDivider} />}
            </View>
          ))}
        </View>

        <TouchableOpacity
          style={[THEME_UI.outlineBtn, styles.editBtn]}
          onPress={() => setModalVisible(true)}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <Ionicons name="create-outline" size={16} color={THEME.brand} />
          <Text style={THEME_UI.outlineBtnText}>Edit Profile</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Edit Profile drawer */}
      <SlideUpModal visible={modalVisible} onClose={() => setModalVisible(false)} contentStyle={styles.bottomSheet}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>Edit Profile</Text>
          <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeBtn} hitSlop={8} accessibilityLabel="Close Drawer">
            <Ionicons name="close" size={20} color={CART_INK.primary} />
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={styles.sheetScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          <View style={styles.inputRow}>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.inputLabel}>First Name</Text>
              <TextInput
                style={styles.input}
                value={formData.firstName}
                onChangeText={(val) => handleInputChange("firstName", val)}
                placeholder="First Name"
                placeholderTextColor={THEME.placeholder}
              />
            </View>

            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.inputLabel}>Last Name</Text>
              <TextInput
                style={styles.input}
                value={formData.lastName}
                onChangeText={(val) => handleInputChange("lastName", val)}
                placeholder="Last Name"
                placeholderTextColor={THEME.placeholder}
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Email Address</Text>
            <TextInput
              style={styles.input}
              value={formData.email}
              onChangeText={(val) => handleInputChange("email", val)}
              placeholder="Email Address"
              placeholderTextColor={THEME.placeholder}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Date of Birth</Text>
            <DateField
              value={milestones.dob}
              onChange={(val) => setMilestones((prev) => ({ ...prev, dob: val }))}
              format="YYYY-MM-DD"
              placeholder="Select your birthday"
              accessibilityLabel="Date of Birth"
              style={styles.dateInput}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Anniversary</Text>
            <DateField
              value={milestones.doa}
              onChange={(val) => setMilestones((prev) => ({ ...prev, doa: val }))}
              format="YYYY-MM-DD"
              placeholder="Select your anniversary"
              accessibilityLabel="Anniversary"
              style={styles.dateInput}
            />
            <Text style={styles.inputHint}>Add your anniversary to earn 100 Lucira Coins.</Text>
          </View>

          <TouchableOpacity
            style={[styles.saveBtn, (saving || savingMilestones) && styles.saveBtnDisabled]}
            onPress={handleUnifiedSave}
            disabled={saving || savingMilestones}
            activeOpacity={0.85}
          >
            {(saving || savingMilestones) ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveBtnText}>Save Changes</Text>
            )}
          </TouchableOpacity>

        </ScrollView>
      </SlideUpModal>

      {/* Milestones info drawer */}
      <SlideUpModal visible={infoModalVisible} onClose={() => setInfoModalVisible(false)} contentStyle={styles.infoBottomSheet}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>Why add Milestones?</Text>
          <TouchableOpacity onPress={() => setInfoModalVisible(false)} style={styles.closeBtn} hitSlop={8} accessibilityLabel="Close Drawer">
            <Ionicons name="close" size={20} color={CART_INK.primary} />
          </TouchableOpacity>
        </View>
        <View style={styles.infoBody}>
          <View style={styles.infoHighlight}>
            <View style={styles.infoCoin}>
              <Ionicons name="gift-outline" size={20} color={THEME.gold} />
            </View>
            <Text style={styles.infoHighlightText}>
              One-time <Text style={styles.infoStrongBrand}>100 Lucira Coins</Text> bonus for adding your anniversary
            </Text>
          </View>
          <Text style={styles.infoText}>
            Share your <Text style={styles.infoStrong}>Date of Birth</Text> and <Text style={styles.infoStrong}>Anniversary</Text> to unlock timely birthday & anniversary surprises. Adding your anniversary earns you a one-time <Text style={styles.infoStrongBrand}>100 Lucira Coins</Text> bonus.
          </Text>
          <Text style={styles.infoNote}>
            Milestones save to your account, not your public profile.
          </Text>

          <TouchableOpacity
            style={styles.saveBtn}
            activeOpacity={0.85}
            onPress={() => {
              setInfoModalVisible(false);
              setTimeout(() => setModalVisible(true), 300);
            }}
          >
            <Text style={styles.saveBtnText}>Update Now</Text>
          </TouchableOpacity>
        </View>
      </SlideUpModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.pageBg },

  /* Brand header — page curves upward over it (matching Profile / Rewards) */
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
  avatarSection: { alignItems: "center", marginTop: 16 },
  avatarCircle: {
    width: 96, height: 96, borderRadius: 48,
    backgroundColor: "#FFFFFF",
    borderWidth: 3, borderColor: "rgba(255,255,255,0.35)",
    justifyContent: "center", alignItems: "center",
    marginBottom: 12,
  },
  avatarImage: { width: "100%", height: "100%", borderRadius: 48 },
  avatarInitial: {
    fontFamily: "Figtree",
    fontSize: 40,
    lineHeight: 48,
    fontWeight: "600",
    color: THEME.brand,
    includeFontPadding: false,
  },
  avatarOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(255,255,255,0.6)",
    borderRadius: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  cameraBadge: {
    position: "absolute", bottom: 0, right: 0,
    backgroundColor: "#FFFFFF",
    width: 30, height: 30, borderRadius: 15,
    borderWidth: 2, borderColor: THEME.brand,
    justifyContent: "center", alignItems: "center",
  },
  profileNameWhite: { ...CART_TYPE.pageTitle, fontSize: CART_TYPE.pageTitle.fontSize + 2, color: "#FFFFFF", marginBottom: 2 },
  profileDesignation: { ...CART_TYPE.body, color: "rgba(255,255,255,0.8)" },
  statsRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 18,
    marginHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  statColumn: { alignItems: "center", flex: 1 },
  statDivider: { width: 1, height: 32, backgroundColor: "rgba(255,255,255,0.25)" },
  statValue: { ...CART_TYPE.totalLarge, color: "#FFFFFF" },
  statLabel: { ...CART_TYPE.caption, color: "rgba(255,255,255,0.8)", marginTop: 2, textTransform: "uppercase", letterSpacing: 0.8 },

  /* Details */
  listContainer: { padding: 16, paddingTop: 20, paddingBottom: 40 },
  groupLabel: { ...CART_TYPE.overline, color: CART_INK.secondary, marginBottom: 8, marginLeft: 4 },
  detailsCard: { backgroundColor: "#FFFFFF", borderRadius: 16, paddingHorizontal: 14, borderWidth: 1, borderColor: THEME.border },
  listRow: { flexDirection: "row", alignItems: "center", paddingVertical: 13 },
  iconCircle: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: THEME.warmTint,
    justifyContent: "center", alignItems: "center",
    marginRight: 14,
  },
  rowContent: { flex: 1 },
  rowLabel: { ...CART_TYPE.caption, marginBottom: 2 },
  rowValue: { ...CART_TYPE.value },
  rowValueWithIcon: { flexDirection: "row", alignItems: "center" },
  rowValueUnavailable: { ...CART_TYPE.link, fontSize: CART_TYPE.value.fontSize },
  rowDivider: { height: 1, backgroundColor: THEME.border, marginLeft: 52 },
  editBtn: { marginTop: 16 },

  /* Drawers */
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  bottomSheet: {
    ...DRAWER_BACKGROUND_STYLE,
    backgroundColor: "#FFFFFF",
    padding: 0,
    paddingBottom: 0,
    width: "100%",
    maxHeight: "90%",
    overflow: "hidden",
  },
  infoBottomSheet: {
    ...DRAWER_BACKGROUND_STYLE,
    padding: 0,
    paddingBottom: 0,
    width: "100%",
    maxHeight: "90%",
    overflow: "hidden",
  },
  sheetHeader: { ...DRAWER_HEADER_STYLE, marginBottom: 0 },
  sheetTitle: DRAWER_TITLE_STYLE,
  closeBtn: DRAWER_CLOSE_STYLE,
  sheetScroll: { padding: 16, paddingBottom: 32, backgroundColor: "#FFFFFF" },
  inputRow: { flexDirection: "row", gap: 12 },
  inputGroup: { marginBottom: 14 },
  inputLabel: { ...THEME_UI.fieldLabel },
  input: { ...THEME_UI.input, borderWidth: 0, backgroundColor: "#FAFAFA" },
  dateInput: { borderWidth: 0, backgroundColor: "#FAFAFA" },
  inputHint: { ...CART_TYPE.caption, marginTop: 6, color: CART_INK.warning },
  saveBtn: { ...THEME_UI.primaryBtn, marginTop: 8 },
  saveBtnDisabled: { opacity: 0.45 },
  saveBtnText: { ...THEME_UI.primaryBtnText },

  infoBody: { padding: 16, paddingBottom: 32 },
  infoHighlight: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: THEME.goldSoft,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  infoCoin: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: "#FFFFFF",
    justifyContent: "center", alignItems: "center",
  },
  infoHighlightText: { ...CART_TYPE.body, flex: 1, color: CART_INK.primary },
  infoText: { ...CART_TYPE.body, lineHeight: CART_TYPE.body.lineHeight + 3 },
  infoStrong: { fontWeight: "600", color: CART_INK.primary },
  infoStrongBrand: { fontWeight: "600", color: THEME.brand },
  infoNote: { ...CART_TYPE.caption, marginTop: 12, marginBottom: 8 },
});
