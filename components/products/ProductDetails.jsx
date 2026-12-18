import React, { useRef, useState } from "react";
import { View, Text, Pressable, Platform } from "react-native";
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import Toast from 'react-native-toast-message';
import RenderHTML from "react-native-render-html";
import { useWindowDimensions } from "react-native";
import { COLORS } from "@/constants/colors";
import { TYPOGRAPHY } from "@/constants/typography";
import PdpInfoSheet from "./PdpInfoSheet";
import { createPdpStyleSheet, pdpIosValue } from "@/utils/pdpStyles";

const mapShapeCode = (code) => {
  if (!code || code === "NA") return null;
  const maps = {
    "PR": "Princess",
    "RD": "Round",
    "MQ": "Marquise",
    "OV": "Oval",
    "PE": "Pear",
    "EM": "Emerald",
    "CU": "Cushion",
    "HE": "Heart",
    "RA": "Radiant",
    "AS": "Asscher"
  };
  return maps[code.toUpperCase()] || code;
};

const parseProductDetails = (variant) => {
  if (!variant) {
    return {
      metal: {},
      grossWeight: null,
      dimensions: {},
      diamonds: [],
      gemstones: [],
      otherMaterials: [],
      variantConfigMaterial: null,
    };
  }

  const metafields = variant.metafields || {};
  let compsList = [];
  try {
    const raw = metafields?.components;
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    compsList = parsed?.components || (Array.isArray(parsed) ? parsed : []);
  } catch (e) {}

  const components = compsList;

  // 1. Identify Components & Multi-Metal (matching website logic)
  const isMetal = (name) => {
    const g = String(name || "").trim().toLowerCase();
    return g.includes("gold") || g.includes("platin") || g.includes("silver");
  };

  const metalComps = components.filter(c => isMetal(c?.item_group_name));
  const isMultiMetal = metalComps.length > 1;

  // Context to determine gold tone (Rose, Yellow, White)
  const allContext = [
    variant?.selectedOptions?.find(o => o?.name?.toLowerCase() === "color")?.value,
    variant?.color,
    metafields?.metal_color,
    variant?.title,
    ...(variant?.selectedOptions || []).map(o => o?.value),
  ].filter(Boolean).join(" ").toLowerCase();

  let goldTone = "Rose Gold";
  if (allContext.includes("rose")) goldTone = "Rose Gold";
  else if (allContext.includes("yellow")) goldTone = "Yellow Gold";
  else if (allContext.includes("white")) goldTone = "White Gold";

  let displayPurity = metafields.metal_purity;
  let displayColor = (metafields.metal_color && metafields.metal_color.trim() !== "") ? metafields.metal_color :
    (variant.selectedOptions?.find(o => o.name?.toLowerCase().includes("color"))?.value ||
      (variant.title?.toLowerCase().includes("rose") ? "Rose Gold" :
        variant.title?.toLowerCase().includes("white") ? "White Gold" :
          variant.title?.toLowerCase().includes("platinum") ? "Platinum" : "Yellow Gold"));
  let displayNetWeight = metafields.metal_weight;

  if (isMultiMetal) {
    const hasPt = metalComps.some(m => String(m.item_group_name).toLowerCase().includes("platin"));
    const hasAu = metalComps.some(m => String(m.item_group_name).toLowerCase().includes("gold"));

    const purities = [];
    metalComps.forEach(m => {
      const g = String(m.item_group_name || "").toLowerCase();
      if (g.includes("platin")) {
        purities.push(m.karat_code ? m.karat_code + " PLT" : "950 PLT");
      } else if (g.includes("gold") && m.karat_code) {
        purities.push(m.karat_code + "KT");
      } else if (g.includes("silver")) {
        purities.push(m.karat_code ? m.karat_code + " Silver" : "Silver");
      }
    });
    if (purities.length > 0) {
      displayPurity = purities.join(" & ");
    }

    if (hasPt && hasAu) {
      displayColor = "Platinum & " + goldTone;
    }

    const totalWt = metalComps.reduce((sum, m) => sum + (Number(m.weight) || 0), 0);
    if (totalWt > 0) {
      displayNetWeight = Number(totalWt.toFixed(3));
    }
  } else if (metalComps.length === 1) {
    const m = metalComps[0];
    const g = String(m.item_group_name || "").toLowerCase();
    if (g.includes("platin")) {
      if (!displayPurity) displayPurity = m.karat_code ? m.karat_code + " PLT" : "950 PLT";
      if (!displayColor || displayColor === "Yellow Gold") displayColor = "Platinum";
    }
    if (!displayNetWeight && m.weight) {
      displayNetWeight = m.weight;
    }
  }

  const gold = components.find(c => c.item_group_name === "Gold");
  if (!displayPurity && gold?.karat_code) {
    const kc = String(gold.karat_code).trim();
    displayPurity = kc === "999" || kc === "995" ? "24KT" : /^\d{3}$/.test(kc) ? kc : `${kc}KT`;
  }
  if (!displayNetWeight && gold?.weight) {
    displayNetWeight = gold.weight;
  }

  if (displayPurity) {
    displayPurity = String(displayPurity)
      .replace(/\bplatinum\b/gi, "PLT")
      .replace(/\bplt\b/gi, "PLT")
      .replace(/(\d+)\s*kt\b/gi, "$1KT")
      .replace(/(\d+)\s*k\b/gi, "$1KT");
  }

  if (displayColor) {
    displayColor = String(displayColor)
      .replace(/\bplt\b/gi, "Platinum");
  }

  // 2. Map Diamonds (Web Style)
  let diamondList = [];
  if (Array.isArray(metafields.diamonds) && metafields.diamonds.length > 0) {
    diamondList = metafields.diamonds.map(d => ({
      ...d,
      shape: mapShapeCode(d.shape) || d.shape
    }));
  } else {
    const diamonds = components.filter(c => c.item_group_name === "Diamond");
    diamondList = diamonds.map(d => ({
      quality: (d.quality_code && d.stone_color_code) ? d.quality_code + ", " + d.stone_color_code : d.quality_code,
      shape: mapShapeCode(d.shape_code),
      pieces: d.pieces,
      weight: d.weight
    }));
  }

  // 3. Map Gemstones
  let gemstoneList = [];
  if (Array.isArray(metafields.gemstones) && metafields.gemstones.length > 0) {
    gemstoneList = metafields.gemstones.map(g => ({
      ...g,
      shape: mapShapeCode(g.shape) || g.shape
    }));
  } else {
    const gemstones = components.filter(c => c.item_group_name !== "Gold" && c.item_group_name !== "Diamond" && c.item_group_name !== "NA" && !String(c.item_group_name || "").toLowerCase().includes("platin") && !String(c.item_group_name || "").toLowerCase().includes("silver"));
    gemstoneList = gemstones.map(g => ({
      color: g.stone_color_code || g.item_group_name,
      shape: mapShapeCode(g.shape_code),
      pieces: g.pieces,
      weight: g.weight
    }));
  }

  // 4. Map Other Materials (beads, evil eye, steel, flexi belt, etc. - matching website logic)
  let config = {};
  try {
    config = typeof metafields?.variant_config === "string"
      ? JSON.parse(metafields.variant_config || "{}")
      : (metafields?.variant_config || {});
  } catch (e) { }

  let otherMaterialList = [];
  if (Array.isArray(metafields.otherMaterials) && metafields.otherMaterials.length > 0) {
    otherMaterialList = metafields.otherMaterials.filter(m => {
      const mat = String(m?.material || "").toLowerCase();
      return !mat.includes("platin") && !mat.includes("gold") && !mat.includes("silver");
    });
  } else {
    const otherComps = components.filter(c => {
      const name = String(c?.item_group_name || "").toLowerCase();
      return name && !name.includes("gold") && !name.includes("platin") && !name.includes("silver") && !name.includes("diamond") && !name.includes("color stone") && !name.includes("gemstone") && name !== "na";
    });
    otherMaterialList = otherComps.map(c => ({
      material: c.item_group_name,
      color: c.stone_color_code && c.stone_color_code !== "NA" ? c.stone_color_code : "",
      pieces: c.pieces || "1",
      weight: c.weight || "0",
    }));
  }

  let hasVariantConfigMaterial = Boolean(
    config.additional_item_type ||
    (config.additional_item_charges && Number(config.additional_item_charges) > 0)
  );
  let additionalType = config.additional_item_type || "";
  let additionalWeight = config.additional_item_weight || "";

  // Smart fallback if variant_config is not embedded in metafields:
  const grossNum = parseFloat(metafields.gross_weight || "0");
  const metalNum = parseFloat(displayNetWeight || "0");
  const diamondWeightGrams = diamondList.reduce((acc, d) => acc + (parseFloat(d.weight) || 0), 0) * 0.2;
  if (!hasVariantConfigMaterial && otherMaterialList.length === 0 && grossNum > 0 && metalNum > 0 && (grossNum - metalNum) >= 1) {
    const weightDiff = (grossNum - metalNum - diamondWeightGrams).toFixed(2);
    if (parseFloat(weightDiff) > 0) {
      hasVariantConfigMaterial = true;
      additionalType = (variant?.title?.toLowerCase().includes("bracelet") || variant?.title?.toLowerCase().includes("flexi") || variant?.sku?.toLowerCase().includes("mbr"))
        ? "Flexi-Belt"
        : "Other Material";
      additionalWeight = weightDiff;
    }
  }

  const variantConfigMaterial = hasVariantConfigMaterial ? {
    material: additionalType || "Other Material",
    weight: additionalWeight || "0"
  } : null;

  return {
    metal: {
      purity: displayPurity || "-",
      color: displayColor || "-",
      weight: displayNetWeight || "0",
      isMultiMetal,
      metalComps,
      goldTone,
    },
    grossWeight: metafields.gross_weight || "0",
    dimensions: {
      height: metafields.top_height || metafields.height || metafields.product_height || metafields.dimension_height || metafields?.dimension?.height || variant?.height || null,
      width: metafields.top_width || metafields.width || metafields.product_width || metafields.dimension_width || metafields?.dimension?.width || variant?.width || null,
    },
    diamonds: diamondList,
    gemstones: gemstoneList,
    otherMaterials: otherMaterialList,
    variantConfigMaterial,
  };
};

const InfoCard = ({ title, icon, children, fullWidth, onInfoPress }) => (
  <View style={[styles.card, fullWidth && styles.fullWidthCard]}>
    <View style={styles.cardHeader}>
      <View style={styles.cardTitleRow}>
        <Image source={icon} style={{ width: 18, height: 18 }} contentFit="contain" />
        <Text style={styles.cardTitle}>{title}</Text>
      </View>
      {onInfoPress ? (
        <Pressable
          onPress={onInfoPress}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`${title} information`}
          style={({ pressed }) => [pressed && { opacity: 0.6 }]}
        >
          <Ionicons name="information-circle-outline" size={19} color={COLORS.primary} />
        </Pressable>
      ) : (
        <Ionicons name="information-circle-outline" size={19} color={COLORS.primary} />
      )}
    </View>
    <View style={styles.cardBody}>
      {children}
    </View>
  </View>
);

const DetailRow = ({ label, value, color }) => (
  <View style={styles.detailRow}>
    <Text style={styles.detailLabel}>{label}</Text>
    <Text style={[styles.detailValue, color && { color }]}>{value}</Text>
  </View>
);

const ProductDetails = ({ variant, sku, description }) => {
  const { width } = useWindowDimensions();
  const sheetRef = useRef(null);
  const [activeSheetType, setActiveSheetType] = useState(null);

  const handleInfoPress = (type) => {
    setActiveSheetType(type);
    requestAnimationFrame(() => {
      sheetRef.current?.present();
    });
  };

  const handleCopySKU = async () => {
    if (!sku) return;
    await Clipboard.setStringAsync(sku);
    Toast.show({
      type: 'success',
      text1: 'SKU Copied',
      text2: `${sku} has been copied to your clipboard.`,
      position: 'bottom',
    });
  };

  if (!variant) return null;

  const data = parseProductDetails(variant);
  const isSmallDiamonds = (data.diamonds?.length || 0) < 2;
  const isSmallGemstones = (data.gemstones?.length || 0) < 2;
  const groupStonesSideBySide = isSmallDiamonds && isSmallGemstones;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.heading}>Product Details</Text>
        <View style={styles.skuRow}>
          <Text style={styles.sku}>SKU: {sku}</Text>
          <Pressable style={styles.copyBtn} onPress={handleCopySKU}>
            <Ionicons name="copy-outline" size={14} color={COLORS.gray500} />
          </Pressable>
        </View>
      </View>

      <View style={styles.grid}>
        {/* METAL */}
        <InfoCard title="METAL" icon={require("@/assets/meta.svg")} onInfoPress={() => handleInfoPress("metal")}>
          <DetailRow label="Purity" value={data.metal?.purity || "-"} />
          <DetailRow label="Color" value={data.metal?.color || "-"} />
          {data.metal?.isMultiMetal ? (
            <>
              {data.metal.metalComps.map((m, idx) => {
                const g = String(m.item_group_name || "").toLowerCase();
                let label = "Metal Wt";
                if (g.includes("platin")) label = "PLT Wt";
                else if (g.includes("gold")) label = (data.metal.goldTone || "Gold") + " Wt";
                else if (g.includes("silver")) label = "Silver Wt";
                else if (m.item_group_name) label = m.item_group_name + " Wt";
                return (
                  <DetailRow key={"multi-metal-" + idx} label={label} value={m.weight + " g"} />
                );
              })}
              {data.metal?.weight ? (
                <DetailRow label="Net Wt" value={data.metal.weight + " g"} />
              ) : null}
            </>
          ) : (
            <DetailRow label="Net Wt" value={data.metal?.weight ? data.metal.weight + " g" : "-"} />
          )}
        </InfoCard>

        {/* DIMENSION */}
        <InfoCard title="DIMENSION" icon={require("@/assets/dimension.svg")} onInfoPress={() => handleInfoPress("dimension")}>
          {data.dimensions?.height && <DetailRow label="Height" value={`${data.dimensions.height} mm`} />}
          {data.dimensions?.width && <DetailRow label="Width" value={`${data.dimensions.width} mm`} />}
          <DetailRow label="Gross Wt" value={data.grossWeight ? `${data.grossWeight} g` : "-"} />
        </InfoCard>

        {/* DIAMOND */}
        {data.diamonds && data.diamonds.length > 0 && (
          <InfoCard title="DIAMOND" icon={require("@/assets/diamond.svg")} fullWidth={!groupStonesSideBySide || !(data.gemstones && data.gemstones.length > 0)} onInfoPress={() => handleInfoPress("diamond")}>
            <View style={groupStonesSideBySide ? styles.cardBody : styles.tableRow}>
              {groupStonesSideBySide ? (
                // Display as standard rows
                data.diamonds.map((d, i) => (
                  <View key={i} style={styles.cardBody}>
                    <DetailRow label="Quality" value={d.quality} />
                    <DetailRow label="Shape" value={d.shape} />
                    <DetailRow label="Quantity" value={`${d.pieces}pcs`} />
                    <DetailRow label="Carat" value={`${d.weight}ct`} />
                  </View>
                ))
              ) : (
                // Display as full-width table
                <>
                  <View style={styles.tableLabelCol}>
                    <Text style={styles.tableLabel}>Quality :</Text>
                    <Text style={styles.tableLabel}>Shape :</Text>
                    <Text style={styles.tableLabel}>Quantity :</Text>
                    <Text style={styles.tableLabel}>Carat :</Text>
                  </View>
                  {data.diamonds.map((d, i) => (
                    <View key={i} style={styles.tableValueCol}>
                      <Text style={styles.tableValue}>{d.quality}</Text>
                      <Text style={styles.tableValue}>{d.shape}</Text>
                      <Text style={styles.tableValue}>{d.pieces}pcs</Text>
                      <Text style={styles.tableValue}>{d.weight}ct</Text>
                    </View>
                  ))}
                </>
              )}
            </View>
          </InfoCard>
        )}

        {/* GEMSTONE */}
        {data.gemstones && data.gemstones.length > 0 && (
          <InfoCard title="GEMSTONE" icon={require("@/assets/gemstone.svg")} fullWidth={!groupStonesSideBySide} onInfoPress={() => handleInfoPress("gemstone")}>
            <View style={groupStonesSideBySide ? styles.cardBody : styles.tableRow}>
              {groupStonesSideBySide ? (
                // Display as standard rows
                data.gemstones.map((g, i) => (
                  <View key={i} style={styles.cardBody}>
                    <DetailRow label="Color" value={g.color} />
                    <DetailRow label="Shape" value={g.shape} />
                    <DetailRow label="Quantity" value={`${g.pieces}pcs`} />
                    <DetailRow label="Carat" value={`${g.weight}ct`} />
                  </View>
                ))
              ) : (
                // Display as full-width table
                <>
                  <View style={styles.tableLabelCol}>
                    <Text style={styles.tableLabel}>Color</Text>
                    <Text style={styles.tableLabel}>Shape</Text>
                    <Text style={styles.tableLabel}>Quantity</Text>
                    <Text style={styles.tableLabel}>Carat</Text>
                  </View>
                  {data.gemstones.map((g, i) => (
                    <View key={i} style={styles.tableValueCol}>
                      <Text style={styles.tableValue}>{g.color}</Text>
                      <Text style={styles.tableValue}>{g.shape}</Text>
                      <Text style={styles.tableValue}>{g.pieces}pcs</Text>
                      <Text style={styles.tableValue}>{g.weight}ct</Text>
                    </View>
                  ))}
                </>
              )}
            </View>
          </InfoCard>
        )}

        {/* OTHER MATERIAL */}
        {(Boolean(data?.otherMaterials?.length > 0) || Boolean(data?.variantConfigMaterial)) && (
          <InfoCard 
            title="OTHER MATERIAL" 
            icon={require("@/assets/other_material.svg")} 
            fullWidth 
            onInfoPress={() => handleInfoPress("other_material")}
          >
            {data?.otherMaterials?.length > 0 ? (
              data.otherMaterials.map((m, i) => (
                <View key={`other-mat-${i}`} style={[styles.cardBody, i > 0 && { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E5E7EB' }]}>
                  <DetailRow label="Material" value={m.material || "-"} />
                  <DetailRow label="Color" value={m.color || "-"} />
                  <DetailRow label="Quantity" value={`${m.pieces || "1"}pcs`} />
                  <DetailRow label="Weight" value={`${m.weight || "0"}g`} />
                </View>
              ))
            ) : data.variantConfigMaterial ? (
              <View style={styles.cardBody}>
                <DetailRow label="Material" value={data.variantConfigMaterial.material} />
                <DetailRow label="Weight" value={`${data.variantConfigMaterial.weight} gm`} />
              </View>
            ) : null}
          </InfoCard>
        )}
      </View>

      <PdpInfoSheet 
        ref={sheetRef} 
        type={activeSheetType} 
        onClose={() => setActiveSheetType(null)} 
      />
    </View>
  );
};

export default ProductDetails;

const noShadowStyle = {
  shadowOpacity: 0,
  shadowRadius: 0,
  shadowOffset: { width: 0, height: 0 },
  elevation: 0,
  ...(Platform.OS === "web" ? { boxShadow: "none" } : {}),
};

const styles = createPdpStyleSheet({
  container: {
    paddingHorizontal: 16,
    backgroundColor: COLORS.white,
    marginTop: 0,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  heading: {
    ...TYPOGRAPHY.h2,
    fontFamily: Platform.OS === "web" ? "Abhaya Libre" : "AbhayaLibre-Bold",
    fontSize: 20,
    lineHeight: 26,
    ...(Platform.OS === "web" ? { fontWeight: "700" } : {}),
  },
  skuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sku: {
    fontFamily: "Figtree",
    fontSize: 10.5,
    color: "#7A6E68",
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: 'space-between',
    gap: 12,
  },
  card: {
    width: "48%",
    backgroundColor: COLORS.gray50,
    borderRadius: 20,
    padding: 16,
    ...noShadowStyle,
  },
  fullWidthCard: {
    width: "100%",
    backgroundColor: COLORS.gray50,
    borderRadius: 20,
    padding: 16,
    marginTop: 4,
    ...noShadowStyle,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
    color: "#270F05",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  cardBody: {
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 3,
  },
  detailLabel: {
    fontFamily: "Figtree",
    fontSize: 12,
    color: "#7A6E68",
    fontWeight: '400',
  },
  detailValue: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    color: "#270F05",
    fontWeight: "500",
  },
  stoneDivider: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.gray200,
  },
  descContainer: {
    marginTop: 24,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.gray50,
  },
  descText: {
    fontFamily: "Figtree",
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.gray600,
  },
  readMore: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "600",
    color: "#270F05",
    marginTop: 8,
    textDecorationLine: 'underline',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  tableLabelCol: {
    width: '30%',
    gap: 12,
  },
  tableValueCol: {
    flex: 1,
    gap: 12,
    alignItems: 'center',
  },
  tableLabel: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    color: "#7A6E68",
    fontWeight: '500',
    height: pdpIosValue(18, 3),
  },
  tableValue: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    color: "#270F05",
    fontWeight: "500",
    height: pdpIosValue(18, 3),
  }
});
