import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, Pressable, TextInput, ScrollView, Linking, ActivityIndicator, Dimensions, Platform } from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather, MaterialCommunityIcons, Ionicons } from "@expo/vector-icons";
import AppHeader from "@/components/AppHeader";
import { router, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFocusStatusBar } from "@/hooks/useFocusStatusBar";
import SearchBottomSheet from "@/components/SearchBottomSheet";
import { useRef } from "react";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_BASE_URL } from "@/lib/api";
import { pushPageView, pushPromoClick, trackStoreVisit, trackStoreDesignClicked, trackContactUsClicked } from "@/lib/analytics";
import { fetchStorePages, withStorePage } from "@/lib/storePages";
import Shimmer from "@/components/Shimmer";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { COLORS } from "@/constants/colors";
import { THEME, THEME_UI } from "@/constants/appTheme";

const { width } = Dimensions.get("window");

// ─── DATA ────────────────────────────────────────────────────────────────────

// Dynamic stores will be fetched from API

const services = [
  {
    title: "Gold Exchange",
    subtitle: "Upgrade your old gold with our transparent exchange process.",
    icon: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Homepage_Store_gold-exchange.svg",
  },
  {
    title: "Vault of Dreams",
    subtitle: "Explore our exclusive collection of high-end diamond jewelry.",
    icon: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Homepage_Store_vault.svg",
  },
  {
    title: "Carat Tester",
    subtitle: "Verify the purity of your gold with our precision technology.",
    icon: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Homepage_Store_carat-tester.svg",
  },
  {
    title: "Jewelry Cleaning",
    subtitle: "Complimentary professional cleaning to keep your pieces sparkling.",
    icon: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Homepage_Store_jewelry-cleaning.svg",
  },
];

const faqs = [
  {
    question: "Why visit a store in person?",
    answer: "Seeing diamonds in person lets you truly understand their brilliance, sparkle, and craftsmanship. Our stores allow you to compare pieces, feel the finish, and make confident choices with expert guidance.",
  },
  {
    question: "What is the in store diamond experience like?",
    answer: "You can view diamonds under proper lighting, examine clarity and cut up close, and understand how each piece looks when worn. Our team walks you through every detail at your pace.",
  },
  {
    question: "Will I get any discounts at the store?",
    answer: "Yes. Depending on timing, our stores may offer discounts on diamond prices, making charges, or sometimes both.",
  },
  {
    question: "Are there fun activities to do at the experience centre?",
    answer: "Absolutely. Our centres host interactive and engaging activities that make your visit enjoyable beyond shopping.",
  },
  {
    question: "How many jewellery designs can I see in one visit?",
    answer: "Each experience centre displays over 700 unique designs, so you can explore a wide variety in person.",
  },
];

// ─── HELPER FUNCTIONS ────────────────────────────────────────────────────────

function checkIfOpen(timingsStr) {
  try {
    if (!timingsStr || !timingsStr.includes("|")) return false;
    const timePart = timingsStr.split("|")[1].trim();
    const [startStr, endStr] = timePart.split("-").map((s) => s.trim());

    const parseTime = (s) => {
      const match = s.match(/(\d+):(\d+)\s*(am|pm)/i);
      if (!match) return 0;
      let hours = parseInt(match[1]);
      const minutes = parseInt(match[2]);
      const ampm = match[3].toLowerCase();
      if (ampm === "pm" && hours < 12) hours += 12;
      if (ampm === "am" && hours === 12) hours = 0;
      return hours * 60 + minutes;
    };

    const startTime = parseTime(startStr);
    const endTime = parseTime(endStr);

    const now = new Date();
    // converting to IST for simplicity if needed, but local time is fine for now
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    return currentMinutes >= startTime && currentMinutes < endTime;
  } catch (e) {
    return false;
  }
}

function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
    Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default function StoreScreen() {
  const isFocused = useIsFocused();
  useFocusStatusBar("dark");
  const [searchQuery, setSearchQuery] = useState("");
  const globalSearchSheetRef = useRef(null);

  const openGlobalSearch = () => {
    globalSearchSheetRef.current?.present();
  };
  const [allStores, setAllStores] = useState([]);
  const allStoresRef = useRef([]); // Add ref to avoid stale closures
  const [filteredStores, setFilteredStores] = useState([]);
  const [loadingStores, setLoadingStores] = useState(true);
  const [userLocation, setUserLocation] = useState(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [loadingLoc, setLoadingLoc] = useState(false);
  const [activeAccordion, setActiveAccordion] = useState(null);

  useEffect(() => {
    const fetchStores = async () => {
      try {
        const [response, storePages] = await Promise.all([
          fetch(`${API_BASE_URL}/api/stores`),
          fetchStorePages(),
        ]);
        if (!response.ok) throw new Error("Failed to fetch");
        const data = await response.json();
        
        if (data && data.stores) {
          const filtered = data.stores.filter(
            (store) =>
              store.type !== "head_office" &&
              store.name !== "Divinecarat Lifestyles Pvt Ltd"
          );
          const formatted = filtered.map(store => {
            let timingsStr = "Monday - Sunday | 10:30 am - 10:00 pm";
            if (store.storeHours) {
              try {
                // JSON.parse only: never run API data as code (the API returns objects today)
                let parsed = typeof store.storeHours === 'string'
                  ? JSON.parse(store.storeHours)
                  : store.storeHours;
                if (parsed && parsed.weekday) {
                  let openAMPM = parseInt(parsed.weekday.open) >= 12 ? "pm" : "am";
                  let closeAMPM = parseInt(parsed.weekday.close) >= 12 ? "pm" : "am";
                  timingsStr = `Mon - Sun | ${parsed.weekday.open} ${openAMPM} - ${parsed.weekday.close} ${closeAMPM}`;
                }
              } catch(e) {}
            }

            return withStorePage({
              ...store,
              city: store.city || "",
              name: store.displayName || store.name || "",
              rating: store.rating ? parseFloat(store.rating) : null,
              image: store.image,
              timings: timingsStr,
              mapLink: store.mapLink,
              whatsappLink: store.appointmentLink,
              callLink: store.callLink,
              designLink: store.designLink,
              lat: store.latitude != null ? Number(store.latitude) : null,
              lng: store.longitude != null ? Number(store.longitude) : null,
              address: store.address || "",
              openingSoon: store.status === "opening_soon" || Boolean(store.openingSoon),
            }, storePages, "locator");
          }).sort((a, b) => {
            const orderDiff = Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0);
            if (orderDiff !== 0) return orderDiff;
            return (a.name || "").localeCompare(b.name || "");
          });

          setAllStores(formatted);
          allStoresRef.current = formatted;
          
          // Check for saved pincode after stores are loaded
          AsyncStorage.getItem('@user_pincode').then(pin => {
            if (pin && /^\d{6}$/.test(pin)) {
              setSearchQuery(pin);
              // Call search explicitly with the formatted stores
              handleSearchWithStores(pin, formatted);
            } else {
              setFilteredStores(formatted);
            }
          }).catch(() => {
            setFilteredStores(formatted);
          });
        }
      } catch (error) {
        console.error("Error fetching stores:", error);
      } finally {
        setLoadingStores(false);
      }
    };
    fetchStores();
  }, []);

  useEffect(() => {
    pushPageView({
      page_name: "Store Locator",
      location_id: "store_locator",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  const handleSearch = (queryOverride = null) => {
    handleSearchWithStores(queryOverride, allStoresRef.current);
  };

  const handleSearchWithStores = (queryOverride = null, storesToUse = []) => {
    const overrideStr = typeof queryOverride === 'string' ? queryOverride : null;
    const query = (overrideStr !== null ? overrideStr : (searchQuery || "")).toLowerCase().trim();

    if (/^\d{6}$/.test(query)) {
      setStatusMsg("Searching by pincode...");
      setLoadingLoc(true);
      fetch(`https://nominatim.openstreetmap.org/search?postalcode=${query}&country=India&format=json`, {
        headers: {
          'User-Agent': 'LuciraApp/1.0',
          'Accept': 'application/json'
        }
      })
        .then(r => r.json())
        .then(d => {
          if (d[0]) {
            const location = {
              lat: parseFloat(d[0].lat),
              lng: parseFloat(d[0].lon)
            };
            setUserLocation(location);
            calculateDistancesAndFilter(location, storesToUse);
            setStatusMsg(`Showing stores near ${query}`);
            AsyncStorage.setItem('@user_pincode', query).catch(()=>{});
          } else {
            setStatusMsg("Pincode not found.");
          }
        })
        .catch((e) => {
          console.error(e);
          setStatusMsg("Error searching pincode.");
        })
        .finally(() => setLoadingLoc(false));
      return;
    }

    const filtered = storesToUse.filter(store =>
      store.name.toLowerCase().includes(query) ||
      store.city.toLowerCase().includes(query) ||
      store.address.toLowerCase().includes(query)
    );
    setFilteredStores(filtered);
    setStatusMsg("");
  };

  const calculateDistancesAndFilter = (location, storesToUse = allStoresRef.current) => {
    const withDistance = storesToUse.map((store) => {
      const hasCoords = Number.isFinite(Number(store.lat)) && Number.isFinite(Number(store.lng)) && (Number(store.lat) !== 0 || Number(store.lng) !== 0);
      return {
        ...store,
        distance: hasCoords ? getDistance(location.lat, location.lng, Number(store.lat), Number(store.lng)) : null,
      };
    });
    withDistance.sort((a, b) => {
      if (a.distance != null && b.distance != null) return a.distance - b.distance;
      if (a.distance != null) return -1;
      if (b.distance != null) return 1;
      return (a.name || "").localeCompare(b.name || "");
    });
    setFilteredStores(withDistance);
  };

  const handleLocateMe = async () => {
    setStatusMsg("Locating you...");
    setLoadingLoc(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setStatusMsg("Permission to access location was denied");
        setLoadingLoc(false);
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      const userLoc = {
        lat: location.coords.latitude,
        lng: location.coords.longitude
      };

      setUserLocation(userLoc);
      calculateDistancesAndFilter(userLoc, allStoresRef.current);

      try {
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${userLoc.lat}&lon=${userLoc.lng}&format=json`, {
          headers: { 'User-Agent': 'LuciraApp/1.0' }
        });
        const data = await response.json();
        if (data?.address?.postcode) {
          const pin = data.address.postcode.replace(/\s+/g, '');
          setSearchQuery(pin);
          AsyncStorage.setItem('@user_pincode', pin).catch(()=>{});
          setStatusMsg(`Detected location: ${pin}`);
        } else {
          setStatusMsg("Showing nearby stores.");
        }
      } catch (err) {
        setStatusMsg("Showing nearby stores.");
      }
    } catch (error) {
      setStatusMsg("Unable to retrieve your location.");
    } finally {
      setLoadingLoc(false);
    }
  };

  useEffect(() => {
    if (searchQuery === "") {
      setFilteredStores(allStoresRef.current);
      setStatusMsg("");
    }
  }, [searchQuery]);

  const handleLink = async (url) => {
    try {
      if (url.startsWith("/")) {
        router.push(url);
      } else if (url.startsWith("whatsapp://")) {
        try {
          await Linking.openURL(url);
        } catch (err) {
          alert("WhatsApp is not installed on your device");
        }
      } else {
        await Linking.openURL(url);
      }
    } catch (e) {
      console.log("Failed to open link:", e);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      {isFocused && <StatusBar style="dark" backgroundColor="#FFFFFF" />}
      <AppHeader
        title="Store Locator"
        isListing={true}
        showSearch={true}
        showWishlist={true}
        showCart={true}
        onSearchPress={openGlobalSearch}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >

        {/* INTRO + SEARCH */}
        <View style={styles.section}>
          <Text style={THEME_UI.sectionTitle}>Find a Lucira Store</Text>
          <Text style={styles.sectionSub}>
            Search by city, pincode or use your current location to find the nearest Lucira store.
          </Text>

          <View style={[THEME_UI.card, styles.searchCard]}>
            <View style={styles.searchRow}>
              <View style={[THEME_UI.input, styles.inputWrapper]}>
                <Feather name="search" size={17} color={CART_INK.tertiary} />
                <TextInput
                  style={styles.input}
                  placeholder="Search city, pincode..."
                  placeholderTextColor={THEME.placeholder}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  onSubmitEditing={handleSearch}
                  returnKeyType="search"
                />
                {!!searchQuery && (
                  <Pressable onPress={() => setSearchQuery("")} hitSlop={8} accessibilityLabel="Clear search">
                    <Ionicons name="close-circle" size={18} color={THEME.checkboxOff} />
                  </Pressable>
                )}
              </View>
              <Pressable
                style={({ pressed }) => [THEME_UI.primaryBtn, styles.searchBtn, pressed && styles.pressed]}
                onPress={handleSearch}
                accessibilityRole="button"
              >
                <Text style={THEME_UI.primaryBtnText}>Search</Text>
              </Pressable>
            </View>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.dividerLine} />
            </View>

            <Pressable
              style={({ pressed }) => [THEME_UI.outlineBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              onPress={() => {
                pushPromoClick({
                  creative_name: "Store Locator Find Nearest",
                  promo_id: "find_nearest_stores",
                  promo_name: "Find Nearest Stores",
                  location_id: "store_locator",
                  source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                });
                handleLocateMe();
              }}
            >
              {loadingLoc ? (
                <ActivityIndicator size="small" color={THEME.brand} />
              ) : (
                <>
                  <Feather name="navigation" size={15} color={THEME.brand} />
                  <Text style={THEME_UI.outlineBtnText}>Find Nearest Stores</Text>
                </>
              )}
            </Pressable>

            {!!statusMsg && (
              <View style={styles.statusRow}>
                <Ionicons name="location-outline" size={14} color={CART_INK.secondary} />
                <Text style={styles.statusMsg}>{statusMsg}</Text>
              </View>
            )}
          </View>

          {/* STORE CARDS */}
          {loadingStores ? (
            // Skeleton of the store cards: photo, city | rating, name, address, timings box
            // (clock · hours · Open pill), then WhatsApp | Call Us | See Designs.
            <>
              <View style={{ height: 16, justifyContent: "center", marginBottom: 10, marginLeft: 2 }}>
                <Shimmer width={80} height={11} radius={5} />
              </View>
              {[0, 1].map((i) => (
                <View key={i} style={styles.storeCard}>
                  <Shimmer width="100%" radius={0} delay={i * 120} style={{ aspectRatio: 16 / 10 }} />
                  <View style={styles.storeInfo}>
                    <View style={styles.storeCardHeader}>
                      <Shimmer width={90} height={11} radius={5} delay={i * 120} />
                      <Shimmer width={44} height={20} radius={999} delay={i * 120} />
                    </View>
                    {/* name (price type, 22 line +4) · address (body, 2 × 17 line, +12) */}
                    <View style={{ height: 22, justifyContent: "center", marginBottom: 4 }}>
                      <Shimmer width="60%" height={15} radius={6} delay={i * 120} />
                    </View>
                    <View style={{ gap: 6, marginBottom: 12 }}>
                      <Shimmer width="95%" height={11} radius={5} delay={i * 120} />
                      <Shimmer width="72%" height={11} radius={5} delay={i * 120} />
                    </View>
                    <Shimmer width="100%" height={40} radius={12} delay={i * 120} style={{ marginBottom: 14 }} />
                    <View style={styles.actionsRow}>
                      <Shimmer width={46} height={46} radius={12} delay={i * 120} />
                      <Shimmer height={46} radius={12} delay={i * 120} style={{ flex: 1 }} />
                      <Shimmer height={46} radius={12} delay={i * 120} style={{ flex: 1.4 }} />
                    </View>
                  </View>
                </View>
              ))}
            </>
          ) : filteredStores.length > 0 ? (
            <>
              <Text style={styles.resultsCount}>
                {filteredStores.length} {filteredStores.length === 1 ? "store" : "stores"}
                {userLocation && filteredStores[0]?.distance != null ? " · nearest first" : ""}
              </Text>
              {filteredStores.map((store, i) => {
                const isOpen = checkIfOpen(store.timings);
                return (
                  <View key={i} style={styles.storeCard}>
                    <View style={styles.storeImageContainer}>
                      <Image source={{ uri: store.image }} style={styles.storeImage} contentFit="cover" transition={200} blurRadius={store.openingSoon ? 18 : 0} />
                      {/* Website parity: not-yet-open stores show a blurred photo + "Opening Soon" */}
                      {store.openingSoon && (
                        <View pointerEvents="none" style={styles.openingSoonBadge}>
                          <Text style={styles.openingSoonText}>Opening Soon</Text>
                        </View>
                      )}
                      {store.distance && (
                        <View style={styles.distanceBadge}>
                          <Ionicons name="navigate" size={11} color={CART_INK.success} />
                          <Text style={styles.distanceText}>{store.distance.toFixed(1)} km away</Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.storeInfo}>
                      <View style={styles.storeCardHeader}>
                        <Text style={styles.cityText}>{store.city}</Text>
                        {store.rating ? (
                          <View style={styles.ratingBadge}>
                            <Ionicons name="star" size={11} color={THEME.gold} />
                            <Text style={styles.ratingText}>{store.rating}</Text>
                          </View>
                        ) : null}
                      </View>

                      <Text style={styles.storeName}>{store.name}</Text>
                      <Text style={styles.storeAddress}>{store.address}</Text>

                      <View style={styles.timingsBox}>
                        <Feather name="clock" size={14} color={CART_INK.secondary} />
                        <Text style={styles.timingsText} numberOfLines={1}>{store.timings}</Text>
                        <View style={[styles.statusPill, isOpen ? styles.statusPillOpen : styles.statusPillClosed]}>
                          <Text style={[styles.statusPillText, isOpen ? styles.statusOpenText : styles.statusClosedText]}>
                            {isOpen ? "Open now" : "Closed"}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.actionsRow}>
                        <Pressable
                          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
                          accessibilityRole="button"
                          accessibilityLabel={`WhatsApp ${store.name}`}
                          onPress={() => {
                            pushPromoClick({
                              creative_name: "Store Locator WhatsApp",
                              promo_id: String(store.name || "store_whatsapp"),
                              promo_name: store.name || "Store WhatsApp",
                              location_id: "store_locator",
                              source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                            });
                            trackStoreVisit({ store_name: store.name, action: "whatsapp" });
                            trackContactUsClicked("WhatsApp");
                            handleLink(store.whatsappLink);
                          }}
                        >
                          <Ionicons name="logo-whatsapp" size={19} color={COLORS.whatsapp} />
                        </Pressable>
                        {!!store.callLink && (
                          <Pressable
                            style={({ pressed }) => [THEME_UI.outlineBtn, styles.actionBtn, pressed && styles.pressed]}
                            accessibilityRole="button"
                            onPress={() => {
                              pushPromoClick({
                                creative_name: "Store Locator Call Us",
                                promo_id: String(store.name || "store_call"),
                                promo_name: store.name || "Store Call",
                                location_id: "store_locator",
                                source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                              });
                              trackStoreVisit({ store_name: store.name, action: "call" });
                              trackContactUsClicked("Call");
                              handleLink(store.callLink);
                            }}
                          >
                            <Feather name="phone" size={14} color={THEME.brand} />
                            <Text style={styles.actionOutlineText}>Call Us</Text>
                          </Pressable>
                        )}
                        <Pressable
                          style={({ pressed }) => [THEME_UI.primaryBtn, styles.actionBtn, styles.designBtn, pressed && styles.pressed]}
                          accessibilityRole="button"
                          onPress={() => {
                            pushPromoClick({
                              creative_name: "Store Locator See Designs",
                              promo_id: String(store.name || "store_designs"),
                              promo_name: store.name || "Store Designs",
                              location_id: "store_locator",
                              source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                            });
                            trackStoreDesignClicked(store.name || "");
                            router.push(store.designLink);
                          }}
                        >
                          <Text style={styles.actionPrimaryText}>See Designs</Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })}
            </>
          ) : (
            <View style={[THEME_UI.card, styles.noStoresBox]}>
              <View style={THEME_UI.iconBadge}>
                <Ionicons name="storefront-outline" size={20} color={THEME.brand} />
              </View>
              <Text style={styles.noStoresTitle}>No stores found matching your search.</Text>
              <Text style={styles.noStoresSub}>Try another city or pincode, or find the stores nearest to you.</Text>
            </View>
          )}
        </View>

        {/* OUR SERVICES */}
        <View style={styles.section}>
          <Text style={THEME_UI.sectionTitle}>Our Services</Text>
          <Text style={styles.sectionSub}>
            We offer a range of specialized services at our centers to ensure a premium experience for every visitor.
          </Text>

          <View style={styles.servicesGrid}>
            {services.map((service, i) => (
              <View key={i} style={styles.serviceItem}>
                <View style={styles.serviceIconWrap}>
                  <Image source={{ uri: service.icon }} style={styles.serviceIcon} contentFit="contain" />
                </View>
                <Text style={styles.serviceTitle}>{service.title}</Text>
                <Text style={styles.serviceSubtitle}>{service.subtitle}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* FAQ */}
        <View style={styles.section}>
          <Text style={THEME_UI.sectionTitle}>Store Related Questions</Text>
          <Text style={styles.sectionSub}>
            Find answers to common questions about visiting our stores and available services.
          </Text>

          <View style={[THEME_UI.card, styles.faqCard]}>
            {faqs.map((item, i) => {
              const isOpen = activeAccordion === i;
              return (
                <View key={i}>
                  <Pressable
                    style={styles.accordionHeader}
                    onPress={() => setActiveAccordion(isOpen ? null : i)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isOpen }}
                  >
                    <Text style={[styles.accordionTitle, isOpen && styles.accordionTitleOpen]}>{item.question}</Text>
                    <Ionicons name={isOpen ? "remove" : "add"} size={20} color={THEME.brand} />
                  </Pressable>
                  {isOpen && <Text style={styles.accordionBody}>{item.answer}</Text>}
                  {i < faqs.length - 1 && <View style={THEME_UI.divider} />}
                </View>
              );
            })}
          </View>
        </View>

      </ScrollView>
      <SearchBottomSheet ref={globalSearchSheetRef} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#FFFFFF" },
  container: { flex: 1, backgroundColor: THEME.pageBg },
  section: { paddingHorizontal: 16, paddingTop: 24 },
  sectionSub: { ...CART_TYPE.body, marginTop: 4, marginBottom: 16 },
  pressed: { opacity: 0.85 },

  /* Search */
  searchCard: { marginBottom: 16 },
  searchRow: { flexDirection: "row", gap: 8 },
  inputWrapper: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12 },
  input: {
    flex: 1,
    minHeight: 46,
    fontFamily: "Figtree",
    fontSize: Platform.OS === "ios" ? 16 : 14,
    fontWeight: "500",
    color: CART_INK.primary,
    paddingVertical: 0,
  },
  searchBtn: { paddingHorizontal: 18 },
  dividerRow: { flexDirection: "row", alignItems: "center", marginVertical: 12, gap: 10 },
  dividerLine: { flex: 1, height: 1, backgroundColor: THEME.border },
  dividerText: { ...CART_TYPE.caption, textTransform: "uppercase", letterSpacing: 1 },
  statusRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 12 },
  statusMsg: { ...CART_TYPE.body },

  resultsCount: { ...CART_TYPE.meta, marginBottom: 10, marginLeft: 2 },

  /* Store card */
  storeCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginBottom: 12,
    overflow: "hidden",
  },
  storeImageContainer: { width: "100%", aspectRatio: 16 / 10, backgroundColor: "#F2EEEC" },
  storeImage: { width: "100%", height: "100%" },
  // Website store locator "Opening Soon" badge (top-left, rose)
  openingSoonBadge: { position: "absolute", top: 12, left: 12, backgroundColor: "#b76f79", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  openingSoonText: { fontFamily: "Figtree", fontWeight: "600", fontSize: 10, letterSpacing: 0.8, textTransform: "uppercase", color: "#FFFFFF" },
  distanceBadge: {
    position: "absolute", top: 12, right: 12,
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: "rgba(255,255,255,0.95)",
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 999,
  },
  distanceText: { ...CART_TYPE.badge, color: CART_INK.success },
  storeInfo: { padding: 16 },
  storeCardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  cityText: { ...CART_TYPE.overline, fontSize: CART_TYPE.caption.fontSize, color: THEME.brand },
  ratingBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: THEME.goldSoft,
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 999,
  },
  ratingText: { ...CART_TYPE.badge },
  storeName: { ...CART_TYPE.price, marginBottom: 4 },
  storeAddress: { ...CART_TYPE.body, marginBottom: 12 },
  timingsBox: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: THEME.warmSurface,
    paddingHorizontal: 12, paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 14,
  },
  timingsText: { ...CART_TYPE.meta, flex: 1 },
  statusPill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  statusPillOpen: { backgroundColor: THEME.successSoft },
  statusPillClosed: { backgroundColor: "#FBEAEA" },
  statusPillText: { ...CART_TYPE.badge },
  statusOpenText: { color: CART_INK.success },
  statusClosedText: { color: "#B42318" },

  actionsRow: { flexDirection: "row", gap: 8 },
  iconBtn: {
    width: 46, minHeight: 46,
    justifyContent: "center", alignItems: "center",
    borderWidth: 1, borderColor: THEME.inputBorder,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
  },
  actionBtn: { flex: 1, minHeight: 46, paddingHorizontal: 10 },
  designBtn: { flex: 1.4 },
  actionOutlineText: { ...CART_TYPE.buttonSmall, color: THEME.brand },
  actionPrimaryText: { ...CART_TYPE.buttonSmall },

  noStoresBox: { alignItems: "center", paddingVertical: 28, gap: 6 },
  noStoresTitle: { ...CART_TYPE.heading, textAlign: "center", marginTop: 6 },
  noStoresSub: { ...CART_TYPE.body, textAlign: "center" },

  /* Services */
  servicesGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
  serviceItem: {
    width: "48.5%",
    backgroundColor: "#FFFFFF",
    padding: 14,
    borderRadius: 16,
    alignItems: "center",
  },
  serviceIconWrap: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: THEME.warmTint,
    justifyContent: "center", alignItems: "center",
    marginBottom: 12,
  },
  serviceIcon: { width: 26, height: 26 },
  serviceTitle: { ...CART_TYPE.heading, textAlign: "center", marginBottom: 4 },
  serviceSubtitle: { ...CART_TYPE.body, textAlign: "center" },

  /* FAQ */
  faqCard: { paddingVertical: 4 },
  accordionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 14, gap: 12 },
  accordionTitle: { ...CART_TYPE.title, flex: 1 },
  accordionTitleOpen: { fontWeight: "600" },
  accordionBody: { ...CART_TYPE.body, lineHeight: CART_TYPE.body.lineHeight + 2, marginTop: -4, marginBottom: 14, paddingRight: 24 },
});
