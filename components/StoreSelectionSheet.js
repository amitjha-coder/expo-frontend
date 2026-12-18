import React, { forwardRef, useImperativeHandle, useState, useMemo, useRef } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { BottomSheetModal, BottomSheetBackdrop, BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_BACKGROUND_STYLE,
  DRAWER_HEADER_STYLE,
  DRAWER_TITLE_STYLE,
  DRAWER_CLOSE_STYLE,
} from "@/constants/drawerStyles";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { formatAddressLines, formatPhone } from "@/lib/formatAddress";
import { trackPickupStoreSelected } from "@/lib/analytics";

const getStoreDisplayName = (store) => {
  if (!store) return "";
  const storeNameMeta = store.metafields?.find((m) => m.key === "store_name")?.value;
  let displayName = storeNameMeta || store.name || store.title || "Store";
  if (!storeNameMeta) {
    const storeNameLower = displayName.toLowerCase();
    const tagMapping = {
      Malad: ["divinecarat", "malad", "goregaon"],
      Chembur: ["chembur", "cs1"],
      Pune: ["pune", "ps1"],
      Borivali: ["borivali", "bo1"],
      Noida: ["noida", "nos18"],
    };
    for (const [friendlyName, tags] of Object.entries(tagMapping)) {
      if (tags.some((tag) => storeNameLower.includes(tag))) {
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

/**
 * Pick a pickup store. Same look as the customise drawer: white header, grey body,
 * white store cards; the selected card is tinted with a brand outline and radio.
 */
const StoreSelectionSheet = forwardRef(({ onSelect, selectedId }, ref) => {
  const insets = useSafeAreaInsets();
  const sheetRef = useRef(null);
  const snapPoints = useMemo(() => ["70%", "90%"], []);
  const [stores, setStores] = useState([]);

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
    present(data) {
      const filtered = Array.isArray(data)
        ? data.filter((s) => {
            const combined = `${s?.name || ""} ${s?.title || ""} ${s?.address || ""} ${s?.address1 || ""} ${s?.city || ""}`.toLowerCase();
            return !combined.includes("divinecarat") && !combined.includes("head office") && !combined.includes("dlh park");
          })
        : [];
      setStores(filtered);
      sheetRef.current?.present();
    },
    dismiss() {
      sheetRef.current?.dismiss();
    },
  }));

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      handleComponent={null}
      backdropComponent={renderBackdrop}
      containerStyle={DRAWER_CONTAINER_STYLE}
      backgroundStyle={styles.sheetBackground}
    >
      <View style={styles.wrapper}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Select pickup store</Text>
            {!!stores.length && (
              <Text style={styles.subtitle}>
                {stores.length} {stores.length === 1 ? "store has" : "stores have"} your items · Free pickup
              </Text>
            )}
          </View>
          <TouchableOpacity
            style={styles.closeBtn}
            hitSlop={8}
            accessibilityLabel="Close Drawer"
            onPress={() => sheetRef.current?.dismiss()}
          >
            <Ionicons name="close" size={20} color="#270F05" />
          </TouchableOpacity>
        </View>

        <BottomSheetScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.listContent, { paddingBottom: Math.max(32, insets.bottom + 16) }]}
        >
          {stores.map((store, index) => {
            const storeId = store.id || store._id || index;
            const isSelected = String(storeId) === String(selectedId);
            const { street, locality } = formatAddressLines(store);
            const phone = formatPhone(store.phone || store.mobile);
            const hasDistance = Number.isFinite(store.distance);

            return (
              <TouchableOpacity
                key={String(storeId)}
                activeOpacity={0.85}
                onPress={() => {
                  trackPickupStoreSelected(getStoreDisplayName(store));
                  onSelect(store);
                  sheetRef.current?.dismiss();
                }}
                style={[styles.card, isSelected && styles.cardSelected]}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
              >
                <View style={styles.cardTop}>
                  <View style={[styles.radioRing, isSelected && styles.radioRingSelected]}>
                    {isSelected && <View style={styles.radioDot} />}
                  </View>
                  <Text style={styles.name} numberOfLines={1}>
                    {getStoreDisplayName(store)}
                  </Text>
                  {hasDistance ? (
                    <View style={styles.distanceChip}>
                      <Ionicons name="navigate" size={11} color={CART_INK.brand} />
                      <Text style={styles.distanceText}>{store.distance.toFixed(1)} km</Text>
                    </View>
                  ) : (
                    <View style={styles.freePill}>
                      <Text style={styles.freePillText}>FREE PICKUP</Text>
                    </View>
                  )}
                </View>

                <View style={styles.body}>
                  {!!street && <Text style={styles.addressText}>{street}</Text>}
                  {!!locality && <Text style={styles.localityText}>{locality}</Text>}

                  {(!!store.timings || !!phone) && (
                    <View style={styles.metaRow}>
                      {!!phone && (
                        <View style={styles.metaItem}>
                          <Ionicons name="call-outline" size={13} color={CART_INK.secondary} />
                          <Text style={styles.metaText}>{phone}</Text>
                        </View>
                      )}
                      {!!store.timings && (
                        <View style={[styles.metaItem, { flexShrink: 1 }]}>
                          <Ionicons name="time-outline" size={13} color={CART_INK.secondary} />
                          <Text style={styles.metaText} numberOfLines={1}>{store.timings}</Text>
                        </View>
                      )}
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </BottomSheetScrollView>
      </View>
    </BottomSheetModal>
  );
});

StoreSelectionSheet.displayName = "StoreSelectionSheet";

export default StoreSelectionSheet;

const styles = StyleSheet.create({
  sheetBackground: { ...DRAWER_BACKGROUND_STYLE, backgroundColor: "#F8F8F8" },
  wrapper: {
    flex: 1,
    backgroundColor: "#F8F8F8",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
  },
  header: { ...DRAWER_HEADER_STYLE, backgroundColor: "#FFFFFF", marginBottom: 12, gap: 12 },
  title: DRAWER_TITLE_STYLE,
  subtitle: {
    ...CART_TYPE.body,
    marginTop: 2,
  },
  closeBtn: DRAWER_CLOSE_STYLE,
  listContent: {
    paddingHorizontal: 16,
    gap: 10,
  },
  card: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#EFEAE7",
    backgroundColor: "#FFFFFF",
  },
  cardSelected: {
    backgroundColor: "#FAF5F2",
    borderWidth: 1.5,
    borderColor: "#594340",
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  radioRing: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#C4B8B4",
    alignItems: "center",
    justifyContent: "center",
  },
  radioRingSelected: {
    borderColor: "#594340",
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#594340",
  },
  name: {
    ...CART_TYPE.title,
    fontWeight: "600",
    flex: 1,
  },
  freePill: {
    backgroundColor: "#E6F4EA",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  freePillText: {
    ...CART_TYPE.badge,
    fontSize: CART_TYPE.badge.fontSize - 1,
    color: CART_INK.success,
  },
  distanceChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F5F5F5",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  distanceText: {
    ...CART_TYPE.badge,
    color: CART_INK.brand,
  },
  body: {
    marginLeft: 32,
    marginTop: 6,
    gap: 4,
  },
  addressText: {
    ...CART_TYPE.body,
    lineHeight: CART_TYPE.body.lineHeight + 1,
  },
  localityText: {
    ...CART_TYPE.metaValue,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 16,
    rowGap: 6,
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F2ECE7",
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    maxWidth: "100%",
  },
  metaText: {
    ...CART_TYPE.meta,
    flexShrink: 1,
  },
});
