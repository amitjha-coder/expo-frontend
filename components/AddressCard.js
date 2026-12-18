import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, Linking } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { formatAddressLines, formatPhone, phoneUrl, directionsUrl } from "@/lib/formatAddress";

const ICONS = {
  store: "storefront-outline",
  billing: "receipt-outline",
  shipping: "home-outline",
};

const openUrl = (url) => {
  if (url) Linking.openURL(url).catch(() => {});
};

/**
 * Address block for checkout. Renders flat (no own border/background) so it sits
 * inside the page's white section card, matching the cart page: neutral icon tile,
 * name, street, locality, then a quiet meta row (phone, distance, directions).
 *
 * variant: "store" | "billing" | "shipping"
 * tag:     small neutral pill next to the name ("Default") – optional
 * action:  node rendered at the top-right (e.g. an edit button)
 * extra:   node rendered under the locality (e.g. GSTIN)
 */
export default function AddressCard({
  variant = "shipping",
  name,
  address,
  tag,
  action,
  extra,
  showDirections = false,
}) {
  const { street, locality } = formatAddressLines(address);
  const rawPhone = address?.phone || address?.mobile;
  const phone = formatPhone(rawPhone);
  const distance = Number.isFinite(address?.distance) ? address.distance : null;
  const mapsUrl = showDirections ? directionsUrl(address) : "";
  const hasMeta = !!phone || !!mapsUrl || distance != null;

  return (
    <View style={styles.row}>
      <View style={styles.iconTile}>
        <Ionicons name={ICONS[variant] || ICONS.shipping} size={18} color={CART_INK.brand} />
      </View>

      <View style={styles.content}>
        <View style={styles.titleRow}>
          <View style={styles.nameWrap}>
            <Text style={styles.name} numberOfLines={2}>
              {name}
            </Text>
            {!!tag && (
              <View style={styles.pill}>
                <Ionicons name="checkmark-circle" size={12} color={CART_INK.success} />
                <Text style={styles.pillText}>{tag}</Text>
              </View>
            )}
          </View>
          {action}
        </View>

        {!!street && <Text style={styles.street}>{street}</Text>}
        {!!locality && <Text style={styles.locality}>{locality}</Text>}
        {extra}

        {hasMeta && (
          <View style={styles.meta}>
            {!!phone && (
              <TouchableOpacity
                style={styles.metaItem}
                onPress={() => openUrl(phoneUrl(rawPhone))}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Call ${phone}`}
              >
                <Ionicons name="call-outline" size={13} color={CART_INK.secondary} />
                <Text style={styles.metaText}>{phone}</Text>
              </TouchableOpacity>
            )}
            {distance != null && (
              <View style={styles.metaItem}>
                <Ionicons name="navigate-outline" size={13} color={CART_INK.secondary} />
                <Text style={styles.metaText}>{distance.toFixed(1)} km away</Text>
              </View>
            )}
            {!!mapsUrl && (
              <TouchableOpacity
                style={styles.metaItem}
                onPress={() => openUrl(mapsUrl)}
                hitSlop={6}
                accessibilityRole="link"
                accessibilityLabel="Get directions"
              >
                <Text style={styles.linkText}>Directions</Text>
                <Ionicons name="arrow-forward" size={12} color={CART_INK.link} />
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 12,
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 22,
    marginBottom: 1,
  },
  nameWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    columnGap: 8,
    rowGap: 4,
  },
  name: {
    ...CART_TYPE.title,
    fontWeight: "600",
    flexShrink: 1,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "#E6F4EA",
    borderRadius: 999,
    paddingLeft: 5,
    paddingRight: 8,
    paddingVertical: 2,
  },
  pillText: {
    ...CART_TYPE.caption,
    fontWeight: "600",
    color: CART_INK.success,
  },
  street: {
    ...CART_TYPE.body,
  },
  locality: {
    ...CART_TYPE.metaValue,
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    columnGap: 16,
    rowGap: 6,
    marginTop: 8,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  metaText: {
    ...CART_TYPE.meta,
  },
  linkText: {
    ...CART_TYPE.link,
  },
});
