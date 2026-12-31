import React, {
  forwardRef,
  useImperativeHandle,
  useState,
  useMemo,
  useRef,
  useEffect,
  useCallback,
} from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  TextInput,
  ActivityIndicator,
  Keyboard,
  Linking,
  Pressable,
} from "react-native";
import {
  BottomSheetModal,
  BottomSheetBackdrop,
  BottomSheetScrollView,
  BottomSheetTextInput,
} from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSelector } from "react-redux";
import { checkPincodeApi, fetchStoresApi } from "@/lib/api";
import { trackContactUsClicked } from "@/lib/analytics";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_BACKGROUND_STYLE,
  DRAWER_WRAPPER_STYLE,
} from "@/constants/drawerStyles";

const SheetTextInput = Platform.OS === "web" ? TextInput : BottomSheetTextInput;

// Curated popular hub suggestions for location search
const POPULAR_LOCATION_SUGGESTIONS = [
  { pincode: "401105", area: "Sunrise Apartments, Ghodbunder Road", city: "Thane", state: "Maharashtra", days: "24 hrs" },
  { pincode: "400604", area: "Lotus Business Park, Wagle Estate", city: "Thane", state: "Maharashtra", days: "24 hrs" },
  { pincode: "401107", area: "Shanti Niwas, Mira Road East", city: "Thane", state: "Maharashtra", days: "24 hrs" },
  { pincode: "400050", area: "Linking Road, Bandra West", city: "Mumbai", state: "Maharashtra", days: "24 hrs" },
  { pincode: "400066", area: "Borivali East", city: "Mumbai", state: "Maharashtra", days: "24 hrs" },
  { pincode: "400001", area: "Fort, Colaba", city: "Mumbai", state: "Maharashtra", days: "24 hrs" },
  { pincode: "400095", area: "Charkop, Kandivali West", city: "Mumbai", state: "Maharashtra", days: "24 hrs" },
  { pincode: "110001", area: "Connaught Place", city: "New Delhi", state: "Delhi", days: "24-48 hrs" },
  { pincode: "560001", area: "MG Road, Brigade Road", city: "Bengaluru", state: "Karnataka", days: "24-48 hrs" },
];

const isHeadOfficeOrDivinecarat = (store) => {
  if (!store) return false;
  const combined = `${store.name || ""} ${store.title || ""} ${store.city || ""} ${store.address || ""} ${store.address1 || ""}`.toLowerCase();
  return (
    combined.includes("divinecarat") ||
    combined.includes("head office") ||
    combined.includes("dlh park") ||
    combined.includes("1402")
  );
};

const FALLBACK_STORES = [
  {
    id: "store_borivali",
    name: "Borivali Store",
    city: "Borivali",
    address: "Sky City Mall, S-40, 2nd Floor, Western Express Hwy, Borivali East, Mumbai - 400066",
    pincode: "400066",
    phone: "+918433667238",
    latitude: 19.2226574,
    longitude: 72.8617494,
    mapLink: "https://maps.google.com/?q=Borivali+Lucira+Store",
    timings: "10:30 AM – 9:30 PM",
  },
  {
    id: "store_chembur",
    name: "Chembur Store",
    city: "Chembur",
    address: "Shop No. 3 Ground Floor, 487, Geraldine CHS LTD, Central Ave Rd, Chembur, Mumbai - 400071",
    pincode: "400071",
    phone: "+919004402038",
    latitude: 19.05762,
    longitude: 72.9007,
    mapLink: "https://maps.google.com/?q=Chembur+Lucira+Store",
    timings: "10:30 AM – 10:00 PM",
  },
  {
    id: "store_pune",
    name: "Pune Store",
    city: "Pune",
    address: "Shop 3,4, Balgandharv Chowk, Sai Square, JM Road, Pune - 411005",
    pincode: "411005",
    phone: "+918433667236",
    latitude: 18.5233,
    longitude: 73.8478,
    mapLink: "https://maps.google.com/?q=Lucira+Jewelry+Pune",
    timings: "10:30 AM – 9:30 PM",
  },
  {
    id: "store_noida",
    name: "Noida Store",
    city: "Noida",
    address: "SCO-17, Wave One Courtyard, Sector 18, Noida, Uttar Pradesh - 201301",
    pincode: "201301",
    phone: "+918657392887",
    latitude: 28.5708,
    longitude: 77.3271,
    mapLink: "https://maps.google.com/?q=Lucira+Jewelry+Noida",
    timings: "10:30 AM – 9:30 PM",
  },
];

const INK = "#270F05";
const INK_MUTED = "#6A5553";
const BORDER = "#E7DFDC";
const PRIMARY = "#5A413F";

const RECENT_PINCODES_KEY = "@recent_pincodes";
const MAX_RECENT_PINCODES = 3;

function calculateDistance(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371; // Radius of earth in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const getStoreDisplayName = (store) => {
  if (!store) return "";
  let name = store.name || store.title || "Store";
  name = name.replace(/lucira\s+store/i, "Store").replace(/lucira/i, "").trim();
  if (!name.toLowerCase().includes("store")) {
    name += " Store";
  }
  return name;
};

const getStoreSubtitle = (store) => {
  if (!store?.city) return "";
  return String(store.city).trim();
};

const formatTimings = (store) => {
  if (store.timings) return store.timings;
  const hours = store.storeHours?.weekday || store.storeHours;
  if (!hours?.open || !hours?.close) return "10:30 AM – 9:30 PM";
  const formatTime = (t) => {
    if (!t) return "";
    let [h, m] = t.split(":").map(Number);
    const ampm = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return `${h}:${m.toString().padStart(2, "0")} ${ampm}`;
  };
  return `${formatTime(hours.open)} – ${formatTime(hours.close)}`;
};

export const DeliveryLocationSheet = forwardRef(({ onLocationSelect, initialPincode = "", initialCity = "" }, ref) => {
  const insets = useSafeAreaInsets();
  const sheetRef = useRef(null);
  const snapPoints = useMemo(() => ["88%"], []);
  const keyboardHeight = useKeyboardHeight();

  const [pincodeInput, setPincodeInput] = useState(initialPincode || "");
  const [deliveryCity, setDeliveryCity] = useState(initialCity || "");
  const [isPincodeFocused, setIsPincodeFocused] = useState(false);
  const [recentPincodes, setRecentPincodes] = useState([]);
  const [allStores, setAllStores] = useState(FALLBACK_STORES);
  const [selectedStoreId, setSelectedStoreId] = useState(null);
  const [activeCoords, setActiveCoords] = useState(null);

  const [isCheckingPincode, setIsCheckingPincode] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  // Load stores from API on mount
  useEffect(() => {
    fetchStoresApi()
      .then((data) => {
        if (data && Array.isArray(data.stores) && data.stores.length > 0) {
          const filtered = data.stores.filter((s) => !isHeadOfficeOrDivinecarat(s));
          setAllStores(filtered);
        }
      })
      .catch((e) => console.log("DeliveryLocationSheet: Error fetching stores", e));
  }, []);

  // Load saved pincode & coords
  useEffect(() => {
    loadSavedData();
  }, [initialPincode, initialCity]);

  const loadSavedData = async () => {
    try {
      const savedPin = await AsyncStorage.getItem("@user_pincode");
      const savedCity = await AsyncStorage.getItem("@user_delivery_city");
      const recentRaw = await AsyncStorage.getItem(RECENT_PINCODES_KEY);

      const effectivePin = initialPincode || savedPin || "";
      const effectiveCity = initialCity || savedCity || "";

      setPincodeInput(effectivePin);
      setDeliveryCity(effectiveCity);

      if (effectivePin && effectivePin.length === 6) {
        lookupCoordsForPincode(effectivePin);
      } else {
        setActiveCoords(null);
      }

      let recentList = [];
      try {
        const parsed = recentRaw ? JSON.parse(recentRaw) : [];
        if (Array.isArray(parsed)) recentList = parsed.filter((r) => r?.pincode);
      } catch (e) {}
      setRecentPincodes(recentList.slice(0, MAX_RECENT_PINCODES));
    } catch (e) {
      console.log("Error loading saved location data:", e);
    }
  };

  const lookupCoordsForPincode = async (pin) => {
    try {
      const localMatch = POPULAR_LOCATION_SUGGESTIONS.find((s) => s.pincode === pin);
      if (localMatch?.city) {
        setDeliveryCity(localMatch.city);
      }
      const res = await checkPincodeApi(pin);
      if (res?.success && Array.isArray(res.pincodes) && res.pincodes.length > 0) {
        const p = res.pincodes[0];
        if (p.latitude && p.longitude) {
          setActiveCoords({ lat: parseFloat(p.latitude), lng: parseFloat(p.longitude) });
        }
        if (p.city && p.city !== "null" && p.city !== "India") {
          setDeliveryCity(p.city);
        }
      }
    } catch (e) {}
  };

  const handleClearPincode = async () => {
    setPincodeInput("");
    setDeliveryCity("");
    setActiveCoords(null);
    setStatusMsg("");
    try {
      await AsyncStorage.removeItem("@user_pincode");
      await AsyncStorage.removeItem("@user_delivery_city");
      await AsyncStorage.removeItem("@user_location_details");
    } catch (e) {}
    if (onLocationSelect) {
      onLocationSelect({
        pincode: "",
        city: "",
        store: null,
      });
    }
  };

  const handleClearRecent = async () => {
    setRecentPincodes([]);
    try {
      await AsyncStorage.removeItem(RECENT_PINCODES_KEY);
    } catch (e) {}
  };

  // Compute stores sorted by distance from current pincode / GPS
  const sortedStores = useMemo(() => {
    const list = allStores
      .filter((s) => !isHeadOfficeOrDivinecarat(s))
      .map((s) => {
        let distance = null;
      if (activeCoords?.lat && activeCoords?.lng && s.latitude && s.longitude) {
        distance = calculateDistance(
          activeCoords.lat,
          activeCoords.lng,
          parseFloat(s.latitude),
          parseFloat(s.longitude)
        );
      }
      return { ...s, distance };
    });

    list.sort((a, b) => {
      if (a.distance !== null && b.distance !== null) return a.distance - b.distance;
      if (a.distance !== null) return -1;
      if (b.distance !== null) return 1;
      return 0;
    });

    return list;
  }, [allStores, activeCoords]);

  // Default selected store to nearest store
  useEffect(() => {
    if (sortedStores.length > 0 && !selectedStoreId) {
      setSelectedStoreId(sortedStores[0].id || sortedStores[0]._id || "store_0");
    }
  }, [sortedStores, selectedStoreId]);

  useImperativeHandle(ref, () => ({
    async present() {
      try {
        const savedPin = await AsyncStorage.getItem("@user_pincode");
        const savedCity = await AsyncStorage.getItem("@user_delivery_city");
        const currentPin = initialPincode || savedPin || "";
        const currentCity = initialCity || savedCity || "";
        setPincodeInput(currentPin);
        setDeliveryCity(currentCity);
        setStatusMsg("");
        if (currentPin && currentPin.length === 6) {
          lookupCoordsForPincode(currentPin);
        } else {
          setActiveCoords(null);
        }
      } catch (e) {}
      sheetRef.current?.present();
    },
    dismiss() {
      sheetRef.current?.dismiss();
    },
  }));

  const renderBackdrop = useCallback(
    (props) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="close"
        opacity={0.45}
        style={[props.style, DRAWER_BACKDROP_STYLE]}
      />
    ),
    []
  );

  const rememberPincode = async (pincode, city) => {
    if (!pincode) return;
    const next = [
      { pincode, city: city || "" },
      ...recentPincodes.filter((r) => r.pincode !== pincode),
    ].slice(0, MAX_RECENT_PINCODES);
    setRecentPincodes(next);
    try {
      await AsyncStorage.setItem(RECENT_PINCODES_KEY, JSON.stringify(next));
    } catch (e) {}
  };

  const handleCheckPincode = async (pinOverride) => {
    const pin = (typeof pinOverride === "string" ? pinOverride : pincodeInput || "").trim();
    if (pin.length !== 6 || !/^\d{6}$/.test(pin)) {
      setStatusMsg("Please enter a valid 6-digit pincode");
      return;
    }

    Keyboard.dismiss();
    setIsCheckingPincode(true);
    setStatusMsg("");

    try {
      let city = "";
      const localMatch = POPULAR_LOCATION_SUGGESTIONS.find((s) => s.pincode === pin);
      if (localMatch) {
        city = localMatch.city;
      }

      try {
        const res = await checkPincodeApi(pin);
        if (res?.success && Array.isArray(res.pincodes) && res.pincodes.length > 0) {
          const p = res.pincodes[0];
          if (p.city && p.city !== "null" && p.city !== "India") {
            city = p.city;
          }
          if (p.latitude && p.longitude) {
            setActiveCoords({ lat: parseFloat(p.latitude), lng: parseFloat(p.longitude) });
          }
        }
      } catch (e) {}

      setPincodeInput(pin);
      setDeliveryCity(city);

      await AsyncStorage.setItem("@user_pincode", pin);
      if (city) await AsyncStorage.setItem("@user_delivery_city", city);
      await rememberPincode(pin, city);

      const chosenStore = sortedStores.find(
        (s) => s.id === selectedStoreId || s._id === selectedStoreId
      ) || sortedStores[0];

      if (onLocationSelect) {
        onLocationSelect({
          pincode: pin,
          city,
          store: chosenStore,
        });
      }

      sheetRef.current?.dismiss();
    } catch (err) {
      console.log("Check pincode error:", err);
      setStatusMsg("Error verifying pincode. Please try again.");
    } finally {
      setIsCheckingPincode(false);
    }
  };

  const handleUseCurrentLocation = async () => {
    Keyboard.dismiss();
    setIsLocating(true);
    setStatusMsg("");

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setStatusMsg("Location permission denied. Please enter pincode.");
        setIsLocating(false);
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      if (!position?.coords) throw new Error("Unable to retrieve coordinates");

      setActiveCoords({
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      });

      const geocode = await Location.reverseGeocodeAsync({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });

      if (geocode && geocode.length > 0) {
        const place = geocode[0];
        const pin = place.postalCode || "";
        const city = place.city || place.subregion || place.district || "";

        if (pin && pin.length === 6) {
          setPincodeInput(pin);
          setDeliveryCity(city);

          await AsyncStorage.setItem("@user_pincode", pin);
          if (city) await AsyncStorage.setItem("@user_delivery_city", city);
          await rememberPincode(pin, city);

          const chosenStore = sortedStores[0];

          if (onLocationSelect) {
            onLocationSelect({
              pincode: pin,
              city,
              store: chosenStore,
            });
          }

          sheetRef.current?.dismiss();
        } else {
          setStatusMsg("Could not detect pincode. Please enter manually.");
        }
      } else {
        setStatusMsg("Could not detect address. Enter manually.");
      }
    } catch (err) {
      console.log("GPS Location error:", err);
      setStatusMsg("Error detecting location. Please enter pincode.");
    } finally {
      setIsLocating(false);
    }
  };

  return (
    <BottomSheetModal
      ref={sheetRef}
      index={0}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      enablePanDownToClose
      enableContentPanningGesture={false}
      backdropComponent={renderBackdrop}
      containerStyle={DRAWER_CONTAINER_STYLE}
      backgroundStyle={styles.sheetBackground}
      handleComponent={null}
      keyboardBehavior={Platform.OS === "web" ? "none" : "interactive"}
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
    >
      <View style={styles.sheetContainer}>
        {/* Header */}
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>Where should we deliver?</Text>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => sheetRef.current?.dismiss()}
            hitSlop={8}
            activeOpacity={0.7}
          >
            <Ionicons name="close" size={20} color={INK} />
          </TouchableOpacity>
        </View>

        <BottomSheetScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(28, insets.bottom + 16) + (Platform.OS === "android" ? keyboardHeight : 0) },
          ]}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled={true}
          showsVerticalScrollIndicator={false}
        >
          {/* Use my current location */}
          <TouchableOpacity
            style={styles.locationBtn}
            onPress={handleUseCurrentLocation}
            activeOpacity={0.8}
            disabled={isLocating}
          >
            {isLocating ? (
              <ActivityIndicator size="small" color={PRIMARY} />
            ) : (
              <Ionicons name="navigate-outline" size={17} color={PRIMARY} />
            )}
            <Text style={styles.locationBtnText}>
              {isLocating ? "Detecting location..." : "Use my current location"}
            </Text>
          </TouchableOpacity>

          {/* Divider */}
          <View style={styles.orDivider}>
            <View style={styles.orLine} />
            <Text style={styles.orText}>or enter pincode</Text>
            <View style={styles.orLine} />
          </View>

          {/* Pincode Input */}
          <View style={styles.fieldLabelRow}>
            <Text style={styles.fieldLabel}>Pincode</Text>
            {deliveryCity ? (
              <View style={styles.detectedCityBadge}>
                <Ionicons name="location-sharp" size={11} color="#15803D" />
                <Text style={styles.detectedCityText}>{deliveryCity}</Text>
              </View>
            ) : null}
          </View>

          <View
            style={[
              styles.pincodeInputBox,
              isPincodeFocused && styles.pincodeInputBoxFocused,
              Boolean(statusMsg) && styles.pincodeInputBoxError,
            ]}
          >
            <Ionicons
              name="location-outline"
              size={19}
              color={isPincodeFocused ? PRIMARY : "#8C7F7C"}
              style={styles.pincodeLeadingIcon}
            />
            <SheetTextInput
              style={[
                styles.pincodeTextInput,
                { letterSpacing: pincodeInput ? 2 : 0 },
              ]}
              value={pincodeInput}
              onChangeText={(text) => {
                const cleaned = text.replace(/\D/g, "");
                setPincodeInput(cleaned);
                if (cleaned.length === 6) {
                  lookupCoordsForPincode(cleaned);
                } else {
                  if (deliveryCity) setDeliveryCity("");
                  if (activeCoords) setActiveCoords(null);
                  if (cleaned.length === 0) {
                    handleClearPincode();
                  }
                }
                if (statusMsg) setStatusMsg("");
              }}
              onFocus={() => setIsPincodeFocused(true)}
              onBlur={() => setIsPincodeFocused(false)}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="Enter 6-digit pincode"
              placeholderTextColor="#A8999A"
              returnKeyType="done"
              onSubmitEditing={() => handleCheckPincode()}
            />

            {pincodeInput.length > 0 && !isCheckingPincode && (
              <TouchableOpacity
                style={styles.clearBtn}
                onPress={handleClearPincode}
                hitSlop={8}
                activeOpacity={0.7}
              >
                <Ionicons name="close-circle" size={18} color="#C4B8B4" />
              </TouchableOpacity>
            )}

            {pincodeInput.length === 6 && (
              <TouchableOpacity
                style={styles.inlineCheckBtn}
                onPress={() => handleCheckPincode()}
                disabled={isCheckingPincode}
                activeOpacity={0.8}
              >
                {isCheckingPincode ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text
                    numberOfLines={1}
                    textBreakStrategy="simple"
                    style={styles.inlineCheckBtnText}
                  >
                    CHECK PINCODE
                  </Text>
                )}
              </TouchableOpacity>
            )}
          </View>

          {statusMsg ? (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle-outline" size={13} color="#B42318" />
              <Text style={styles.errorText}>{statusMsg}</Text>
            </View>
          ) : null}

          {/* Recent pincodes */}
          {recentPincodes.length > 0 && (
            <>
              <View style={styles.recentHeaderRow}>
                <Text style={styles.fieldLabel}>Recent</Text>
                <TouchableOpacity
                  onPress={handleClearRecent}
                  hitSlop={8}
                  activeOpacity={0.7}
                >
                  <Text style={styles.clearRecentText}>Clear</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.chipRow}>
                {recentPincodes.map((item) => (
                  <TouchableOpacity
                    key={item.pincode}
                    style={styles.chip}
                    onPress={() => handleCheckPincode(item.pincode)}
                    activeOpacity={0.75}
                    disabled={isCheckingPincode}
                  >
                    <Ionicons name="time-outline" size={13} color="#8C7F7C" />
                    <Text style={styles.chipText} numberOfLines={1}>
                      {item.city ? `${item.pincode} · ${item.city}` : item.pincode}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          {/* NEARBY STORES SECTION (Replaces Saved Addresses) */}
          <View style={styles.storesHeaderRow}>
            <Text style={[styles.fieldLabel, { marginBottom: 0 }]}>Nearby stores</Text>
            {sortedStores.length > 0 && (
              <Text style={styles.storeCountText}>{sortedStores.length} stores available</Text>
            )}
          </View>

          <View style={styles.storeList}>
            {sortedStores.map((store, idx) => {
              const storeId = store.id || store._id || `store_${idx}`;
              const isSelected = storeId === selectedStoreId;
              const isNearest = idx === 0 && store.distance !== null;

              return (
                <TouchableOpacity
                  key={String(storeId)}
                  style={[
                    styles.storeCard,
                    isSelected ? styles.storeCardSelected : styles.storeCardUnselected,
                  ]}
                  onPress={() => setSelectedStoreId(storeId)}
                  activeOpacity={0.88}
                >
                  {/* Top: Name + Subtitle + Distance Badge */}
                  <View style={styles.storeCardTop}>
                    <View style={styles.storeNameCol}>
                      <Text style={styles.storeNameText} numberOfLines={1}>
                        {getStoreDisplayName(store)}
                      </Text>
                      {getStoreSubtitle(store) ? (
                        <Text style={styles.storeCityText} numberOfLines={1}>
                          {getStoreSubtitle(store)}
                        </Text>
                      ) : null}
                    </View>

                    {store.distance !== null && store.distance !== undefined ? (
                      <View style={isNearest ? styles.distanceBadgeNearest : styles.distanceBadge}>
                        <Text style={isNearest ? styles.distanceBadgeTextNearest : styles.distanceBadgeText}>
                          {isNearest ? `Nearest · ${store.distance.toFixed(1)} km` : `${store.distance.toFixed(1)} km`}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Address */}
                  <Text style={styles.storeAddressText} numberOfLines={2}>
                    {store.address || [store.address1, store.address2, store.city].filter(Boolean).join(", ")}
                  </Text>

                  {/* Bottom Row: Timings & Actions */}
                  <View style={styles.storeBottomRow}>
                    <View style={styles.timingRow}>
                      <View style={styles.openDot} />
                      <Text style={styles.timingText} numberOfLines={1}>
                        {formatTimings(store)}
                      </Text>
                    </View>

                    <View style={styles.storeActionsRow}>
                      {store.mapLink ? (
                        <TouchableOpacity
                          style={styles.storeActionBtn}
                          onPress={(e) => {
                            e?.stopPropagation?.();
                            Linking.openURL(store.mapLink).catch(() => {});
                          }}
                          hitSlop={6}
                          activeOpacity={0.75}
                        >
                          <Ionicons name="navigate-outline" size={12} color="#5A413F" />
                          <Text style={styles.storeActionBtnText}>Directions</Text>
                        </TouchableOpacity>
                      ) : null}
                      {store.phone ? (
                        <TouchableOpacity
                          style={styles.storeActionBtn}
                          onPress={(e) => {
                            e?.stopPropagation?.();
                            trackContactUsClicked("Call");
                            Linking.openURL(store.callLink || `tel:${store.phone}`).catch(() => {});
                          }}
                          hitSlop={6}
                          activeOpacity={0.75}
                        >
                          <Ionicons name="call-outline" size={12} color="#5A413F" />
                          <Text style={styles.storeActionBtnText}>Call</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </BottomSheetScrollView>
      </View>
    </BottomSheetModal>
  );
});

DeliveryLocationSheet.displayName = "DeliveryLocationSheet";

const styles = StyleSheet.create({
  sheetBackground: {
    ...DRAWER_BACKGROUND_STYLE,
    backgroundColor: "#FAFAFA",
  },
  sheetContainer: DRAWER_WRAPPER_STYLE,
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 15,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EFEFEF",
  },
  headerTitle: {
    flex: 1,
    marginRight: 12,
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "600",
    color: INK,
    letterSpacing: -0.2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F4F2F0",
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
    backgroundColor: "#FAFAFA",
  },

  /* Use my current location */
  locationBtn: {
    height: 50,
    borderRadius: 14,
    borderWidth: 0,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  locationBtnText: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 14,
    fontWeight: "600",
    color: INK,
  },

  /* "or enter pincode" */
  orDivider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 14,
    gap: 12,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#EFE8E5",
  },
  orText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "400",
    color: "#8C7F7C",
  },

  /* Labels, pincode field */
  fieldLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  fieldLabel: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: "600",
    color: INK,
  },
  detectedCityBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#ECFDF3",
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 10,
  },
  detectedCityText: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "600",
    color: "#15803D",
  },
  sectionGap: {
    marginTop: 20,
  },
  pincodeInputBox: {
    height: 50,
    borderRadius: 14,
    borderWidth: 0,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 14,
    paddingRight: 8,
    overflow: "hidden",
  },
  pincodeInputBoxFocused: {
    borderColor: PRIMARY,
    borderWidth: 1.4,
    backgroundColor: "#FFFFFF",
  },
  pincodeInputBoxError: {
    borderWidth: 1.4,
    borderColor: "#F04438",
  },
  pincodeLeadingIcon: {
    marginRight: 8,
    flexShrink: 0,
  },
  pincodeTextInput: {
    flex: 1,
    minWidth: 0,
    height: "100%",
    fontFamily: "Figtree",
    fontSize: 15,
    fontWeight: "500",
    color: INK,
    paddingVertical: 0,
    paddingHorizontal: 0,
    marginHorizontal: 0,
    includeFontPadding: false,
    ...Platform.select({
      web: {
        outlineStyle: "none",
        minWidth: 0,
      },
    }),
  },
  clearBtn: {
    padding: 6,
    marginRight: 4,
    flexShrink: 0,
  },
  inlineCheckBtn: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: PRIMARY,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  inlineCheckBtnText: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "700",
    letterSpacing: 0.5,
    color: "#FFFFFF",
    paddingHorizontal: 2,
    includeFontPadding: false,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
    marginLeft: 2,
  },
  errorText: {
    fontFamily: "Figtree",
    fontSize: 12,
    color: "#B42318",
    fontWeight: "500",
  },

  /* Recent chips */
  recentHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 20,
    marginBottom: 10,
  },
  clearRecentText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "500",
    color: "#8C7F7C",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 4,
  },
  chip: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 0,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  chipText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "500",
    color: INK,
  },

  /* Nearby Stores */
  storesHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 22,
    marginBottom: 12,
  },
  storeCountText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    color: "#8C7F7C",
    fontWeight: "400",
  },
  storeList: {
    gap: 12,
    marginBottom: 4,
  },
  storeCard: {
    borderRadius: 16,
    padding: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 0,
  },
  storeCardSelected: {
    borderWidth: 1.4,
    borderColor: PRIMARY,
    backgroundColor: "#FFFFFF",
  },
  storeCardUnselected: {
    borderWidth: 0,
  },
  storeCardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  storeNameCol: {
    flex: 1,
  },
  storeNameText: {
    fontFamily: "Figtree",
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "600",
    color: INK,
    letterSpacing: -0.1,
  },
  storeCityText: {
    fontFamily: "Figtree",
    fontSize: 12,
    lineHeight: 16,
    color: "#71717A",
    fontWeight: "400",
    marginTop: 2,
  },
  distanceBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 12,
    backgroundColor: "#F5EFEB",
  },
  distanceBadgeNearest: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 12,
    backgroundColor: "#ECFDF3",
  },
  distanceBadgeText: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
    color: "#5A413F",
    includeFontPadding: false,
  },
  distanceBadgeTextNearest: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
    color: "#15803D",
    includeFontPadding: false,
  },
  storeAddressText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: "400",
    color: "#71717A",
    marginTop: 6,
    marginBottom: 12,
  },
  storeBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F2ECE8",
    gap: 8,
  },
  timingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
    marginRight: 6,
  },
  openDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#16A34A",
  },
  timingText: {
    fontFamily: "Figtree",
    fontSize: 12,
    color: "#5A413F",
    fontWeight: "500",
  },
  storeActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  storeActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: "#F5F3F1",
    borderWidth: 0,
  },
  storeActionBtnText: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 12,
    fontWeight: "600",
    color: "#5A413F",
  },
});

export default DeliveryLocationSheet;
