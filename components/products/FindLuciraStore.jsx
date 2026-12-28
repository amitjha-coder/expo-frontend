import React from 'react';
import {
  Platform,
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  ActivityIndicator,
  Dimensions,
  Linking,
} from "react-native";
import { Image } from 'expo-image';
import { Ionicons, Feather } from '@expo/vector-icons';
import { TYPOGRAPHY } from "@/constants/typography";
import { pushPromoClick, trackBookAppointmentClicked, trackContactUsClicked } from "@/lib/analytics";
import { openWhatsApp } from "@/utils/whatsapp";
import { createPdpStyleSheet, pdpIosValue } from "@/utils/pdpStyles";

const { width } = Dimensions.get('window');
const CARD_WIDTH = Math.min(width, 480) - 32;

const getStoreDisplayName = (name) => {
  if (!name) return "";
  if (name.includes("Divinecarat")) return "Malad";
  if (name === "BO1") return "Borivali";
  if (name === "CS1") return "Chembur";
  if (name === "PS1") return "Pune";
  if (name === "NOS18") return "Noida";
  return name;
};

const StoreCard = ({ store, product, activeVariant }) => {
  const storeName = getStoreDisplayName(store.name);
  const address = [
    store.address1 || store.address,
    store.city,
    store.province,
    store.zip,
  ]
    .filter(Boolean)
    .join(", ");
  const productImg =
    activeVariant?.image?.url ||
    activeVariant?.image ||
    product?.featuredImage ||
    product?.media?.[0]?.url;

  const handleMap = () => {
    pushPromoClick({
      creative_name: "Find Store Direct Me",
      promo_id: String(store.name || ""),
      promo_name: `${storeName} Direct Me`,
      location_id: "pdp",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    const lat = store.latitude || store.lat;
    const lng = store.longitude || store.lng;
    if (lat && lng) {
      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`);
    }
  };

  const handleCall = () => {
    pushPromoClick({
      creative_name: "Find Store Call Us",
      promo_id: String(store.name || ""),
      promo_name: `${storeName} Call Us`,
      location_id: "pdp",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    trackContactUsClicked("Call");
    Linking.openURL(`tel:${store.phone || "+917304464910"}`);
  };

  const handleBook = () => {
    pushPromoClick({
      creative_name: "Find Store Book Appointment",
      promo_id: String(store.name || ""),
      promo_name: `${storeName} Book Appointment`,
      location_id: "pdp",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    trackBookAppointmentClicked();
    trackContactUsClicked("WhatsApp");
    openWhatsApp(`I'd like to book an appointment at ${storeName} for ${product?.title || "Lucira jewelry"}`);
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardImageContainer}>
        <Image
          source={{
            uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/store_5f7eef5f-e3ba-4088-8fc0-c2b42ce7624e.jpg",
          }}
          style={styles.cardImage}
          contentFit="cover"
        />
        <View style={styles.ratingBadge}>
          <Ionicons name="star" size={11} color="#D49A2A" />
          <Text style={styles.ratingBadgeText}>4.8</Text>
        </View>
        <View style={styles.openBadge}>
          <View style={styles.pulseDot} />
          <Text style={styles.openText}>Open Now</Text>
        </View>
      </View>

      <View style={styles.cardContent}>
        <View style={styles.storeHeader}>
          <Text style={styles.storeName}>{storeName} Lucira Store</Text>
          <View style={styles.addressRow}>
            <Ionicons name="location-outline" size={14} color="#8C5A4C" style={{ marginTop: 2 }} />
            <Text style={styles.storeAddress} numberOfLines={2}>
              {address}
            </Text>
          </View>
        </View>

        <View style={styles.timingsRow}>
          <Feather name="clock" size={13} color="#8C5A4C" />
          <Text style={styles.timingsText}>Open Daily · 10:30 AM – 10:00 PM</Text>
        </View>

        {product && (
          <View style={styles.productSnippet}>
            <View style={styles.snippetImageBg}>
              <Image source={{ uri: productImg }} style={styles.snippetImage} contentFit="contain" />
            </View>
            <View style={styles.snippetInfo}>
              <Text style={styles.snippetTitle} numberOfLines={1}>
                {product.title}
              </Text>
              <Text style={styles.snippetMetaText} numberOfLines={1}>
                {activeVariant?.size ? `Size ${activeVariant.size} · ` : ""}
                {activeVariant?.color || "Default"}
              </Text>
            </View>
            <View
              style={[
                styles.stockPill,
                { backgroundColor: store.isInStock ? "#E6F4EA" : "#FFF4E5" },
              ]}
            >
              <View
                style={[
                  styles.stockDot,
                  { backgroundColor: store.isInStock ? "#15803D" : "#D97706" },
                ]}
              />
              <Text
                style={[
                  styles.stockPillText,
                  { color: store.isInStock ? "#15803D" : "#B45309" },
                ]}
              >
                {store.isInStock ? "In Store" : "Ships"}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.actionsWrap}>
          <View style={styles.secondaryActionsRow}>
            <Pressable
              style={({ pressed }) => [styles.secondaryBtn, pressed && { opacity: 0.85 }]}
              onPress={handleMap}
            >
              <Ionicons name="navigate-outline" size={15} color="#270F05" />
              <Text style={styles.secondaryBtnText}>Directions</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.secondaryBtn, pressed && { opacity: 0.85 }]}
              onPress={handleCall}
            >
              <Ionicons name="call-outline" size={15} color="#270F05" />
              <Text style={styles.secondaryBtnText}>Call Store</Text>
            </Pressable>
          </View>

          <Pressable
            style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.9 }]}
            onPress={handleBook}
          >
            <Ionicons name="calendar-outline" size={16} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Book Appointment</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
};

const FindLuciraStore = ({
  pincode,
  setPincode,
  handlePincodeCheck,
  checkingPincode,
  deliveryInfo,
  availableStores = [],
  product,
  activeVariant,
}) => {
  return (
    <View style={styles.container}>
      <Text style={styles.mainTitle}>Find in Lucira Store Near You</Text>

      <View style={styles.searchPill}>
        <Ionicons name="location-outline" size={18} color="#8C5A4C" />
        <TextInput
          style={styles.input}
          placeholder="Enter 6-digit pincode"
          placeholderTextColor="#9E8F88"
          value={pincode}
          onChangeText={setPincode}
          keyboardType="numeric"
          maxLength={6}
          onSubmitEditing={handlePincodeCheck}
        />
        <Pressable
          style={({ pressed }) => [styles.checkButton, pressed && { opacity: 0.9 }]}
          onPress={handlePincodeCheck}
          disabled={checkingPincode}
        >
          {checkingPincode ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text
              numberOfLines={1}
              textBreakStrategy="simple"
              style={styles.checkButtonText}
            >
              Check Pincode
            </Text>
          )}
        </Pressable>
      </View>

      <View style={styles.deliveryRow}>
        <Feather name="clock" size={13} color="#7A6E68" />
        <Text style={styles.deliveryText}>
          {deliveryInfo?.message || "Enter pincode to check estimated delivery"}
        </Text>
      </View>

      {availableStores.length > 0 ? (
        <FlatList
          data={availableStores}
          keyExtractor={(item, idx) => (item.shopifyId || idx).toString()}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={CARD_WIDTH + 12}
          decelerationRate="fast"
          contentContainerStyle={{ paddingHorizontal: 16 }}
          ItemSeparatorComponent={() => <View style={{ width: 12 }} />}
          renderItem={({ item }) => (
            <StoreCard store={item} product={product} activeVariant={activeVariant} />
          )}
        />
      ) : (
        <View style={styles.emptyContainer}>
          <Ionicons name="storefront-outline" size={26} color="#8C5A4C" style={{ marginBottom: 8 }} />
          <Text style={styles.emptyText}>
            No stores found nearby yet. Enter a pincode above to check store availability.
          </Text>
        </View>
      )}
    </View>
  );
};

export default FindLuciraStore;

const noShadow = {
  shadowOpacity: 0,
  shadowRadius: 0,
  shadowOffset: { width: 0, height: 0 },
  elevation: 0,
  ...(Platform.OS === "web" ? { boxShadow: "none" } : {}),
};

const styles = createPdpStyleSheet({
  container: {
    backgroundColor: "#FFFFFF",
    paddingVertical: 24,
  },
  mainTitle: {
    ...TYPOGRAPHY.h2,
    textAlign: "center",
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  searchPill: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    backgroundColor: "#FAF7F5",
    borderWidth: 1,
    borderColor: "#EAE0DA",
    borderRadius: 14,
    height: pdpIosValue(48, 4),
    paddingLeft: 14,
    paddingRight: 5,
    gap: 10,
    marginBottom: 10,
  },
  input: {
    flex: 1,
    height: "100%",
    fontFamily: "Figtree",
    fontSize: 14,
    fontWeight: "500",
    color: "#270F05",
  },
  checkButton: {
    backgroundColor: "#8C5A4C",
    paddingHorizontal: 14,
    height: pdpIosValue(36, 4),
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  checkButtonText: {
    color: "#FFFFFF",
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "600",
    paddingHorizontal: 2,
    includeFontPadding: false,
  },
  deliveryRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
    gap: 6,
    paddingHorizontal: 16,
  },
  deliveryText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    color: "#5C4B47",
    fontWeight: "500",
  },
  card: {
    width: CARD_WIDTH,
    backgroundColor: "#FAF7F5",
    borderRadius: 20,
    overflow: "hidden",
    ...noShadow,
  },
  cardImageContainer: {
    width: "100%",
    height: 155,
    position: "relative",
  },
  cardImage: {
    width: "100%",
    height: "100%",
  },
  ratingBadge: {
    position: "absolute",
    top: 12,
    left: 12,
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 14,
    gap: 4,
  },
  ratingBadgeText: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "600",
    color: "#270F05",
  },
  openBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    backgroundColor: "#E6F4EA",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    gap: 5,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#15803D",
  },
  openText: {
    color: "#15803D",
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "600",
  },
  cardContent: {
    padding: 16,
  },
  storeHeader: {
    marginBottom: 10,
    gap: 5,
  },
  storeName: {
    fontFamily: "Figtree",
    fontSize: 17,
    fontWeight: "600",
    color: "#270F05",
  },
  addressRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  storeAddress: {
    flex: 1,
    fontFamily: "Figtree",
    fontSize: 12.5,
    color: "#7A6E68",
    lineHeight: 18,
  },
  timingsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    alignSelf: "flex-start",
    marginBottom: 12,
  },
  timingsText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "500",
    color: "#4A3B39",
  },
  productSnippet: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 10,
    marginBottom: 14,
    gap: 10,
  },
  snippetImageBg: {
    width: 44,
    height: 44,
    backgroundColor: "#FAF7F5",
    borderRadius: 10,
    padding: 4,
  },
  snippetImage: {
    width: "100%",
    height: "100%",
  },
  snippetInfo: {
    flex: 1,
    gap: 2,
  },
  snippetTitle: {
    fontFamily: "Figtree",
    fontSize: 13,
    fontWeight: "600",
    color: "#270F05",
  },
  snippetMetaText: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    color: "#7A6E68",
  },
  stockPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 10,
    gap: 5,
  },
  stockDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  stockPillText: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
  },
  actionsWrap: {
    gap: 8,
  },
  secondaryActionsRow: {
    flexDirection: "row",
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#EAE0DA",
    borderRadius: 12,
    height: pdpIosValue(42, 4),
    gap: 6,
  },
  secondaryBtnText: {
    fontFamily: "Figtree",
    fontSize: 13,
    fontWeight: "600",
    color: "#270F05",
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#8C5A4C",
    borderRadius: 12,
    height: pdpIosValue(44, 4),
    gap: 7,
  },
  primaryBtnText: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  emptyContainer: {
    backgroundColor: "#FAF7F5",
    borderRadius: 18,
    padding: 28,
    marginHorizontal: 16,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: "Figtree",
    fontSize: 13,
    color: "#7A6E68",
    textAlign: "center",
    lineHeight: 20,
  },
});
