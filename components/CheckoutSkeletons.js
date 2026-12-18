import React from "react";
import { View, ScrollView, Platform } from "react-native";
import Shimmer from "@/components/Shimmer";
import { SKELETON } from "@/constants/skeleton";

/**
 * Loading placeholders for the Shipping and Payment steps. Same recipe as the cart
 * skeleton: #F8F8F8 page, borderless white cards (radius 16, 16px side margin),
 * neutral shimmer blocks laid out exactly where the real content lands, so the
 * page doesn't jump when data arrives.
 */

const PAGE_BG = "#F8F8F8";
const DIVIDER = "#EFE8E4";

const SkCard = ({ children, style }) => (
  <View
    style={[
      { backgroundColor: "#FFFFFF", borderRadius: 16, marginHorizontal: 16, marginBottom: 12, padding: 16, overflow: "hidden" },
      style,
    ]}
  >
    {children}
  </View>
);

const Row = ({ children, style }) => (
  <View style={[{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, style]}>{children}</View>
);

// Same bottom padding as the real shipping / payment footer.
const footerPad = (insets) =>
  Platform.OS === "android" ? Math.max(20, (insets?.bottom || 0) + 12) : Math.max(16, (insets?.bottom || 0) + 8);

/**
 * Sticky bar, side by side like the real one (styles.footer / bottomSideBySideRow):
 * left = total (totalLarge, 24 line) over "View Order Summary" (18 line),
 * right = CTA (flex 1, max 210, min height 46, radius 12).
 */
const Footer = ({ insets }) => (
  <View
    style={{
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: footerPad(insets),
      backgroundColor: "#FFFFFF",
      borderTopWidth: 1,
      borderTopColor: "#EEEEEE",
    }}
  >
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
      <View style={{ flex: 1, justifyContent: "center", gap: 6 }}>
        <Shimmer width={104} height={20} radius={6} />
        <Shimmer width={124} height={12} radius={6} />
      </View>
      <Shimmer height={46} radius={12} style={{ flex: 1, maxWidth: 210 }} />
    </View>
  </View>
);

/** AddressCard (flat): 40 icon tile · name row · street · locality · phone meta. */
const AddressBlock = () => (
  <View style={{ flexDirection: "row", gap: 12 }}>
    <Shimmer width={40} height={40} radius={12} />
    <View style={{ flex: 1, gap: 3 }}>
      <Row style={{ minHeight: 22, marginBottom: 1 }}>
        <Shimmer width={130} height={14} radius={6} />
        <Shimmer width={15} height={15} radius={4} />
      </Row>
      <View style={{ height: 17, justifyContent: "center" }}>
        <Shimmer width="92%" height={11} radius={5} />
      </View>
      <View style={{ height: 16, justifyContent: "center" }}>
        <Shimmer width="62%" height={11} radius={5} />
      </View>
      <View style={{ marginTop: 8, height: 16, justifyContent: "center" }}>
        <Shimmer width={112} height={11} radius={5} />
      </View>
    </View>
  </View>
);

/** "Change address" row under an address: hairline, 40 icon, title + sub, chevron. */
const SwitchRow = () => (
  <View
    style={{
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginTop: 14,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: DIVIDER,
    }}
  >
    <Shimmer width={40} height={40} radius={12} />
    <View style={{ flex: 1, gap: 6 }}>
      <Shimmer width={116} height={13} radius={6} />
      <Shimmer width={200} height={11} radius={5} />
    </View>
    <Shimmer width={16} height={16} radius={4} />
  </View>
);

/** Order summary card: heading, 3 rows, divider, total. */
/** Delivery estimates card: overline, then one row per item split by hairlines. */
const EstimatesCard = () => (
  <SkCard style={{ gap: 4 }}>
    <Shimmer width={150} height={12} radius={6} />
    {[0, 1].map((i) => (
      <View
        key={i}
        style={[
          { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12 },
          i > 0 && { borderTopWidth: 1, borderTopColor: DIVIDER },
        ]}
      >
        <Shimmer width={64} height={64} radius={8} delay={i * 120} />
        <View style={{ flex: 1, gap: 8 }}>
          <Shimmer width={80} height={10} radius={5} delay={i * 120} />
          <Shimmer width="65%" height={13} radius={6} delay={i * 120} />
        </View>
      </View>
    ))}
  </SkCard>
);

/**
 * Order summary card (styles.summaryFlat): title (22 line, +2), rows (18 line) 14 apart —
 * Subtotal, Insurance, Shipping — then the bordered Grand Total row (paddingTop 16).
 */
const SummaryCard = ({ withEstimates = false }) => (
  <>
  {withEstimates && <EstimatesCard />}
  <SkCard style={{ gap: 14 }}>
    <View style={{ height: 22, justifyContent: "center", marginBottom: 2 }}>
      <Shimmer width={130} height={17} radius={6} />
    </View>
    {[64, 70, 62].map((w, i) => (
      <Row key={i} style={{ height: 18 }}>
        <Shimmer width={w} height={12} radius={6} />
        <Shimmer width={i === 2 ? 86 : 72} height={12} radius={6} />
      </Row>
    ))}
    <Row style={{ borderTopWidth: 1, borderTopColor: DIVIDER, paddingTop: 16, marginTop: 2 }}>
      <Shimmer width={96} height={15} radius={6} />
      <Shimmer width={88} height={15} radius={6} />
    </Row>
  </SkCard>
  </>
);

export const ShippingSkeleton = ({ insets }) => (
  <View style={{ flex: 1, backgroundColor: PAGE_BG }}>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 12, paddingBottom: 24 }}>
      {/* "DELIVERY METHOD" overline sits on the page (styles.deliveryMethodOutsideHeading) */}
      <View style={{ marginHorizontal: 20, marginBottom: 8, height: 16, justifyContent: "center" }}>
        <Shimmer width={124} height={11} radius={5} />
      </View>

      {/* Folder tabs forming the top edge of the panel: active "Delivery" is the panel's
          white with rounded top corners; inactive "Pickup" is grey with its inner bottom
          corner curving into the active tab. */}
      <View style={{ marginHorizontal: 16, borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: "hidden" }}>
        <View style={{ flexDirection: "row", height: 48, backgroundColor: "#F1F1F1" }}>
          <View style={{ flex: 1, backgroundColor: "#F1F1F1" }}>
            <View
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                backgroundColor: "#FFFFFF",
                borderTopLeftRadius: 16,
                borderTopRightRadius: 16,
              }}
            >
              <Shimmer width={16} height={16} radius={4} />
              <Shimmer width={58} height={12} radius={6} />
            </View>
          </View>
          <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
            <View
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                backgroundColor: "#F1F1F1",
                borderBottomLeftRadius: 16,
              }}
            >
              <Shimmer width={16} height={16} radius={4} />
              <Shimmer width={48} height={12} radius={6} />
            </View>
          </View>
        </View>
      </View>

      {/* Delivery panel (square top corners): "Shipping address" overline, address, change row */}
      <SkCard style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0 }}>
        <View style={{ height: 16, justifyContent: "center", marginBottom: 14 }}>
          <Shimmer width={136} height={11} radius={5} />
        </View>
        <AddressBlock />
        <SwitchRow />
      </SkCard>

      {/* Billing toggle (styles.billingSection) */}
      <SkCard>
        <Row style={{ gap: 16 }}>
          <Shimmer width="70%" height={12} radius={6} />
          <Shimmer width={44} height={24} radius={12} />
        </Row>
      </SkCard>

      <SummaryCard withEstimates />
    </ScrollView>

    <Footer insets={insets} />
  </View>
);

export const PaymentSkeleton = ({ insets }) => (
  <View style={{ flex: 1, backgroundColor: PAGE_BG }}>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 12, paddingBottom: 32 }}>
      {/* Delivering to + price protection bar */}
      <SkCard style={{ padding: 0 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16, padding: 16 }}>
          <Shimmer width={40} height={40} radius={12} />
          <View style={{ flex: 1, gap: 8 }}>
            <Shimmer width={160} height={13} radius={6} />
            <Shimmer width="85%" height={11} radius={5} />
          </View>
          <Shimmer width={46} height={12} radius={6} />
        </View>
        <Shimmer width="100%" height={42} radius={0} />
      </SkCard>

      {/* Payment options */}
      <SkCard>
        <Shimmer width={140} height={12} radius={6} style={{ marginBottom: 16 }} />
        <View style={{ gap: 12 }}>
          {[0, 1].map((i) => (
            <View
              key={i}
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                gap: 12,
                padding: 14,
                borderRadius: 14,
                borderWidth: 1.5,
                borderColor: SKELETON.outline,
              }}
            >
              <Shimmer width={20} height={20} radius={10} delay={i * 120} />
              <View style={{ flex: 1 }}>
                {/* heading + amount (CART_TYPE.title, 20 line) */}
                <Row style={{ height: 20 }}>
                  <Shimmer width={i === 0 ? 96 : 92} height={14} radius={6} delay={i * 120} />
                  <Shimmer width={76} height={14} radius={6} delay={i * 120} />
                </Row>
                {/* sub (body, 17 line, marginTop 3) */}
                <View style={{ height: 17, marginTop: 3, justifyContent: "center" }}>
                  <Shimmer width={i === 0 ? 210 : 150} height={11} radius={5} delay={i * 120} />
                </View>
                {/* logos (marginTop 10, 22 tall): UPI shows one logo, Full payment shows the card logos */}
                <View style={{ flexDirection: "row", gap: 6, marginTop: 10 }}>
                  {Array.from({ length: i === 0 ? 1 : 4 }).map((_, k) => (
                    <Shimmer key={k} width={40} height={22} radius={5} delay={i * 120} />
                  ))}
                </View>
              </View>
            </View>
          ))}
        </View>
      </SkCard>

      <SummaryCard />
    </ScrollView>

    <Footer insets={insets} />
  </View>
);
