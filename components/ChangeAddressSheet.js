import React, { forwardRef, useImperativeHandle, useState, useMemo, useRef } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Pressable } from "react-native";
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

const formatAddress = (a) =>
  [a.address1, a.address2 || a.apartment, a.city, [a.province || a.state, a.zip].filter(Boolean).join(" "), a.country]
    .filter(Boolean)
    .join(", ");

/**
 * Pick a saved address. Same look as the customise drawer: white header, grey body,
 * white cards; the selected card is tinted with a brand outline and radio.
 */
const ChangeAddressSheet = forwardRef(
  ({ onSelect, selectedId, onEdit, onDelete, onAddNew, addresses, title = "Change Address" }, ref) => {
    const insets = useSafeAreaInsets();
    const sheetRef = useRef(null);
    const snapPoints = useMemo(() => ["70%", "90%"], []);
    const [list, setList] = useState([]);

    const sortSelectedFirst = (items) =>
      [...(items || [])].sort((a, b) => (a.id === selectedId ? -1 : b.id === selectedId ? 1 : 0));

    React.useEffect(() => {
      if (addresses && addresses.length > 0) setList(sortSelectedFirst(addresses));
    }, [addresses, selectedId]);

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
      present(items) {
        setList(sortSelectedFirst(items || addresses));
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
            <Text style={styles.title}>{title}</Text>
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
            {!!onAddNew && (
              <TouchableOpacity
                style={styles.addNewCard}
                activeOpacity={0.8}
                onPress={() => {
                  sheetRef.current?.dismiss();
                  onAddNew();
                }}
                accessibilityRole="button"
              >
                <Ionicons name="add" size={18} color={CART_INK.brand} />
                <Text style={styles.addNewText}>Add new address</Text>
              </TouchableOpacity>
            )}

            {!!list.length && <Text style={styles.sectionLabel}>Saved addresses</Text>}

            {list.map((item) => {
              const isSelected = item.id === selectedId;
              const name = [item.firstName, item.lastName].filter(Boolean).join(" ") || "Saved address";
              return (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    onSelect(item);
                    sheetRef.current?.dismiss();
                  }}
                  style={[styles.card, isSelected && styles.cardSelected]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                >
                  <View style={[styles.radioRing, isSelected && styles.radioRingSelected]}>
                    {isSelected && <View style={styles.radioDot} />}
                  </View>

                  <View style={styles.cardContent}>
                    <View style={styles.nameRow}>
                      <Text style={styles.name} numberOfLines={1}>{name}</Text>
                      {item.isDefault && (
                        <View style={styles.defaultPill}>
                          <Ionicons name="checkmark-circle" size={12} color={CART_INK.success} />
                          <Text style={styles.defaultPillText}>Default</Text>
                        </View>
                      )}
                    </View>

                    <Text style={styles.addressText}>{formatAddress(item)}</Text>
                    {!!item.phone && (
                      <Text style={styles.phoneText}>+{String(item.phone).replace(/^\+/, "")}</Text>
                    )}

                    {(onEdit || (onDelete && !item.isDefault)) && (
                      <View style={styles.actionRow}>
                        {!!onEdit && (
                          <TouchableOpacity
                            style={styles.actionLink}
                            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                            onPress={() => {
                              sheetRef.current?.dismiss();
                              onEdit(item);
                            }}
                          >
                            <Ionicons name="create-outline" size={15} color={CART_INK.link} />
                            <Text style={styles.actionLinkText}>Edit</Text>
                          </TouchableOpacity>
                        )}
                        {!!onDelete && !item.isDefault && (
                          <TouchableOpacity
                            style={styles.actionLink}
                            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                            onPress={() => onDelete(item.id)}
                          >
                            <Ionicons name="trash-outline" size={15} color="#B42318" />
                            <Text style={[styles.actionLinkText, { color: "#B42318" }]}>Delete</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </BottomSheetScrollView>
        </View>
      </BottomSheetModal>
    );
  }
);

ChangeAddressSheet.displayName = "ChangeAddressSheet";

export default ChangeAddressSheet;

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
  listContent: {
    paddingHorizontal: 16,
    gap: 10,
  },
  addNewCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#C9B2AF",
    backgroundColor: "#FFFFFF",
  },
  addNewText: {
    ...CART_TYPE.heading,
    color: CART_INK.brand,
  },
  sectionLabel: {
    ...CART_TYPE.overline,
    color: CART_INK.secondary,
    marginTop: 6,
    paddingHorizontal: 4,
  },
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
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
  radioRing: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#C4B8B4",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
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
  cardContent: {
    flex: 1,
    gap: 6,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  name: {
    ...CART_TYPE.title,
    fontWeight: "600",
    flexShrink: 1,
  },
  defaultPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "#E6F4EA",
    borderRadius: 999,
    paddingLeft: 5,
    paddingRight: 8,
    paddingVertical: 2,
  },
  defaultPillText: {
    ...CART_TYPE.caption,
    fontWeight: "600",
    color: CART_INK.success,
  },
  addressText: {
    ...CART_TYPE.label,
  },
  phoneText: {
    ...CART_TYPE.value,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F2ECE7",
  },
  actionLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  actionLinkText: {
    ...CART_TYPE.link,
  },
});
