import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Platform, View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
  Linking,
  Pressable,
  StatusBar,
} from "react-native";
import { Image } from "expo-image";
import { getCartItemDispatchText, isCartItemInStock } from "@/lib/dispatch";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, Redirect } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import FontAwesome5 from "@expo/vector-icons/FontAwesome5";
import Feather from "@expo/vector-icons/Feather";
import { useSelector } from "react-redux";
import AppHeader from "@/components/AppHeader";
import CheckoutHeader from "@/components/CheckoutHeader";
import { COLORS } from "@/constants/colors";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import SmoothToggle from "@/components/SmoothToggle";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { calculateCouponDiscount } from "@/lib/coupons";
import { isFreeGiftItem } from "@/lib/freeGifts";
import {
  pushPageView,
  pushPromoClick,
  logAddShippingInfo,
  trackContactUsClicked,
  mapCartLine,
} from "@/lib/analytics";
import { openWhatsApp } from "@/utils/whatsapp";

import {
  fetchCustomerAddresses,
  deleteCustomerAddressApi,
  API_BASE_URL,
} from "@/lib/api";

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";

import AddressFormSheet from "@/components/AddressFormSheet";
import ChangeAddressSheet from "@/components/ChangeAddressSheet";
import StoreSelectionSheet from "@/components/StoreSelectionSheet";
import AddressCard from "@/components/AddressCard";
import { ShippingSkeleton } from "@/components/CheckoutSkeletons";

import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";

const INSURANCE_VARIANT_ID = "gid://shopify/ProductVariant/47709366026458";

const getStoreDisplayName = (store) => {
  if (!store) return "";
  const storeNameMeta = store.metafields?.find(m => m.key === "store_name")?.value;
  let displayName = storeNameMeta || store.name || store.title || 'Store';
  if (!storeNameMeta) {
    const storeNameLower = displayName.toLowerCase();
    const tagMapping = {
      "Malad": ["divinecarat", "malad", "goregaon"],
      "Chembur": ["chembur", "cs1"],
      "Pune": ["pune", "ps1"],
      "Borivali": ["borivali", "bo1"],
      "Noida": ["noida", "nos18"]
    };
    for (const [friendlyName, tags] of Object.entries(tagMapping)) {
      if (tags.some(tag => storeNameLower.includes(tag))) {
        displayName = friendlyName;
        break;
      }
    }
  }

  if (store.city && !displayName.toLowerCase().includes(store.city.toLowerCase())) {
    displayName += `, ${store.city}`;
  }

  return displayName;
};

export default function ShippingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userToken = useSelector((s) => s.auth?.accessToken);
  const user = useSelector((s) => s.auth?.user);
  const isLoggedIn = useSelector((s) => s.auth?.isLoggedIn);
  const cartItems = useSelector((s) => s.cart?.items || []);
  const coupon = useSelector((s) => s.cart?.coupon);
  const nectorPoints = useSelector((s) => s.cart?.nectorPoints);

  const isInsuranceLine = (item) => {
    const vid = String(item?.merchandise?.id || item?.variantId || "").replace(/.*ProductVariant\//i, "").trim();
    return vid === "47709366026458";
  };

  const insuranceItem = useMemo(
    () => cartItems.find((item) => isInsuranceLine(item)),
    [cartItems],
  );

  const freeGiftItem = useMemo(
    () => cartItems.find((item) => isFreeGiftItem(item)),
    [cartItems],
  );

  const freeGiftDisplayTitle = useMemo(() => {
    if (!freeGiftItem) return "Free 100 mg gold coin (1)";
    const raw = String(
      freeGiftItem.title ||
      freeGiftItem.merchandise?.product?.title ||
      freeGiftItem.merchandise?.title ||
      "100 mg gold coin"
    ).trim();
    const titleWithFree = raw.toLowerCase().startsWith("free") ? raw : `Free ${raw}`;
    const qty = Number(freeGiftItem.quantity || freeGiftItem.qty || 1);
    return `${titleWithFree} (${qty})`;
  }, [freeGiftItem]);

  const productItems = useMemo(
    () => cartItems.filter((item) => !isInsuranceLine(item) && !isFreeGiftItem(item)),
    [cartItems],
  );

  const [loading, setLoading] = useState(true);
  // Saved delivery type (ship/pickup) is restored async; hold the skeleton until then
  // so the Delivery view doesn't flash before switching to Pickup.
  const [selectionRestored, setSelectionRestored] = useState(false);
  const [addresses, setAddresses] = useState([]);
  const scrollRef = useRef(null);
  const summaryYRef = useRef(0);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [selectedBillingAddress, setSelectedBillingAddress] = useState(null);
  const [billingSameAsShipping, setBillingSameAsShipping] = useState(true);
  const [showAllAddresses, setShowAllAddresses] = useState(false);
  const [deliveryType, setDeliveryType] = useState("ship");
  const [selectedStore, setSelectedStore] = useState(null);
  const [stores, setStores] = useState([]);
  const [locatingStore, setLocatingStore] = useState(false);

  useEffect(() => {
    pushPageView({
      page_name: "Shipping",
      location_id: "shipping",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  const addressSheetRef = useRef(null);
  const changeSheetRef = useRef(null);
  const billingChangeSheetRef = useRef(null);
  const storeSheetRef = useRef(null);

  const subtotal = useMemo(() => {
    return (cartItems || []).reduce((sum, item) => {
      if (isFreeGiftItem(item)) return sum;
      const price = Number(item?.price || item?.merchandise?.price?.amount || 0);
      const quantity = Number(item?.quantity || 1);
      return sum + price * quantity;
    }, 0);
  }, [cartItems]);

  const insuranceAmount = useMemo(() => {
    if (!insuranceItem) return 0;
    const price = Number(insuranceItem?.price || insuranceItem?.merchandise?.price?.amount || 1);
    return price * Number(insuranceItem?.quantity || 1);
  }, [insuranceItem]);

  const productSubtotal = Math.max(0, subtotal - insuranceAmount);

  const couponDiscount = useMemo(() => {
    if (!coupon) return 0;
    return calculateCouponDiscount(coupon, productItems, productSubtotal);
  }, [coupon, productItems, productSubtotal]);

  const grandTotal = useMemo(() => {
    const pointsDiscount = nectorPoints ? Number(nectorPoints.fiat_value || 0) : 0;
    return Math.max(0, subtotal - couponDiscount - pointsDiscount);
  }, [subtotal, couponDiscount, nectorPoints]);

  // "You will save ₹X on this order" (website rule): compare-at savings + coupon discount.
  const shippingSavings = useMemo(() => {
    const compareSavings = productItems.reduce((sum, item) => {
      const variant = item?.merchandise || item?.variant || {};
      const price = Number(item?.price || variant?.price?.amount || variant?.price || 0);
      const compare = Number(item?.compareAtPrice || item?.comparePrice || variant?.compareAtPrice?.amount || variant?.compareAtPrice || 0);
      const qty = Number(item?.quantity || 1);
      return compare > price ? sum + (compare - price) * qty : sum;
    }, 0);
    return Math.round(compareSavings + couponDiscount);
  }, [productItems, couponDiscount]);

  useEffect(() => {
    loadStores();
    restoreShippingSelection();
  }, []);

  useEffect(() => {
    loadAddresses();
  }, [userToken]);

  const restoreShippingSelection = async () => {
    try {
      const saved = await AsyncStorage.getItem("checkout_shipping_address");
      if (!saved) return; // finally still marks restore as done

      const parsed = JSON.parse(saved);
      if (parsed?.deliveryType) {
        setDeliveryType(parsed.deliveryType);
      }
      if (parsed?.selectedStore) {
        setSelectedStore(parsed.selectedStore);
      }
      if (typeof parsed?.billingSameAsShipping === "boolean") {
        setBillingSameAsShipping(parsed.billingSameAsShipping);
      }
      if (parsed?.billingAddress && !parsed?.billingSameAsShipping) {
        setSelectedBillingAddress(parsed.billingAddress);
      }
    } catch (err) {
      console.log("Restore shipping selection error:", err);
    } finally {
      setSelectionRestored(true);
    }
  };

  const loadStores = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/stores`);
      const data = await res.json();
      const raw = Array.isArray(data?.stores) ? data.stores : [];
      const list = raw.filter(
        (s) =>
          (!s.type || s.type === "store") &&
          (s.status || "open") === "open"
      );
      setStores(list);
      setSelectedStore((current) => current || list[0] || null);
    } catch (err) {
      console.log("Store load error:", err);
    }
  };

  const handleOptimisticUpdate = (payload, editId) => {
    if (editId) {
      setAddresses(prev => prev.map(a => a.id === editId ? { ...a, ...payload } : a));
      if (selectedAddress?.id === editId) {
        setSelectedAddress(prev => ({ ...prev, ...payload }));
      }
    } else {
      const tempId = `temp-${Date.now()}`;
      const newAddr = { ...payload, id: tempId };
      setAddresses(prev => [newAddr, ...prev]);
      setSelectedAddress(newAddr);
    }
  };

  const openContact = async (type) => {
    try {
      const optionLabel = type === "call" ? "Call" : type === "whatsapp" ? "WhatsApp" : "Website";
      trackContactUsClicked(optionLabel);
      if (type === "call") {
        await Linking.openURL("tel:+919004436052");
      } else if (type === "whatsapp") {
        await openWhatsApp("Hi, I want to get more information about Lucira");
      } else {
        await Linking.openURL("https://www.lucirajewelry.com");
      }
    } catch (err) {
      Alert.alert("Error", "Could not open contact option");
    }
  };

  const loadAddresses = async (newAddress = null, showLoading = true) => {
    if (!userToken) {
      setAddresses([]);
      setSelectedAddress(null);
      if (showLoading) setLoading(false);
      return;
    }

    try {
      if (showLoading) setLoading(true);
      const res = await fetchCustomerAddresses(userToken);
      const list = [...(res.addresses || [])].sort(
        (a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)),
      );

      setAddresses(list);
      setSelectedBillingAddress((current) => {
        const savedAddress = list.find((address) => address.id === current?.id);
        const defaultAddress = list.find((address) => address.isDefault);
        return savedAddress || defaultAddress || list[0] || null;
      });

      if (newAddress) {
        const created = list.find((a) => a.id === newAddress.id);
        setSelectedAddress(created || list[0] || null);
      } else {
        setSelectedAddress((current) => {
          if (list.length === 0) return null;

          const savedAddress = list.find((a) => a.id === current?.id);
          const defaultAddress = list.find((a) => a.isDefault);

          return savedAddress || defaultAddress || list[0];
        });
      }
    } catch (err) {
      console.log("Address load error:", err);
      setAddresses([]);
      setSelectedAddress(null);
      Alert.alert(
        "Unable to load addresses",
        err?.message || "Please sign in again and try.",
      );
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  const visibleAddresses = showAllAddresses
    ? addresses
    : selectedAddress
      ? [selectedAddress]
      : addresses.slice(0, 1);
  const displayedBillingAddress = billingSameAsShipping
    ? deliveryType === "ship"
      ? selectedAddress
      : selectedStore
    : selectedBillingAddress;

  const getDispatchText = (item) => getCartItemDispatchText(item);

  const getStoreCoordinates = (store) => ({
    latitude: Number(store?.latitude ?? store?.lat),
    longitude: Number(store?.longitude ?? store?.lng ?? store?.lon),
  });

  const getDistance = (latitude1, longitude1, latitude2, longitude2) => {
    const radius = 6371;
    const toRadians = (value) => (value * Math.PI) / 180;
    const latitudeDelta = toRadians(latitude2 - latitude1);
    const longitudeDelta = toRadians(longitude2 - longitude1);
    const a =
      Math.sin(latitudeDelta / 2) ** 2 +
      Math.cos(toRadians(latitude1)) *
      Math.cos(toRadians(latitude2)) *
      Math.sin(longitudeDelta / 2) ** 2;

    return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const selectNearestStore = async () => {
    if (!stores.length) {
      Alert.alert("No stores available", "Please try again shortly.");
      return;
    }

    try {
      setLocatingStore(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Location permission required",
          "Allow location access to select the nearest pickup store.",
        );
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const storesWithDistance = stores
        .map((store) => {
          const coordinates = getStoreCoordinates(store);
          if (!Number.isFinite(coordinates.latitude) || !Number.isFinite(coordinates.longitude)) {
            return null;
          }
          return {
            ...store,
            distance: getDistance(
              location.coords.latitude,
              location.coords.longitude,
              coordinates.latitude,
              coordinates.longitude,
            ),
          };
        })
        .filter(Boolean)
        .sort((a, b) => a.distance - b.distance);

      if (!storesWithDistance.length) {
        Alert.alert("Location unavailable", "Store coordinates are not available.");
        return;
      }

      setStores(storesWithDistance);
      setSelectedStore(storesWithDistance[0]);
    } catch (error) {
      Alert.alert("Location unavailable", "Unable to get your current location.");
    } finally {
      setLocatingStore(false);
    }
  };



  const AnimatedRadio = ({ selected }) => {
    const scale = useSharedValue(
      selected ? 1 : 0.8
    );

    useEffect(() => {
      scale.value = withTiming(
        selected ? 1 : 0.8,
        { duration: 200 }
      );
    }, [selected]);

    const style = useAnimatedStyle(() => ({
      transform: [{ scale: scale.value }],
    }));

    return (
      <Animated.View style={style}>
        <Ionicons
          name={
            selected
              ? "radio-button-on"
              : "radio-button-off"
          }
          size={22}
          color="#0E6B6B"
        />
      </Animated.View>
    );
  };



  const handleDelete = async (id) => {
    const previousAddresses = [...addresses];
    const previousSelected = selectedAddress;

    const updated = addresses.filter((a) => a.id !== id);
    setAddresses(updated);
    if (selectedAddress?.id === id) {
      setSelectedAddress(updated.length ? updated[0] : null);
    }

    try {
      await deleteCustomerAddressApi(userToken, id);
    } catch (err) {
      Alert.alert("Error", "Failed to delete address");
      setAddresses(previousAddresses);
      setSelectedAddress(previousSelected);
    }
  };

  const handlePayNow = async () => {
    try {
      if (!userToken && !isLoggedIn && !user?.id) {
        Alert.alert("Login Required", "Please sign in to proceed with checkout.");
        router.replace("/checkout/cart");
        return;
      }

      if (deliveryType === "ship" && !selectedAddress) {
        Alert.alert("Error", "Please select a shipping address");
        return;
      }

      if (deliveryType === "pickup" && !selectedStore) {
        Alert.alert("Error", "Please select a pickup location");
        return;
      }

      const pickupAddress = selectedStore
        ? {
          ...selectedStore,
          firstName: selectedStore.firstName || selectedStore.name || "Pickup",
          lastName: selectedStore.lastName || "Store",
          address1: selectedStore.address1 || selectedStore.address || "",
          province: selectedStore.province || selectedStore.state || "",
          country: selectedStore.country || "India",
          zip: selectedStore.zip || selectedStore.pincode || "",
          phone: selectedStore.phone || selectedStore.mobile || user?.phone || "",
        }
        : null;
      // Pickup: the shipping address stays the full store object (the backend reads its
      // store fields to find the pickup location). Billing must name the customer, not the
      // store, so invoices and order lookup carry their name and phone: the customer's
      // details at the store's address, and only the address fields.
      const pickupBillingAddress = pickupAddress
        ? {
          firstName: user?.firstName || user?.first_name || "Customer",
          lastName: user?.lastName || user?.last_name || "",
          email: user?.email || "",
          phone: user?.phone || user?.mobile || pickupAddress.phone || "",
          address1: pickupAddress.address1,
          address2: selectedStore?.address2 || "",
          city: selectedStore?.city || "",
          province: pickupAddress.province,
          country: pickupAddress.country,
          zip: pickupAddress.zip,
        }
        : null;
      const shippingAddress = deliveryType === "ship" ? selectedAddress : pickupAddress;
      const billingAddress =
        deliveryType === "pickup"
          ? pickupBillingAddress
          : billingSameAsShipping
          ? shippingAddress
          : selectedBillingAddress;

      if (deliveryType === "ship" && !billingAddress) {
        Alert.alert("Error", "Please select a billing address");
        return;
      }

      const shippingData = {
        deliveryType,
        selectedAddress: deliveryType === "ship" ? selectedAddress : null,
        selectedStore: deliveryType === "pickup" ? selectedStore : null,
        shippingAddress,
        billingAddress,
        billingSameAsShipping: deliveryType === "pickup" ? true : billingSameAsShipping,
        subtotal,
        productSubtotal,
        insuranceAmount,
        couponDiscount,
        grandTotal,
      };

      await AsyncStorage.setItem(
        "checkout_shipping_address",
        JSON.stringify(shippingData)
      );

      pushPromoClick({
        creative_name: "Shipping Continue To Payment",
        promo_id: "continue_to_payment",
        promo_name: "Continue To Payment",
        location_id: "shipping",
        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
      });

      const normalizedItems = (cartItems || [])
        .filter((line) => !isInsuranceLine(line))
        .map(mapCartLine);

      logAddShippingInfo({
        shippingTier: deliveryType === "pickup" ? "Store Pickup" : "Standard Delivery",
        totalAmount: grandTotal,
        items: normalizedItems,
        coupon: coupon?.code || "",
        currency: "INR",
        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
      });

      router.push("/checkout/payment");
    } catch (err) {
      Alert.alert("Error", "Failed to proceed to payment");
    }
  };

  // Route Guard: Prevent unauthenticated users from accessing shipping screen
  useEffect(() => {
    if (!userToken && !isLoggedIn && !user?.id) {
      router.replace("/checkout/cart");
    }
  }, [userToken, isLoggedIn, user?.id, router]);

  useEffect(() => {
    if (!loading && productItems.length === 0) {
      router.replace("/checkout/cart");
    }
  }, [loading, productItems.length, router]);

  const hasSession = Boolean((isLoggedIn && userToken) || user?.id);
  if (!hasSession) {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.replace("/checkout/cart");
    }
    return <Redirect href="/checkout/cart" />;
  }

  if (loading || !selectionRestored) {
    return (
      <SafeAreaView edges={["top"]} style={styles.safeArea}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <CheckoutHeader title="Shipping" badgeText="Step 2/3" />
        <ShippingSkeleton insets={insets} />
      </SafeAreaView>
    );
  }

  return (
    <BottomSheetModalProvider>
      <SafeAreaView edges={["top"]} style={styles.safeArea}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <CheckoutHeader
          title="Shipping"
          badgeText="Step 2/3"
        />

        <View style={styles.container}>
          <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* DELIVERY METHOD: label on the page, then folder tabs that form the top edge of
              the panel card below (their touching corners are squared off). The active tab is
              the panel's white; the other tab is grey with its inner bottom corner curving in. */}
          <Text style={styles.deliveryMethodOutsideHeading}>DELIVERY METHOD</Text>
          <View style={styles.deliveryMethodCard}>
            <View style={styles.deliveryBox} accessibilityRole="tablist">
              {["ship", "pickup"].map((type) => (
                <TouchableOpacity
                  key={type}
                  activeOpacity={0.8}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: deliveryType === type }}
                  style={[styles.deliverySlot, deliveryType !== type && styles.deliverySlotInactive]}
                  onPress={() => {
                    setDeliveryType(type);
                    pushPromoClick({
                      creative_name: "Shipping Delivery Method",
                      promo_id: type,
                      promo_name: type === "ship" ? "Delivery" : "Pickup",
                      location_id: "shipping",
                      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                    });
                  }}
                >
                  <View
                    style={[
                      styles.deliveryItem,
                      deliveryType === type ? styles.deliveryActive : styles.deliveryInactive,
                      deliveryType !== type &&
                        (type === "pickup" ? styles.deliveryCurveLeft : styles.deliveryCurveRight),
                    ]}
                  >
                  {type === "ship" ? (
                    <MaterialCommunityIcons
                      name="truck-outline"
                      size={16}
                      color={deliveryType === type ? "#18181B" : "#52525B"}
                    />
                  ) : (
                    <Ionicons
                      name="location-outline"
                      size={16}
                      color={deliveryType === type ? "#18181B" : "#52525B"}
                    />
                  )}
                  <Text
                    style={[
                      styles.deliveryText,
                      deliveryType === type && styles.deliveryTextActive,
                    ]}
                  >
                    {type === "ship" ? "Delivery" : "Pickup"}
                  </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.deliveryPanel}>

          {/* SHIP */}
          {deliveryType === "ship" && (
            <>
              <View style={styles.shippingHeaderRow}>
                <Text style={styles.sectionTitle}>Shipping address</Text>
              </View>

              {selectedAddress ? (
                <View style={styles.addressSummaryWrap}>
                  <AddressCard
                    variant="shipping"
                    name={[selectedAddress.firstName, selectedAddress.lastName].filter(Boolean).join(" ") || "Saved address"}
                    address={selectedAddress}
                    tag={selectedAddress.isDefault ? "Default" : null}
                    extra={
                      !!selectedAddress.gstin && (
                        <Text style={styles.websiteAddressGstin}>GSTIN: {selectedAddress.gstin}</Text>
                      )
                    }
                    action={
                      <TouchableOpacity
                        onPress={() => addressSheetRef.current?.present(selectedAddress)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel="Edit shipping address"
                      >
                        <Feather name="edit-2" size={15} color={CART_INK.brand} />
                      </TouchableOpacity>
                    }
                  />

                  <TouchableOpacity
                    style={styles.storeSwitchRow}
                    onPress={() =>
                      addresses.length > 0
                        ? changeSheetRef.current?.present(addresses)
                        : addressSheetRef.current?.present()
                    }
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel="Change or add shipping address"
                  >
                    <View style={styles.storeSwitchIcon}>
                      <Ionicons name="location-outline" size={18} color="#594340" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.storeSwitchTitle}>Change address</Text>
                      <Text style={styles.storeSwitchSub}>
                        {addresses.length > 1
                          ? `${addresses.length} saved addresses · or add a new one`
                          : "Add a new address"}
                      </Text>
                    </View>
                    <View style={styles.storeSwitchChevron}>
                      <Ionicons name="chevron-forward" size={16} color={CART_INK.tertiary} />
                    </View>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.addressSummaryWrap}>
                  <View style={styles.emptyAddressBox}>
                    <Text style={styles.emptyAddressText}>No saved addresses yet.</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.addAddressBtn}
                    onPress={() => addressSheetRef.current.present()}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="add" size={16} color="#fff" />
                    <Text style={styles.addAddressText}>Add New Address</Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}

          {/* PICKUP */}
          {deliveryType === "pickup" && (
            <>
              <View style={styles.pickupTitleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>Pickup store</Text>
                  {stores.length > 0 && (
                    <Text style={styles.pickupCountText}>
                      {stores.length} {stores.length === 1 ? "store has" : "stores have"} your items · Free pickup
                    </Text>
                  )}
                </View>
                <TouchableOpacity
                  style={styles.countryLocationButton}
                  onPress={selectNearestStore}
                  disabled={locatingStore}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Select nearest store"
                >
                  {locatingStore ? (
                    <ActivityIndicator size="small" color={CART_INK.link} />
                  ) : (
                    <Ionicons name="locate-outline" size={14} color={CART_INK.link} />
                  )}
                  <Text style={styles.countryLocationText}>Nearest store</Text>
                </TouchableOpacity>
              </View>

              {selectedStore ? (
                <View style={styles.addressSummaryWrap}>
                  <AddressCard
                    variant="store"
                    name={getStoreDisplayName(selectedStore)}
                    address={selectedStore}
                    showDirections
                  />

                  {stores.length > 1 && (
                    <TouchableOpacity
                      style={styles.storeSwitchRow}
                      onPress={() => storeSheetRef.current?.present(stores)}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel="Change pickup store"
                    >
                      <View style={styles.storeSwitchIcon}>
                        <Ionicons name="storefront-outline" size={18} color="#594340" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.storeSwitchTitle}>Change pickup store</Text>
                        <Text style={styles.storeSwitchSub}>
                          {stores.length - 1} more {stores.length - 1 === 1 ? "store has" : "stores have"} your items
                        </Text>
                      </View>
                      <View style={styles.storeSwitchChevron}>
                        <Ionicons name="chevron-forward" size={16} color={CART_INK.tertiary} />
                      </View>
                    </TouchableOpacity>
                  )}
                </View>
              ) : (
                <View style={styles.emptyAddressBox}>
                  <Text style={styles.emptyAddressText}>No pickup stores available.</Text>
                </View>
              )}
            </>
          )}

          </View>

          {/* BILLING ADDRESS (NATIVE CARD — Delivery only) */}
          {deliveryType === "ship" && (
            <View style={styles.billingSection}>
              <Pressable
                style={styles.billingToggleRow}
                onPress={() => setBillingSameAsShipping((value) => !value)}
              >
                <Text style={styles.billingToggleLabel}>
                  Billing Address same as Shipping Address
                </Text>
                <SmoothToggle
                  value={billingSameAsShipping}
                  width={44}
                  height={24}
                  padding={4}
                  activeColor="#5A413F"
                  inactiveColor="#E4E4E7"
                />
              </Pressable>

              {!billingSameAsShipping && (
                <View style={{ marginTop: 12 }}>
                  {displayedBillingAddress ? (
                    <View style={styles.addressSummaryWrap}>
                      <AddressCard
                        variant="billing"
                        name={
                          [
                            displayedBillingAddress.firstName || displayedBillingAddress.name,
                            displayedBillingAddress.lastName,
                          ]
                            .filter(Boolean)
                            .join(" ") || "Billing address"
                        }
                        address={{
                          ...displayedBillingAddress,
                          // billing records use address1 OR address; avoid printing both
                          address: displayedBillingAddress.address1 ? undefined : displayedBillingAddress.address,
                          distance: undefined,
                        }}
                      />

                      <TouchableOpacity
                        style={styles.storeSwitchRow}
                        onPress={() =>
                          addresses.length > 0
                            ? billingChangeSheetRef.current?.present(addresses)
                            : addressSheetRef.current?.present()
                        }
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel="Change or add billing address"
                      >
                        <View style={styles.storeSwitchIcon}>
                          <Ionicons name="document-text-outline" size={18} color="#594340" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.storeSwitchTitle}>Change billing address</Text>
                          <Text style={styles.storeSwitchSub}>
                            {addresses.length > 1
                              ? "Pick another saved address or add one"
                              : "Add a different billing address"}
                          </Text>
                        </View>
                        <View style={styles.storeSwitchChevron}>
                          <Ionicons name="chevron-forward" size={16} color={CART_INK.tertiary} />
                        </View>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={styles.addressSummaryWrap}>
                      <View style={styles.emptyAddressBox}>
                        <Text style={styles.emptyAddressText}>No billing address selected.</Text>
                      </View>
                      <TouchableOpacity
                        style={styles.storeSwitchRow}
                        onPress={() =>
                          addresses.length > 0
                            ? billingChangeSheetRef.current?.present(addresses)
                            : addressSheetRef.current?.present()
                        }
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel="Add billing address"
                      >
                        <View style={styles.storeSwitchIcon}>
                          <Ionicons name="add" size={20} color="#594340" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.storeSwitchTitle}>Add billing address</Text>
                          <Text style={styles.storeSwitchSub}>Choose a saved address or add a new one</Text>
                        </View>
                        <View style={styles.storeSwitchChevron}>
                          <Ionicons name="chevron-forward" size={16} color={CART_INK.tertiary} />
                        </View>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}
            </View>
          )}

          {/* DELIVERY ESTIMATES: own card, one row per item separated by hairlines */}
          {deliveryType === "ship" && !!selectedAddress && productItems.length > 0 && (
            <View style={styles.summary}>
              <View style={styles.estimatesBlock}>
                <Text style={styles.estimatesTitle}>DELIVERY ESTIMATES</Text>
                <View>
                  {productItems.map((item, index) => {
                    const variant = item?.merchandise || item?.variant || {};
                    const product = variant?.product || item?.product || {};
                    const image = item?.image?.url || item?.image || variant?.image?.url || variant?.image || product?.featuredImage?.url || product?.image;
                    const title = item?.title || item?.name || product?.title || variant?.title || "Product";
                    const rawDispatch = getDispatchText(item);
                    const isItemInStock = isCartItemInStock(item);
                    const cleanDispatch = String(rawDispatch || "")
                      .replace(/^(in stock|made to order)\s*[•·-]\s*/i, "")
                      .replace(/^Orders will be\s*/i, "")
                      .trim()
                      .replace(/^([a-z])/, (c) => c.toUpperCase());
                    return (
                      <View
                        key={`${item?.id || title}-${index}`}
                        style={[styles.estimateRow, index > 0 && styles.estimateRowDivider]}
                      >
                        <View style={styles.estimateImageBox}>
                          <Image
                            source={{ uri: image || "https://via.placeholder.com/80" }}
                            style={styles.productImage}
                            contentFit="contain"
                            accessibilityLabel={title}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.estimateLabel, isItemInStock ? styles.estimateLabelInStock : styles.estimateLabelMto]}>
                            {isItemInStock ? "In stock" : "Made to order"}
                          </Text>
                          <Text style={styles.estimateText}>{cleanDispatch}</Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            </View>
          )}

          {/* ORDER SUMMARY: own card */}
          <View style={styles.summary} onLayout={(e) => { summaryYRef.current = e.nativeEvent.layout.y; }}>
            <View style={styles.summaryFlat}>
              <Text style={styles.summaryTitle}>Order Summary</Text>

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal</Text>
                <Text style={styles.summaryValue}>₹ {productSubtotal.toLocaleString("en-IN")}</Text>
              </View>

              {coupon && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>
                    {coupon?.code ? `Coupon (${coupon.code})` : "Coupon Discount"}
                  </Text>
                  <Text style={styles.summaryValueGreen}>
                    {couponDiscount > 0 ? `- ₹ ${couponDiscount.toLocaleString("en-IN")}` : "Applied"}
                  </Text>
                </View>
              )}

              {nectorPoints && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabelGreen}>Redeemed {nectorPoints.coin_value} coins</Text>
                  <Text style={styles.summaryValueGreen}>- ₹ {Number(nectorPoints.fiat_value || 0).toLocaleString("en-IN")}</Text>
                </View>
              )}

              {Boolean(freeGiftItem) && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>{freeGiftDisplayTitle}</Text>
                  <Text style={styles.summaryValueGreen}>Free</Text>
                </View>
              )}

              {insuranceItem && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Insurance</Text>
                  <Text style={styles.summaryValue}>₹ {insuranceAmount.toLocaleString("en-IN")}</Text>
                </View>
              )}

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Shipping</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={styles.summaryValueGreen}>Free</Text>
                  <Text style={styles.summaryStrike}>₹ 500</Text>
                </View>
              </View>

              <View style={styles.summaryTotalRow}>
                <Text style={styles.grandTotalLabel}>Grand Total</Text>
                <Text style={styles.grandTotalValue}>₹ {grandTotal.toLocaleString("en-IN")}</Text>
              </View>

              {shippingSavings > 0 && (
                <View style={styles.savingsNote}>
                  <Text style={styles.savingsNoteText}>
                    You will save <Text style={{ fontWeight: "600" }}>₹{shippingSavings.toLocaleString("en-IN")}</Text> on this order
                  </Text>
                </View>
              )}
            </View>
          </View>
        </ScrollView>

        {/* FOOTER (MATCHING CART SIDE-BY-SIDE BAR) */}
        <View style={[styles.footer, { paddingBottom: Platform.OS === "android" ? Math.max(20, insets.bottom + 12) : Math.max(16, insets.bottom + 8) }]}>
          <View style={styles.bottomSideBySideRow}>
            <View style={styles.bottomPriceCol}>
              <Text style={styles.bottomTotal}>₹{grandTotal.toLocaleString("en-IN")}</Text>
              <TouchableOpacity
                onPress={() => scrollRef.current?.scrollTo({ y: summaryYRef.current, animated: true })}
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
              >
                <Text style={styles.viewSummaryText}>View Order Summary</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={handlePayNow}
              style={[styles.payBtn, { flex: 1, maxWidth: 210 }]}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              <Text style={styles.payText}>Payment</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* SHEETS */}
        <AddressFormSheet
          ref={addressSheetRef}
          token={userToken}
          reload={loadAddresses}
          optimisticUpdate={handleOptimisticUpdate}
        />

        <ChangeAddressSheet
          ref={changeSheetRef}
          addresses={addresses}
          selectedId={
            selectedAddress?.id
          }
          onSelect={(item) =>
            setSelectedAddress(item)
          }
          onEdit={(item) => addressSheetRef.current?.present(item)}
          onDelete={(id) => handleDelete(id)}
          onAddNew={() => addressSheetRef.current?.present()}
        />

        <ChangeAddressSheet
          ref={billingChangeSheetRef}
          title="Select billing address"
          onAddNew={() => addressSheetRef.current?.present()}
          addresses={addresses}
          selectedId={selectedBillingAddress?.id}
          onSelect={(item) => {
            setSelectedBillingAddress(item);
            setBillingSameAsShipping(false);
          }}
        />

        <StoreSelectionSheet
          ref={storeSheetRef}
          selectedId={selectedStore?.id || selectedStore?._id}
          onSelect={(store) =>
            setSelectedStore(store)
          }
        />
        </View>
      </SafeAreaView>
    </BottomSheetModalProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  container: {
    flex: 1,
    backgroundColor: "#F8F8F8",
  },
  secureHeaderBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#48352C",
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 14,
  },
  secureHeaderText: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
    color: "#F1D098",
    includeFontPadding: false,
  },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: 0,
    paddingTop: 12,
    paddingBottom: 24,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  appSectionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    overflow: "hidden",
  },

  deliveryMethodHeading: {
    ...CART_TYPE.overline,
    marginBottom: 10,
  },

  sectionTitle: {
    ...CART_TYPE.overline,
  },

  sectionSubTitle: {
    ...CART_TYPE.body,
    marginBottom: 12,
  },

  shippingHeaderRow: {
    marginBottom: 14,
  },

  // Folder tabs (same look as the PDP price tabs). The method card loses its bottom padding,
  // margin and corners so the tab row sits flush on the panel card below.
  deliveryMethodOutsideHeading: {
    ...CART_TYPE.overline,
    marginHorizontal: 20,
    marginBottom: 8,
  },
  // Tab row card: rounded top corners only, no gap below, so it sits flush on the panel card.
  deliveryMethodCard: {
    marginHorizontal: 16,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    overflow: "hidden",
  },
  deliveryBox: {
    flexDirection: "row",
    height: 48,
    backgroundColor: "#F1F1F1",
  },
  deliverySlot: {
    flex: 1,
    backgroundColor: "#F1F1F1",
  },
  deliverySlotInactive: {
    backgroundColor: "#FFFFFF",
  },
  deliveryItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  deliveryActive: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  deliveryInactive: {
    backgroundColor: "#F1F1F1",
  },
  deliveryCurveLeft: {
    borderBottomLeftRadius: 16,
  },
  deliveryCurveRight: {
    borderBottomRightRadius: 16,
  },
  deliveryText: {
    ...CART_TYPE.value,
    color: CART_INK.secondary,
  },

  deliveryTextActive: {
    fontWeight: "600",
    color: CART_INK.primary,
  },

  deliveryPanel: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    overflow: "hidden",
  },

  addressList: {
    gap: 12,
    marginBottom: 12,
  },

  addressCard: {
    borderWidth: 1,
    borderColor: "#EAEAEA",
    borderRadius: 16,
    padding: 16,
    backgroundColor: "#FFFFFF",
  },

  addressCardSelected: {
    borderColor: "#8C5A4C",
    borderWidth: 1.5,
    backgroundColor: "#FFFFFF",
  },

  addressHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },

  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: COLORS.gray500,
    justifyContent: 'center',
    alignItems: 'center',
  },

  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'transparent',
  },

  radioInnerSelected: {
    backgroundColor: COLORS.primary,
  },

  addressMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },

  name: {
    fontFamily: "Figtree",
    fontWeight: "700",
    fontSize: 15,
    color: COLORS.textPrimary,
  },

  defaultBadge: {
    backgroundColor: COLORS.gray500,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },

  defaultText: {
    fontFamily: "Figtree",
    color: COLORS.white,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.4,
  },

  addressText: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginLeft: 30,
  },

  mobile: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    marginTop: 4,
    color: COLORS.textSecondary,
    marginLeft: 30,
  },

  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    marginLeft: 30,
  },

  addressSummaryWrap: {
    gap: 0,
  },
  websiteAddressGstin: {
    ...CART_TYPE.meta,
    marginTop: 2,
  },
  websiteOutlineBtn: {
    width: "100%",
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#594340",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  websiteOutlineBtnText: {
    ...CART_TYPE.buttonCaps,
    color: CART_INK.brand,
  },
  billingToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  billingToggleLabel: {
    ...CART_TYPE.value,
    flex: 1,
  },
  switchTrack: {
    width: 44,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#E5E0DC",
    padding: 2,
    justifyContent: "center",
  },
  switchTrackActive: {
    backgroundColor: "#5A413F",
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
  },
  switchThumbActive: {
    alignSelf: "flex-end",
  },

  emptyAddressBox: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#EEEEEE",
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    paddingVertical: Platform.OS === "ios" ? 22 : 18,
    alignItems: "center",
    marginBottom: 14,
  },

  emptyAddressText: {
    ...CART_TYPE.label,
  },

  addressActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 8,
    marginBottom: 6,
  },

  moreAddressesBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#8C5A4C",
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    minHeight: 42,
    justifyContent: "center",
    alignItems: 'center',
  },

  moreAddressesText: {
    fontFamily: "Figtree",
    color: "#8C5A4C",
    fontWeight: '600',
    fontSize: 13,
  },

  addAddressBtn: {
    flex: 1,
    backgroundColor: "#594340",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    borderRadius: 12,
    gap: 6,
  },

  addAddressText: {
    ...CART_TYPE.buttonCaps,
  },

  pickupCard: {
    borderWidth: 1,
    borderColor: COLORS.gray200,
    borderRadius: 10,
    marginBottom: 16,
    backgroundColor: COLORS.white,
    overflow: 'hidden',
  },

  billingSection: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    overflow: "hidden",
  },

  sameAddressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },

  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: COLORS.gray500,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
  },

  checkboxSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },

  sameAddressText: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },

  pickupTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 14,
  },

  pickupCountText: {
    ...CART_TYPE.body,
    marginTop: 4,
  },

  countryLocationButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 2,
  },

  countryLocationText: {
    ...CART_TYPE.link,
  },

  pickupCardContent: {
    padding: 18,
  },

  pickupHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 10,
  },

  free: {
    fontFamily: "Figtree",
    fontWeight: "700",
    fontSize: 12,
    color: COLORS.greenSuccess,
  },

  pickupAddressText: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },

  distanceText: {
    fontFamily: "Figtree",
    marginTop: 8,
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: '600',
  },

  ready: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    marginTop: 10,
    color: COLORS.textSecondary,
  },

  pickupLocationLink: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Platform.OS === 'ios' ? 16 : 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.pinkBorder,
    paddingHorizontal: 18,
  },

  pickupLocationText: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.primary,
  },

  summary: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    gap: 20,
    overflow: "hidden",
  },

  summaryTitle: {
    fontFamily: "Figtree",
    fontWeight: "600",
    fontSize: 17,
    lineHeight: 22,
    color: "#270F05",
    marginBottom: 2,
  },

  productSummarySection: {
    marginBottom: 12,
  },

  productCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingTop: 14,
    paddingHorizontal: 14,
    paddingBottom: 0,
    marginBottom: 10,
    overflow: "hidden",
  },

  productMainRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  productImageBox: {
    width: 72,
    height: 72,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },

  productImage: {
    width: "100%",
    height: "100%",
  },

  productInfo: {
    flex: 1,
    marginLeft: 12,
  },

  productTitle: {
    ...CART_TYPE.title,
    marginBottom: 4,
  },

  productMetal: {
    ...CART_TYPE.metaValue,
    marginBottom: 4,
  },

  productQuantity: {
    ...CART_TYPE.meta,
    marginBottom: 6,
  },

  productPrice: {
    ...CART_TYPE.price,
  },

  dispatchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    marginHorizontal: -14,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  dispatchBoxInStock: {
    backgroundColor: "#E6F4EA",
  },
  dispatchBoxMto: {
    backgroundColor: "#FFFAEB",
  },
  dispatchText: {
    ...CART_TYPE.meta,
    fontWeight: "500",
    flex: 1,
  },
  dispatchTextInStock: {
    color: "#15803D",
  },
  dispatchTextMto: {
    color: "#3D2A05",
  },

  summaryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },

  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },

  summaryLabel: {
    ...CART_TYPE.label,
    flexShrink: 1,
  },

  summaryValue: {
    ...CART_TYPE.value,
  },

  summaryLabelGreen: {
    ...CART_TYPE.label,
    color: CART_INK.success,
    flexShrink: 1,
  },

  summaryValueGreen: {
    ...CART_TYPE.value,
    fontWeight: "600",
    color: CART_INK.success,
  },

  summaryGiftLabel: {
    ...CART_TYPE.label,
    fontWeight: "600",
    color: CART_INK.success,
  },

  summaryGiftValue: {
    ...CART_TYPE.value,
    fontWeight: "600",
    color: CART_INK.success,
  },

  divider: {
    height: 1,
    backgroundColor: COLORS.gray200,
    marginVertical: 14,
  },

  grandTotalLabel: {
    ...CART_TYPE.total,
  },

  grandTotalValue: {
    ...CART_TYPE.total,
  },

  sectionWrapper: {
    marginTop: 18,
  },

  questionsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 18,
    alignItems: "center",
  },
  questionsTitle: {
    ...CART_TYPE.heading,
    marginBottom: 16,
  },
  questionsActionRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    width: "100%",
  },
  questionsActionBtn: {
    alignItems: "center",
    gap: 8,
  },
  questionsCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  questionsLabel: {
    ...CART_TYPE.heading,
    fontWeight: "500",
  },

  tabJoin: {
    position: "absolute",
    bottom: 0,
    width: 12,
    height: 12,
    backgroundColor: "#FFFFFF",
  },
  tabJoinLeft: {
    left: -12,
  },
  tabJoinRight: {
    right: -12,
  },
  tabJoinMask: {
    flex: 1,
    backgroundColor: "#F8F8F8",
  },
  estimatesBlock: {
    gap: 4,
  },
  estimatesTitle: {
    ...CART_TYPE.overline,
  },
  estimateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 12,
  },
  estimateRowDivider: {
    borderTopWidth: 1,
    borderTopColor: "#EFE8E4",
  },
  estimateImageBox: {
    width: 64,
    height: 64,
    borderRadius: 8,
    backgroundColor: "#FAFAFA",
    padding: 4,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  estimateLabel: {
    ...CART_TYPE.caption,
    fontWeight: "600",
    marginBottom: 4,
  },
  estimateLabelInStock: {
    color: CART_INK.success,
  },
  estimateLabelMto: {
    color: CART_INK.warning,
  },
  estimateText: {
    ...CART_TYPE.value,
  },
  summaryFlat: {
    gap: 14,
  },
  summaryStrike: {
    ...CART_TYPE.label,
    color: CART_INK.tertiary,
    textDecorationLine: "line-through",
  },
  summaryTotalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#EFE8E4",
    paddingTop: 16,
    marginTop: 2,
  },
  savingsNote: {
    borderRadius: 12,
    backgroundColor: "#E6F4EA",
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: "center",
  },
  savingsNoteText: {
    ...CART_TYPE.heading,
    color: CART_INK.success,
    textAlign: "center",
  },
  storeSwitchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#EFE8E4",
  },
  storeSwitchIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  storeSwitchTitle: {
    ...CART_TYPE.heading,
    color: CART_INK.brand,
  },
  storeSwitchSub: {
    ...CART_TYPE.body,
    marginTop: 2,
  },
  storeSwitchChevron: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#EEEEEE",
    gap: 12,
  },

  bottomSideBySideRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },

  bottomPriceCol: {
    flex: 1,
    justifyContent: "center",
  },

  bottomTotal: {
    ...CART_TYPE.totalLarge,
  },

  viewSummaryText: {
    ...CART_TYPE.value,
    color: CART_INK.primary,
  },

  payBtn: {
    backgroundColor: "#594340",
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: 18,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
  },

  payText: {
    ...CART_TYPE.buttonCaps,
    letterSpacing: 0.6,
  },
});
