import React, { forwardRef, useImperativeHandle, useRef, useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { BottomSheetModal, BottomSheetBackdrop, BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_BACKGROUND_STYLE,
  DRAWER_WRAPPER_STYLE,
  DRAWER_HEADER_STYLE,
  DRAWER_TITLE_STYLE,
  DRAWER_CLOSE_STYLE,
} from "@/constants/drawerStyles";

const QuantitySelectionSheet = forwardRef(({ onSelect }, ref) => {
  const insets = useSafeAreaInsets();
  const sheetRef = useRef(null);
  const snapPoints = useMemo(() => ["40%"], []);
  const [quantities] = useState(Array.from({ length: 10 }, (_, i) => i + 1));

  useImperativeHandle(ref, () => ({
    present() {
      requestAnimationFrame(() => sheetRef.current?.present());
    },
    dismiss() {
      sheetRef.current?.dismiss();
    }
  }));

  const renderBackdrop = (props) => (
    <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} pressBehavior="close" style={[props.style, DRAWER_BACKDROP_STYLE]} />
  );

  const handleSelect = (qty) => {
    if (onSelect) onSelect(qty);
    sheetRef.current?.dismiss();
  };

  return (
    <BottomSheetModal
      ref={sheetRef}
      index={0}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      handleComponent={null}
      backdropComponent={renderBackdrop}
      containerStyle={DRAWER_CONTAINER_STYLE}
      backgroundStyle={styles.sheetBackground}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Select Quantity</Text>
          <TouchableOpacity
            style={styles.closeBtn}
            hitSlop={8}
            accessibilityLabel="Close Drawer"
            onPress={() => sheetRef.current?.dismiss()}
          >
            <Ionicons name="close" size={20} color="#270F05" />
          </TouchableOpacity>
        </View>

        <BottomSheetScrollView contentContainerStyle={[styles.optionsContent, { paddingBottom: Math.max(40, insets.bottom + 16) }]}>
          {quantities.map((qty) => (
            <TouchableOpacity 
              key={qty} 
              style={styles.optionBtn}
              onPress={() => handleSelect(qty)}
            >
              <Text style={styles.optionText}>{qty}</Text>
            </TouchableOpacity>
          ))}
        </BottomSheetScrollView>
      </View>
    </BottomSheetModal>
  );
});

QuantitySelectionSheet.displayName = "QuantitySelectionSheet";

export default QuantitySelectionSheet;

const styles = StyleSheet.create({
  sheetBackground: { ...DRAWER_BACKGROUND_STYLE, backgroundColor: "#F8F8F8" },
  container: { ...DRAWER_WRAPPER_STYLE, backgroundColor: "#F8F8F8" },
  optionsContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 40,
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 10,
    rowGap: 10,
  },
  header: { ...DRAWER_HEADER_STYLE, backgroundColor: "#FFFFFF", marginBottom: 12 },
  title: DRAWER_TITLE_STYLE,
  closeBtn: DRAWER_CLOSE_STYLE,
  optionBtn: {
    width: 60,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8E2DF',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  optionText: {
    fontFamily: 'Figtree',
    fontSize: 14.5,
    lineHeight: 20,
    color: '#270F05',
    fontWeight: '600',
    textAlign: 'center',
    includeFontPadding: false,
  }
});
