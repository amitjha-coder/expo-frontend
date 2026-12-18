import { useState, useMemo, useEffect } from "react";
import { fetchLocalRates } from "@/lib/api";
import { Platform, View, Text, Pressable } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { COLORS } from "@/constants/colors";
import { TYPOGRAPHY } from "@/constants/typography";
import { createPdpStyleSheet, pdpIosValue } from "@/utils/pdpStyles";

// Folder-tab colours: the active tab shares the card colour; the inactive tab is light grey.
const CARD_BG = COLORS.gray50;
const TAB_INACTIVE_BG = "#F1F1F1";
const TAB_RADIUS = 20;



const PriceRow = ({ label, final, original }) => {
  let mainLabel = label;
  let discountBadge = null;

  let pureText = typeof label === 'string' ? label.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : label;

  const match = pureText?.match(/^(.*?)\s*[-:]?\s*(\d+% OFF)$/i);
  if (match) {
    mainLabel = match[1]?.trim();
    discountBadge = match[2];
  } else {
    mainLabel = pureText;
  }

  return (
    <View style={pt.row}>
      <View style={pt.labelCol}>
        <Text style={pt.label}>{mainLabel}</Text>
        {Boolean(discountBadge) && (
          <View style={pt.badge}>
            <Text style={pt.badgeText}>{discountBadge.toUpperCase()}</Text>
          </View>
        )}
      </View>

      <View style={pt.valueCol}>
        {original && original !== final && (
          <Text style={pt.oldValue}>{original}</Text>
        )}
        <Text style={pt.finalValue}>{final}</Text>
      </View>
    </View>
  );
};

const PriceBreakup = ({ data, activeVariant, diamondDiscount, makingDiscount }) => {
  if (!data?.price || !Array.isArray(data.price)) {
    const priceStr = activeVariant?.price ? `₹${Number(activeVariant.price).toLocaleString()}` : "N/A";
    return (
      <View style={pt.tabContent}>
        <PriceRow label="Product Price" final={priceStr} />
        <View style={pt.totalRow}>
          <Text style={pt.totalLabel}>Total</Text>
          <Text style={pt.totalValue}>{priceStr}</Text>
        </View>
      </View>
    );
  }

  const raw = data.raw_breakup || {};

  let fallbackPcs = 0;

  if (activeVariant?.metafields) {
    const metafields = activeVariant.metafields;
    if (Array.isArray(metafields.diamonds) && metafields.diamonds.length > 0) {
      metafields.diamonds.forEach(d => {
        fallbackPcs += Number(d.pieces || 0);
      });
    } else if (metafields.components?.components) {
      metafields.components.components.forEach(c => {
        if (c.item_group_name === 'Diamond') {
          fallbackPcs += Number(c.pieces || 0);
        }
      });
    }
  }

  const mappedPrice = data.price.map(item => {
    let pureText = typeof item.label === 'string' ? item.label.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : item.label;
    const textLower = pureText.toLowerCase();

    // Identify Diamond Row -> format as "VVS/VS, E-F (16 Pcs.)" (matching website exactly)
    if ((textLower.includes('vvs') || textLower.includes('vs') || textLower.includes('si') || textLower.includes('e-f') || textLower.includes('i-j') || textLower.includes('diamond')) && !textLower.includes('gemstone')) {
      const pcs = raw?.diamond?.pieces || raw?.diamond?.total_pieces || fallbackPcs || '';
      const pcsFormatted = pcs ? `(${pcs} Pcs.)` : '';

      // Determine clarity & color
      const clarity = raw?.diamond?.clarity || data?.comparison?.color?.lucira || activeVariant?.metafields?.diamonds?.[0]?.clarity || 'VVS/VS';
      const color = raw?.diamond?.color || data?.comparison?.clarity?.lucira || activeVariant?.metafields?.diamonds?.[0]?.color || 'E-F';
      const qualityStr = (clarity && color) ? `${clarity}, ${color}` : (clarity || color || 'Diamond');

      pureText = pcsFormatted ? `${qualityStr} ${pcsFormatted}` : qualityStr;

      const discount = item.discount || raw?.diamond?.discount_percent || diamondDiscount;
      if (discount && !pureText.includes('% OFF')) {
        pureText += ` ${String(discount).replace(/%?\s*off/i, '')}% OFF`;
      }
    }

    // Identify Gold Row -> match website "14K Yellow gold (₹8,539/g)" without metal weight
    if (textLower.includes('gold')) {
      pureText = pureText.replace(/\(\s*[\d.]+\s*g\s*@\s*/i, '(');
    }

    // Identify Making Charges Row
    if (textLower.includes('making charge')) {
      const discount = raw?.making_charges?.discount_percent || raw?.making_charge?.discount_percent || makingDiscount;
      if (discount && !pureText.includes('% OFF')) {
        pureText += ` ${discount}% OFF`;
      }
    }

    return {
      ...item,
      label: pureText
    };
  });

  return (
    <View style={pt.tabContent}>
      {mappedPrice.map((item, idx) => (
        <PriceRow
          key={idx}
          label={item.label}
          final={item.value}
          original={item.oldValue}
        />
      ))}

      <View style={pt.totalRow}>
        <Text style={pt.totalLabel}>Total</Text>
        <Text style={pt.totalValue}>{data.grand_total || "₹0"}</Text>
      </View>
    </View>
  );
};

const ComparisonRow = ({ label, lucira, mined, icon, iconType = "Material" }) => (
  <View style={pt.compRow}>
    <View style={pt.compLabelCol}>
      <View style={pt.compLabelWithIcon}>
        {iconType === "Material" ? (
          <MaterialCommunityIcons name={icon} size={16} color="#777" />
        ) : (
          <Ionicons name={icon} size={14} color="#777" />
        )}
        <Text style={pt.compLabel}>{label}</Text>
      </View>
    </View>
    <View style={pt.compValCol}>
      <Text style={pt.compValue}>{lucira}</Text>
    </View>
    <View style={pt.compValCol}>
      <Text style={pt.compValue}>{mined || "-"}</Text>
    </View>
  </View>
);

const PriceComparison = ({ data }) => {
  if (!data?.comparison) return null;

  const comp = data.comparison;

  return (
    <View style={pt.compContent}>
      {/* Header */}
      <View style={pt.compHeader}>
        <View style={pt.compLabelCol}>
          <Text style={[pt.compHeaderText, { textAlign: 'left' }]}>Diamond{'\n'}Comparison</Text>
        </View>
        <View style={pt.compValCol}>
          <Text style={pt.compHeaderText}>Lucira Grown{'\n'}Diamond</Text>
        </View>
        <View style={pt.compValCol}>
          <Text style={pt.compHeaderText}>Mined{'\n'}Diamond</Text>
        </View>
      </View>

      <ComparisonRow
        label="Price"
        lucira={comp.price?.lucira || "-"}
        mined={comp.price?.mined || "-"}
        icon="currency-inr"
      />
      <ComparisonRow
        label="Carat"
        lucira={comp.carat || "-"}
        mined={comp.carat || "-"}
        icon="diamond-stone"
      />
      <ComparisonRow
        label="Clarity"
        lucira={comp.color?.lucira || "-"}
        mined={comp.color?.mined || "-"}
        icon="search-outline"
        iconType="Ionicons"
      />
      <ComparisonRow
        label="Color"
        lucira={comp.clarity?.lucira || "-"}
        mined={comp.clarity?.mined || "-"}
        icon="palette-outline"
      />

      <View style={pt.compFooter}>
        <View style={pt.compLabelCol}>
          <Text style={pt.totalSavingLabel}>Total Saving</Text>
        </View>
        <View style={pt.compValCol}>
          <Text style={pt.savingsText}>{comp.savings || "-"}</Text>
        </View>
        <View style={pt.compValCol}>
          <Text style={pt.minedZero}>₹ 0</Text>
        </View>
      </View>
    </View>
  );
};

const PriceTabs = ({ priceBreakup, hasDiamonds, activeVariant, diamondDiscount, makingDiscount }) => {
  const [tab, setTab] = useState("price");
  const [localRates, setLocalRates] = useState(null);

  useEffect(() => {
    fetchLocalRates()
      .then((rates) => {
        if (rates) setLocalRates(rates);
      })
      .catch((e) => console.warn("Failed to load local rates", e));
  }, []);

  const onPress = (value) => setTab(value);

  // Sourced straight from variant_config or components (matching website logic)
  const platinumInfo = useMemo(() => {
    try {
      let weight = 0;
      let purity = "950";

      const config = typeof activeVariant?.metafields?.variant_config === "string"
        ? JSON.parse(activeVariant.metafields.variant_config || "{}")
        : (activeVariant?.metafields?.variant_config || {});
      if (config.platinum_weight && Number(config.platinum_weight) > 0) {
        weight = Number(config.platinum_weight);
      }

      if (!weight && activeVariant?.metafields?.components) {
        const raw = typeof activeVariant.metafields.components === "string"
          ? JSON.parse(activeVariant.metafields.components)
          : activeVariant.metafields.components;
        const comps = raw?.components || (Array.isArray(raw) ? raw : []);
        const pt = comps.find(c => String(c.item_group_name || "").toLowerCase().includes("platin"));
        if (pt && pt.weight) {
          weight = Number(pt.weight);
          if (pt.karat_code) purity = pt.karat_code;
        }
      }

      if (weight <= 0) return null;

      const rate = Number(
        priceBreakup?.metal_rates?.platinum_price ||
        localRates?.platinum_price ||
        priceBreakup?.raw_breakup?.platinum?.rate_per_gram ||
        6726.60
      );

      return {
        weight,
        purity,
        rate,
        cost: Math.round(weight * rate),
      };
    } catch (e) {
      return null;
    }
  }, [activeVariant, priceBreakup, localRates]);

  const additionalItemInfo = useMemo(() => {
    try {
      const config = typeof activeVariant?.metafields?.variant_config === "string"
        ? JSON.parse(activeVariant.metafields.variant_config || "{}")
        : (activeVariant?.metafields?.variant_config || {});
      const charges = Number(config.additional_item_charges || 0);
      if (config.additional_item_type && charges > 0) {
        return {
          type: config.additional_item_type,
          weight: config.additional_item_weight,
          charges,
        };
      }
    } catch (e) {}

    // Smart fallback matching website logic:
    if (priceBreakup && activeVariant?.price) {
      const parsePrice = (str) => Number(String(str).replace(/[^0-9.-]+/g, "")) || 0;
      const rawTotal = priceBreakup.raw_breakup?.total || parsePrice(priceBreakup.grand_total) || 0;
      const variantPrice = Number(activeVariant.price);
      const diff = variantPrice - rawTotal;
      if (diff >= 100) {
        const charges = Math.round(diff / 1.03);
        const type = (activeVariant?.title?.toLowerCase().includes("bracelet") || activeVariant?.sku?.toLowerCase().includes("mbr"))
          ? "Flexi-Belt"
          : "Other Material";
        return {
          type,
          charges,
        };
      }
    }

    return null;
  }, [activeVariant, priceBreakup]);

  const augmentedPriceBreakup = useMemo(() => {
    if (!priceBreakup) return priceBreakup;

    const parsePrice = (str) => Number(String(str).replace(/[^0-9.-]+/g, "")) || 0;
    const priceRows = [...(priceBreakup.price || [])];

    // 1. Check if platinum row is already present or needs to be inserted (matching website logic)
    const ptIdx = priceRows.findIndex(
      (item) => typeof item.label === "string" && (item.label.toLowerCase().includes("platinum") || item.label.toLowerCase().includes("plt"))
    );

    if (ptIdx === -1 && platinumInfo && platinumInfo.weight > 0 && platinumInfo.cost > 0) {
      const goldIndex = priceRows.findIndex((item) => {
        const lbl = typeof item.label === "string" ? item.label.toLowerCase() : "";
        return lbl.includes("gold") || lbl.includes("kt") || lbl.includes("24k") || lbl.includes("22k") || lbl.includes("18k") || lbl.includes("14k") || lbl.includes("9k") || lbl.includes("999");
      });

      const ptRateFormatted = Math.round(platinumInfo.rate).toLocaleString("en-IN");
      const ptRow = {
        label: "Platinum " + platinumInfo.purity + " (₹" + ptRateFormatted + "/g)",
        value: "₹" + platinumInfo.cost.toLocaleString("en-IN"),
      };

      // Place platinum FIRST before gold row
      if (goldIndex >= 0) {
        priceRows.splice(goldIndex, 0, ptRow);
      } else {
        priceRows.unshift(ptRow);
      }
    }

    // 2. Ensure platinum is ordered BEFORE gold row
    const finalPtIdx = priceRows.findIndex(
      (item) => typeof item.label === "string" && (item.label.toLowerCase().includes("platinum") || item.label.toLowerCase().includes("plt"))
    );
    const finalGoldIdx = priceRows.findIndex((item) => {
      const lbl = typeof item.label === "string" ? item.label.toLowerCase() : "";
      return lbl.includes("gold") || lbl.includes("kt") || lbl.includes("24k") || lbl.includes("22k") || lbl.includes("18k") || lbl.includes("14k") || lbl.includes("9k") || lbl.includes("999");
    });

    if (finalPtIdx >= 0 && finalGoldIdx >= 0 && finalPtIdx > finalGoldIdx) {
      const [ptItem] = priceRows.splice(finalPtIdx, 1);
      priceRows.splice(finalGoldIdx, 0, ptItem);
    }

    // 3. Add Other Material row if applicable
    if (additionalItemInfo) {
      const alreadyHasOther = priceRows.some(
        (item) => typeof item.label === "string" && item.label.toLowerCase().includes("other material")
      );

      if (!alreadyHasOther) {
        const mcIndex = priceRows.findIndex(
          (item) => typeof item.label === "string" && item.label.toLowerCase().includes("making charge")
        );
        const newRow = {
          label: "Other Material",
          value: "₹" + additionalItemInfo.charges.toLocaleString("en-IN")
        };
        if (mcIndex >= 0) {
          priceRows.splice(mcIndex + 1, 0, newRow);
        } else {
          priceRows.push(newRow);
        }

        // Add 3% GST on Other Material to existing GST row
        const gstIndex = priceRows.findIndex(
          (item) => typeof item.label === "string" && item.label.toLowerCase().includes("gst")
        );
        if (gstIndex >= 0) {
          const gstRow = { ...priceRows[gstIndex] };
          const additionalGst = Math.round(additionalItemInfo.charges * 0.03);

          if (gstRow.value) {
            const currentGst = parsePrice(gstRow.value);
            gstRow.value = "₹" + (currentGst + additionalGst).toLocaleString("en-IN");
          }
          if (gstRow.oldValue || gstRow.original_value) {
            const currentOriginalGst = parsePrice(gstRow.oldValue || gstRow.original_value);
            const updatedOriginal = "₹" + (currentOriginalGst + additionalGst).toLocaleString("en-IN");
            gstRow.oldValue = updatedOriginal;
            gstRow.original_value = updatedOriginal;
          }
          priceRows[gstIndex] = gstRow;
        }
      }
    }

    const baseGrandTotal = parsePrice(priceBreakup.grand_total);
    const computedGrandTotal = baseGrandTotal + (additionalItemInfo ? additionalItemInfo.charges + Math.round(additionalItemInfo.charges * 0.03) : 0);
    const finalPrice = Math.max(Number(activeVariant?.price || 0), computedGrandTotal);

    // 4. Ensure GST row perfectly balances with finalPrice so all rows sum exactly to grand_total (matching website logic)
    const gstIdx = priceRows.findIndex(item => typeof item.label === "string" && item.label.toLowerCase().includes("gst"));
    if (gstIdx >= 0) {
      let nonGstSum = 0;
      priceRows.forEach((r, idx) => {
        if (idx !== gstIdx) nonGstSum += parsePrice(r.value || r.final);
      });
      if (finalPrice > nonGstSum) {
        const balancedGst = finalPrice - nonGstSum;
        priceRows[gstIdx] = {
          ...priceRows[gstIdx],
          value: "₹" + balancedGst.toLocaleString("en-IN"),
          final: "₹" + balancedGst.toLocaleString("en-IN"),
        };
      }
    }

    const comparePrice = Number(activeVariant?.compareAtPrice || activeVariant?.compare_price || 0);
    const savingsNum = comparePrice > finalPrice ? comparePrice - finalPrice : 0;

    return {
      ...priceBreakup,
      price: priceRows,
      grand_total: "₹" + finalPrice.toLocaleString("en-IN"),
      total_savings: savingsNum > 0 ? "₹" + savingsNum.toLocaleString("en-IN") : "₹0",
    };
  }, [priceBreakup, additionalItemInfo, platinumInfo, activeVariant]);

    const fallbackSavingsNum = (activeVariant?.compareAtPrice && activeVariant?.price && Number(activeVariant.compareAtPrice) > Number(activeVariant.price))
    ? Number(activeVariant.compareAtPrice) - Number(activeVariant.price)
    : (activeVariant?.compare_price && activeVariant?.price && Number(activeVariant.compare_price) > Number(activeVariant.price))
    ? Number(activeVariant.compare_price) - Number(activeVariant.price)
    : 0;
  const fallbackSavings = fallbackSavingsNum > 0 ? `₹${fallbackSavingsNum.toLocaleString()}` : null;
  const totalSavingsOnJewelry = augmentedPriceBreakup?.total_savings || fallbackSavings;

  const hasComparison = hasDiamonds && augmentedPriceBreakup?.comparison && augmentedPriceBreakup.comparison.price?.mined !== "0";

  return (
    <View style={pt.container}>
      <Text style={pt.mainHeading}>Price & Savings Details</Text>

      <View style={pt.cardWrapper}>
        {/* Folder tabs: the active tab is the card's own colour and runs straight into the
            content; the other tab is a darker block whose inner bottom corner curves into it. */}
        {hasComparison ? (
          <View style={pt.tabRow} accessibilityRole="tablist">
            {[
              { key: "price", label: "Price Breakup", side: "left" },
              { key: "saving", label: "Price Comparison", side: "right" },
            ].map(({ key, label, side }) => {
              const active = tab === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => onPress(key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  style={[pt.tabSlot, !active && pt.tabSlotInactive]}
                >
                  <View
                    style={[
                      pt.tabFace,
                      active ? pt.tabFaceActive : pt.tabFaceInactive,
                      !active && (side === "right" ? pt.tabInnerCurveLeft : pt.tabInnerCurveRight),
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      textBreakStrategy="simple"
                      style={[pt.tabText, active && pt.activeTabText]}
                    >
                      {label}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View style={pt.tabRow}>
            <View style={[pt.tabFace, pt.tabFaceActive, pt.tabFaceSingle]}>
              <Text numberOfLines={1} textBreakStrategy="simple" style={[pt.tabText, pt.activeTabText]}>
                Price Breakup
              </Text>
            </View>
          </View>
        )}

        <View style={pt.cardBody}>
        {tab === "price" || !hasComparison ? (
          <PriceBreakup
            data={augmentedPriceBreakup}
            activeVariant={activeVariant}
            diamondDiscount={diamondDiscount}
            makingDiscount={makingDiscount}
          />
        ) : (
          <PriceComparison data={augmentedPriceBreakup} />
        )}
        </View>
      </View>

      {totalSavingsOnJewelry && totalSavingsOnJewelry !== "₹0" && (
        <View style={pt.savingsBanner}>
          <Text style={pt.savingsBannerLabel}>TOTAL SAVING ON THIS JEWELRY</Text>
          <Text style={pt.savingsBannerValue}>{totalSavingsOnJewelry}</Text>
        </View>
      )}
    </View>
  );
};

export default PriceTabs;

const noShadowStyle = {
  shadowOpacity: 0,
  shadowRadius: 0,
  shadowOffset: { width: 0, height: 0 },
  elevation: 0,
  ...(Platform.OS === "web" ? { boxShadow: "none" } : {}),
};

const pt = createPdpStyleSheet({
  container: {
    paddingHorizontal: 16,
    backgroundColor: COLORS.white,
    marginTop: 20,
  },
  divider: {
    height: 1,
    backgroundColor: "#EFE8E4",
    marginBottom: 20,
  },
  mainHeading: {
    ...TYPOGRAPHY.h2,
    fontFamily: Platform.OS === "web" ? "Abhaya Libre" : "AbhayaLibre-Bold",
    fontSize: 20,
    lineHeight: 26,
    marginBottom: 14,
    ...(Platform.OS === "web" ? { fontWeight: "700" } : {}),
  },
  cardWrapper: {
    backgroundColor: CARD_BG,
    borderRadius: TAB_RADIUS,
    overflow: "hidden",
    ...noShadowStyle,
  },
  cardBody: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
  },
  // Row behind the tabs is the inactive colour, so the active tab's rounded top corners show
  // against it; each slot underneath is the card colour, so the inactive tab's curved inner
  // bottom corner reveals the card beneath (the "folder" join).
  tabRow: {
    flexDirection: "row",
    height: pdpIosValue(48, 4),
    backgroundColor: TAB_INACTIVE_BG,
  },
  tabSlot: {
    flex: 1,
    backgroundColor: TAB_INACTIVE_BG,
    ...(Platform.OS === "web" ? { outlineStyle: "none", outlineWidth: 0, cursor: "pointer" } : {}),
  },
  tabSlotInactive: {
    backgroundColor: CARD_BG,
  },
  tabFace: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 8,
    ...noShadowStyle,
  },
  tabFaceActive: {
    backgroundColor: CARD_BG,
    borderTopLeftRadius: TAB_RADIUS,
    borderTopRightRadius: TAB_RADIUS,
  },
  tabFaceInactive: {
    backgroundColor: TAB_INACTIVE_BG,
  },
  tabInnerCurveLeft: {
    borderBottomLeftRadius: TAB_RADIUS,
  },
  tabInnerCurveRight: {
    borderBottomRightRadius: TAB_RADIUS,
  },
  tabFaceSingle: {
    borderTopRightRadius: 0,
    borderTopLeftRadius: 0,
  },
  tabText: {
    fontFamily: "Figtree",
    fontSize: 14,
    color: "#4A3B39",
    fontWeight: "500",
    includeFontPadding: false,
    textAlign: "center",
  },
  activeTabText: {
    color: "#1C1917",
    fontWeight: "600",
  },
  tabContent: {
    gap: 10,
  },
  compContent: {
    gap: 0,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: 'center',
    paddingVertical: 2,
  },
  labelCol: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 8,
  },
  label: {
    fontFamily: "Figtree",
    fontSize: 12,
    color: "#4A3B39",
    fontWeight: '400',
    flexShrink: 1,
  },
  valueCol: {
    flexDirection: 'row',
    alignItems: "center",
    gap: 6,
  },
  finalValue: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    color: "#270F05",
    fontWeight: "600",
    textAlign: 'right',
  },
  oldValue: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    textDecorationLine: "line-through",
    color: '#A19894',
    fontWeight: "400",
  },
  badge: {
    backgroundColor: '#1B6A45',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    ...noShadowStyle,
  },
  badgeText: {
    color: COLORS.white,
    fontFamily: "Figtree",
    fontSize: 9,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.gray200,
    paddingTop: 12,
    marginTop: 2,
  },
  totalLabel: {
    fontFamily: "Figtree",
    fontSize: 13,
    fontWeight: "600",
    color: "#270F05",
  },
  totalValue: {
    fontFamily: "Figtree",
    fontSize: 15,
    fontWeight: "600",
    color: "#270F05",
  },

  // Comparison Styles
  compHeader: {
    flexDirection: 'row',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray200,
  },
  compHeaderText: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: '600',
    color: '#7A6E68',
    textAlign: 'center',
    lineHeight: 15,
  },
  compRow: {
    flexDirection: 'row',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray100,
    alignItems: 'center',
  },
  compLabelCol: {
    flex: 1.2,
  },
  compValCol: {
    flex: 1,
    alignItems: 'center',
  },
  compLabelWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  compLabel: {
    fontFamily: "Figtree",
    fontSize: 12,
    color: '#4A3B39',
    fontWeight: '500',
  },
  compValue: {
    fontFamily: "Figtree",
    fontSize: 12,
    color: "#270F05",
    fontWeight: '600',
  },
  compFooter: {
    flexDirection: 'row',
    paddingTop: 12,
    alignItems: 'center',
  },
  totalSavingLabel: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "600",
    color: "#270F05",
  },
  savingsText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "600",
    color: '#15803D',
  },
  minedZero: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "600",
    color: '#DC2626',
  },

  // Bottom Savings Banner
  savingsBanner: {
    marginTop: 10,
    backgroundColor: '#F0FDF4',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    ...noShadowStyle,
  },
  savingsBannerLabel: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
    color: "#14532D",
    letterSpacing: 0.5,
  },
  savingsBannerValue: {
    fontFamily: "Figtree",
    fontSize: 14,
    fontWeight: "600",
    color: '#15803D',
  }
});

