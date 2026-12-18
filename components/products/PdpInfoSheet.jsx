import React, { useCallback, forwardRef } from "react";
import { View, Text, Pressable } from "react-native";
import { BottomSheetModal, BottomSheetScrollView, BottomSheetBackdrop } from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_BACKGROUND_STYLE,
  DRAWER_WRAPPER_STYLE,
  DRAWER_HEADER_STYLE,
  DRAWER_TITLE_STYLE,
  DRAWER_CLOSE_STYLE,
} from "@/constants/drawerStyles";
import { createPdpStyleSheet } from "@/utils/pdpStyles";

const Section = ({ title, children, description }) => (
  <View style={styles.section}>
    {title ? <Text style={styles.sectionTitle}>{title}</Text> : null}
    {description ? <Text style={styles.description}>{description}</Text> : null}
    {children}
  </View>
);

const ImageItem = ({ src, label, wide = false }) => (
  <View style={styles.imageItem}>
    {label ? <Text style={styles.imageLabel}>{label}</Text> : null}
    <View style={styles.imageContainer}>
      <Image source={{ uri: src }} style={[styles.image, wide && styles.wideImage]} contentFit="contain" />
    </View>
  </View>
);

const InnerImageItem = ({ src }) => (
  <View style={styles.outerImageContainer}>
    <View style={styles.innerImageContainer}>
      <Image source={{ uri: src }} style={styles.wideImage} contentFit="contain" />
    </View>
  </View>
);

const PdpInfoSheet = forwardRef(({ type, onClose }, ref) => {
  const insets = useSafeAreaInsets();
  const renderBackdrop = useCallback(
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

  const getTitle = () => {
    switch (type) {
      case "metal": return "Metal";
      case "dimension": return "Dimension";
      case "diamond": return "Diamond";
      case "gemstone": return "Gemstone";
      case "other_material": return "Other Material";
      default: return "";
    }
  };

  const renderContent = () => {
    switch (type) {
      case "metal":
        return (
          <>
            <Section title="Karat">
              <View style={{ width: "100%" }}>
                <ImageItem wide src="https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Frame_1437257497_1_c572a805-3945-45f8-bf40-c47876e90aed.png" />
              </View>
            </Section>
            <Section title="Color">
              <View style={{ width: "100%" }}>
                <ImageItem wide src="https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Frame_1437257497_a6e4ef63-b2e7-4278-8c32-38b167679ebd.png" />
              </View>
            </Section>
            <Section title="Net Wt." description="Net Wt. indicates only the weight of Metal from the Total Weight of the jewelry." />
          </>
        );
      case "dimension":
        return (
          <>
            <Section>
              <View style={styles.row}>
                <ImageItem label="Height" src="https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Frame_1437257497_ef0e1883-fce6-4ae5-8f5f-7d767cc4a343.png" />
                <ImageItem label="Width" src="https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Frame_1437257497_4df01e1c-7846-4b7d-a1ae-48e44907e308.png" />
              </View>
            </Section>
            <Section title="Gross Wt." description="Gross Weight indicates the total weight of the jewelry, including the metal, diamonds, gemstones, and all other components used in the piece." />
          </>
        );
      case "diamond":
        return (
          <>
            <Section title="Position">
              <InnerImageItem src="https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Frame_1437257503_e5b7f116-3848-44e1-b838-e3691c85d5a2.png" />
            </Section>
            <Section title="Quality">
              <InnerImageItem src="https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Frame_1437257505_d217c271-1e27-4513-b571-c6464e313e2b.png" />
            </Section>
            <Section title="Shape">
              <InnerImageItem src="https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Frame_1437257506_6987bc69-acbf-4dfb-b2e0-df136b4f6ed5.png" />
            </Section>
            <Section title="Quantity" description="Quantity indicates the total number of Diamonds used in the jewelry." />
            <Section title="Carat" description="Carat (ct) is the standard unit of measurement used to indicate the weight of Diamonds used in the jewelry." />
          </>
        );
      case "gemstone":
        return (
          <>
            <Section title="Color">
              <InnerImageItem src="https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Frame_1437257506_1_8d9ce413-b8c0-4273-865c-f77702ff25bb.png" />
            </Section>
            <Section title="Shape">
              <InnerImageItem src="https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Frame_1437257506_6987bc69-acbf-4dfb-b2e0-df136b4f6ed5.png" />
            </Section>
            <Section title="Quantity" description="Quantity indicates the total number of Gemstones used in the jewelry." />
            <Section title="Carat" description="Carat (ct) is the standard unit of measurement used to indicate the weight of Gemstones used in the jewelry." />
          </>
        );
      case "other_material":
        return (
          <>
            <Section title="Material">
              <View style={{ backgroundColor: "#F8F8F8", borderRadius: 12, padding: 14, borderWidth: 1, borderColor: "#EAE6E2" }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 16 }}>
                  <View style={{ alignItems: "center", gap: 6, flex: 1 }}>
                    <Image source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Beads.png?v=1789534110" }} style={{ width: 48, height: 48 }} contentFit="contain" />
                    <Text style={styles.chipText}>Beads</Text>
                  </View>
                  <View style={{ alignItems: "center", gap: 6, flex: 1 }}>
                    <Image source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Pearl_image_1.png?v=1789534160" }} style={{ width: 48, height: 48 }} contentFit="contain" />
                    <Text style={styles.chipText}>Pearl</Text>
                  </View>
                  <View style={{ alignItems: "center", gap: 6, flex: 1 }}>
                    <Image source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Enamel.png?v=1789534130" }} style={{ width: 48, height: 48 }} contentFit="contain" />
                    <Text style={styles.chipText}>Enamel</Text>
                  </View>
                  <View style={{ alignItems: "center", gap: 6, flex: 1 }}>
                    <Image source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/image_3180_7ff2e5b2-b526-4152-a7d7-d13acddcca92.png?v=1789534058" }} style={{ width: 48, height: 48 }} contentFit="contain" />
                    <Text style={styles.chipText}>Steel</Text>
                  </View>
                </View>
                <View style={{ alignItems: "center", gap: 6 }}>
                  <View style={{ flexDirection: "row", justifyContent: "center", gap: 12 }}>
                    <Image source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Evil-Eye-1.png?v=1789534188" }} style={{ width: 44, height: 44 }} contentFit="contain" />
                    <Image source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Evil-Eye-2.png?v=1789534200" }} style={{ width: 44, height: 44 }} contentFit="contain" />
                  </View>
                  <Text style={styles.chipText}>Evil Eye</Text>
                </View>
              </View>
            </Section>
            <Section title="Color" description="Color indicates the color of Other material used in the Jewelry." />
            <Section title="Quantity" description="Quantity indicates the total number of Other material used in the Jewelry." />
            <Section title="Weight" description="Weight indicates the total weight of Other material used in the Jewelry." />
          </>
        );
      default:
        return null;
    }
  };

  const handleClosePress = useCallback(() => {
    if (ref && typeof ref !== "function" && ref.current?.dismiss) {
      ref.current.dismiss();
    } else {
      onClose?.();
    }
  }, [ref, onClose]);

  return (
    <BottomSheetModal
      ref={ref}
      // One snap point: with two (60% / 85%) the first swipe on the content dragged the sheet
      // up to 85% instead of scrolling, and swiping back down snapped it to 60%. Same setup
      // as the other scrolling sheets in the app (e.g. schemes): fixed height, no overdrag.
      snapPoints={["85%"]}
      enableDynamicSizing={false}
      enableOverDrag={false}
      enablePanDownToClose
      handleComponent={null}
      backdropComponent={renderBackdrop}
      containerStyle={DRAWER_CONTAINER_STYLE}
      backgroundStyle={DRAWER_BACKGROUND_STYLE}
      onDismiss={onClose}
    >
      <View style={DRAWER_WRAPPER_STYLE}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>{getTitle()}</Text>
          <Pressable hitSlop={8} style={styles.sheetClose} onPress={handleClosePress} accessibilityLabel="Close Drawer">
            <Ionicons name="close" size={20} color="#270F05" />
          </Pressable>
        </View>
        <BottomSheetScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(40, insets.bottom + 16) }]} showsVerticalScrollIndicator={false}>
          {renderContent()}
        </BottomSheetScrollView>
      </View>
    </BottomSheetModal>
  );
});

PdpInfoSheet.displayName = "PdpInfoSheet";

export default PdpInfoSheet;

const styles = createPdpStyleSheet({
  chipText: { fontSize: 12, color: "#27272A", fontFamily: "Figtree" },
  sheetHeader: DRAWER_HEADER_STYLE,
  sheetTitle: DRAWER_TITLE_STYLE,
  sheetClose: DRAWER_CLOSE_STYLE,
  scrollContent: {
    padding: 14,
    paddingBottom: 40,
    gap: 12,
  },
  section: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
  },
  sectionTitle: {
    fontFamily: "Figtree",
    fontWeight: "600",
    fontSize: 15,
    color: "#270F05",
    marginBottom: 8,
    includeFontPadding: false,
  },
  description: {
    fontFamily: "Figtree",
    fontWeight: "400",
    fontSize: 13,
    color: "#6E5E59",
    lineHeight: 19,
    includeFontPadding: false,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  imageItem: {
    flex: 1,
    alignItems: "center",
  },
  imageLabel: {
    fontFamily: "Figtree",
    fontWeight: "600",
    fontSize: 14,
    color: "#270F05",
    marginBottom: 8,
    textAlign: "center",
    includeFontPadding: false,
  },
  imageContainer: {
    width: "100%",
    backgroundColor: "#F8F8F8",
    borderWidth: 1,
    borderColor: "#EAE6E2",
    borderRadius: 12,
    padding: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  outerImageContainer: {
    backgroundColor: "#F8F8F8",
    borderWidth: 1,
    borderColor: "#EAE6E2",
    borderRadius: 12,
    padding: 12,
    width: "100%",
  },
  innerImageContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 8,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  image: {
    width: "100%",
    aspectRatio: 1
  },
  wideImage: {
    width: "100%",
    aspectRatio: 2.1,
  },
});
