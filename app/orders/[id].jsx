import React, { useEffect, useState, useMemo } from "react";
import { Platform, View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  Linking,
} from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useSelector } from "react-redux";
import Toast from "react-native-toast-message";
import { fetchCustomerOrderById, fetchClickpostTracking } from "@/lib/api";
import { downloadOrderInvoicePdf } from "@/lib/orderInvoice";
import { getOrderStageTimeline, getClickpostTrackingUrl } from "@/lib/orderStatus";
import Shimmer from "@/components/Shimmer";
import { pushPageView } from "@/lib/analytics";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { THEME, THEME_UI } from "@/constants/appTheme";

const { width } = Dimensions.get("window");

const formatStageDate = (dateObj) => {
  if (!dateObj || isNaN(new Date(dateObj).getTime())) return null;
  return new Date(dateObj).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export default function OrderDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const token = useSelector((state) => state.auth?.accessToken);
  const [order, setOrder] = useState(null);
  const [clickpostData, setClickpostData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);

  const handleDownloadInvoice = async () => {
    if (downloadingInvoice || !order) return;
    setDownloadingInvoice(true);
    try {
      await downloadOrderInvoicePdf({
        orderId: order.id || id,
        orderNumber: order.orderNumber,
        documentNo: order.invoice?.documentNo,
        token,
      });
    } catch (err) {
      Toast.show({
        type: "error",
        text1: "Invoice unavailable",
        text2: err?.message || "Could not download the invoice. Please try again.",
      });
    } finally {
      setDownloadingInvoice(false);
    }
  };

  useEffect(() => {
    pushPageView({
      page_name: "Order Details",
      location_id: "order_details",
      order_id: String(id || ""),
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, [id]);

  useEffect(() => {
    async function loadOrder() {
      if (!token || !id) {
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        const [data, cpRes] = await Promise.all([
          fetchCustomerOrderById(token, id),
          fetchClickpostTracking(token, id),
        ]);
        if (data && data.order) {
          const foundOrder = data.order;
          const formattedOrder = {
            ...foundOrder,
            id: foundOrder.id,
            orderNumber: (foundOrder.orderNumber || foundOrder.order_number || "").toString().replace(/^#+/, ""),
            date: foundOrder.date || (foundOrder.processedAt || foundOrder.processed_at ? new Date(foundOrder.processedAt || foundOrder.processed_at).toLocaleDateString('en-IN', {
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            }) : "N/A"),
            amount: foundOrder.amount || new Intl.NumberFormat('en-IN', {
              style: 'currency',
              currency: foundOrder.totalPrice?.currencyCode || foundOrder.currency || 'INR',
            }).format(parseFloat(foundOrder.totalPrice?.amount || foundOrder.total_price || foundOrder.totalPrice || 0)),
            totalDiscounts: foundOrder.totalDiscounts || "0",
          };
          setOrder(formattedOrder);

          if (cpRes?.success && (cpRes.clickpostUrl || cpRes.waybill || cpRes.tracking)) {
            const isRev = Boolean(
              cpRes.isReverse ||
              cpRes.is_rvp ||
              cpRes.tracking?.additional?.is_rvp ||
              cpRes.courierName?.toLowerCase().includes("reverse")
            );
            const partnerId =
              cpRes.cpId ||
              cpRes.tracking?.additional?.courier_partner_id ||
              (isRev ? 165 : 29) ||
              foundOrder?.trackingInfo?.cp_id ||
              foundOrder?.customStatus?.clickpost_courier_partner_id ||
              null;
            const finalUrl =
              cpRes.clickpostUrl ||
              getClickpostTrackingUrl(cpRes.waybill || foundOrder?.trackingInfo?.waybill, partnerId, isRev, foundOrder?.orderNumber || id);
            setClickpostData({ ...cpRes, clickpostUrl: finalUrl });
          } else if (foundOrder?.trackingInfo?.waybill) {
            const isRev = Boolean(foundOrder.trackingInfo.isReverse || foundOrder.trackingInfo.is_rvp);
            setClickpostData({
              waybill: foundOrder.trackingInfo.waybill,
              courierName: foundOrder.trackingInfo.courier,
              isReverse: isRev,
              clickpostUrl:
                foundOrder.trackingInfo.trackingUrl ||
                getClickpostTrackingUrl(
                  foundOrder.trackingInfo.waybill,
                  foundOrder.trackingInfo.cp_id || foundOrder.customStatus?.clickpost_courier_partner_id,
                  isRev,
                  foundOrder?.orderNumber || id
                ),
              tracking: null,
            });
          } else {
            setClickpostData(null);
          }
        }
      } catch (error) {
        console.error("Failed to load order details:", error);
      } finally {
        setLoading(false);
      }
    }
    loadOrder();
  }, [id, token]);

  const {
    stages,
    stageDates,
    clickpostScanDates,
    currentStageIndex,
    isCancelled,
    isDelivered,
  } = useMemo(() => getOrderStageTimeline(order, clickpostData), [order, clickpostData]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={CART_INK.primary} />
          </TouchableOpacity>
          <Shimmer width={150} height={18} radius={6} />
          <View style={{ width: 24 }} />
        </View>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Track card: status pill + "Placed on" | Track pill, divider, 5-stage timeline */}
          <View style={styles.card}>
            <View style={styles.trackHeaderRow}>
              <View style={{ flex: 1 }}>
                <Shimmer width={112} height={22} radius={999} />
                <Shimmer width={130} height={11} radius={5} style={{ marginTop: 8 }} />
              </View>
              <Shimmer width={72} height={28} radius={999} />
            </View>
            <View style={styles.timelineContainer}>
              {[0, 1, 2, 3, 4].map((i) => (
                <View key={i} style={styles.timelineRow}>
                  <View style={styles.timelineIndicator}>
                    <Shimmer width={20} height={20} radius={10} style={{ zIndex: 2 }} />
                    {i !== 4 && <View style={[styles.line, styles.linePending]} />}
                  </View>
                  <View style={styles.timelineContent}>
                    <View style={[styles.stageHeaderRow, { height: 18 }]}>
                      <Shimmer width={[96, 120, 104, 130, 84][i]} height={13} radius={6} />
                      {i < 2 && <Shimmer width={58} height={11} radius={5} />}
                    </View>
                    {/* only the current stage has a sub line */}
                    {i === 1 && <Shimmer width={190} height={10} radius={5} style={{ marginTop: 4 }} />}
                  </View>
                </View>
              ))}
            </View>
          </View>

          {/* Order items: overline + rows (64 image, title, variant, qty, price bottom-right) */}
          <View style={styles.card}>
            <View style={{ height: 16, justifyContent: "center", marginBottom: 4 }}>
              <Shimmer width={96} height={11} radius={5} />
            </View>
            {[0, 1].map((i) => (
              <View key={i} style={styles.itemRow}>
                <Shimmer width={64} height={64} radius={12} delay={i * 120} />
                <View style={styles.itemInfo}>
                  <Shimmer width="70%" height={13} radius={6} delay={i * 120} style={{ marginBottom: 6 }} />
                  <Shimmer width="45%" height={11} radius={5} delay={i * 120} style={{ marginBottom: 6 }} />
                  <Shimmer width={44} height={11} radius={5} delay={i * 120} />
                  <Shimmer width={64} height={15} radius={6} delay={i * 120} style={{ position: "absolute", right: 0, bottom: 0 }} />
                </View>
              </View>
            ))}
          </View>

          {/* Payment: icon badge + title, STATUS pill row, bordered total row */}
          <View style={styles.card}>
            <View style={styles.payHeader}>
              <Shimmer width={40} height={40} radius={12} />
              <Shimmer width={76} height={14} radius={6} />
            </View>
            <View style={styles.payRow}>
              <Shimmer width={56} height={12} radius={6} />
              <Shimmer width={64} height={22} radius={999} />
            </View>
            <View style={[styles.payRow, styles.payTotalRow]}>
              <Shimmer width={104} height={15} radius={6} />
              <Shimmer width={92} height={18} radius={6} />
            </View>
          </View>

          {/* Delivery address: overline, name, 3 lines, phone */}
          <View style={styles.card}>
            <View style={{ height: 16, justifyContent: "center", marginBottom: 4 }}>
              <Shimmer width={124} height={11} radius={5} />
            </View>
            <View style={{ marginTop: 12, gap: 7 }}>
              <Shimmer width={130} height={13} radius={6} />
              <Shimmer width="88%" height={11} radius={5} />
              <Shimmer width="66%" height={11} radius={5} />
              <Shimmer width={60} height={11} radius={5} />
              <Shimmer width={150} height={12} radius={6} style={{ marginTop: 4 }} />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={CART_INK.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Order Not Found</Text>
          <View style={{ width: 24 }} />
        </View>
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIcon}><Ionicons name="alert-circle-outline" size={30} color={THEME.brand} /></View>
          <Text style={styles.emptyText}>Could not load order details.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const activeStageLabel = isCancelled ? "Cancelled" : stages[currentStageIndex];
  const courierName = clickpostData?.courierName || clickpostData?.tracking?.additional?.courier_name;
  const trackingUrl = clickpostData?.clickpostUrl;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={CART_INK.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Order #{order.orderNumber}</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {isCancelled && (
          <View style={styles.cancelledBanner}>
            <Ionicons name="alert-circle" size={18} color="#B42318" />
            <Text style={styles.cancelledBannerText}>
              This order was cancelled
              {order.cancelledAt ? ` on ${formatStageDate(order.cancelledAt)}` : ""}.
              {order.cancelReason ? ` Reason: ${order.cancelReason}` : ""}
            </Text>
          </View>
        )}

        {/* Track Order Section */}
        <View style={styles.card}>
          <View style={styles.trackHeaderRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.trackBadgeRow}>
                <View
                  style={[
                    styles.statusPill,
                    isCancelled
                      ? styles.statusPillCancelled
                      : isDelivered
                        ? styles.statusPillDelivered
                        : styles.statusPillActive,
                  ]}
                >
                  <Ionicons
                    name={isCancelled ? "alert-circle-outline" : isDelivered ? "checkmark-circle" : "time-outline"}
                    size={13}
                    color={isCancelled ? "#B42318" : isDelivered ? CART_INK.success : THEME.brand}
                  />
                  <Text
                    style={[
                      styles.statusPillText,
                      { color: isCancelled ? "#B42318" : isDelivered ? CART_INK.success : THEME.brand },
                    ]}
                  >
                    {activeStageLabel}
                  </Text>
                </View>
                {!!courierName && (
                  <Text style={styles.courierText}>via {courierName}</Text>
                )}
              </View>
              <Text style={styles.dateText}>Placed on {order.date}</Text>
              {!!order.invoice?.documentNo && !isCancelled && (
                <Text style={styles.invoiceNumberText}>Invoice {order.invoice.documentNo}</Text>
              )}
            </View>

            <View style={styles.trackActionsRow}>
              {!isCancelled && Boolean(order.invoice?.available) && (
                <TouchableOpacity
                  style={[styles.trackBtn, downloadingInvoice && styles.trackBtnDisabled]}
                  activeOpacity={0.8}
                  disabled={downloadingInvoice}
                  onPress={handleDownloadInvoice}
                  accessibilityRole="button"
                  accessibilityLabel="Download order invoice"
                >
                  {downloadingInvoice ? (
                    <ActivityIndicator size="small" color={THEME.brand} />
                  ) : (
                    <Ionicons name="download-outline" size={14} color={THEME.brand} />
                  )}
                  <Text style={styles.trackBtnText}>
                    {downloadingInvoice ? "Preparing..." : "Invoice"}
                  </Text>
                </TouchableOpacity>
              )}
              {!!trackingUrl && !isCancelled && (
                <TouchableOpacity
                  style={styles.trackBtn}
                  activeOpacity={0.8}
                  onPress={() => Linking.openURL(trackingUrl)}
                >
                  <Text style={styles.trackBtnText}>Track</Text>
                  <Ionicons name="open-outline" size={13} color={THEME.brand} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          <View style={styles.timelineContainer}>
            {stages.map((stage, index) => {
              const isCompleted = !isCancelled && index <= currentStageIndex;
              const isCurrent = !isCancelled && index === currentStageIndex;
              const isLast = index === stages.length - 1;
              const milestoneDate = clickpostScanDates?.[index] || stageDates?.[index];
              const dateLabel = isCompleted ? formatStageDate(milestoneDate) : null;

              return (
                <View key={stage} style={styles.timelineRow}>
                  <View style={styles.timelineIndicator}>
                    <View
                      style={[
                        styles.dot,
                        isCancelled
                          ? styles.dotPending
                          : isCompleted
                            ? styles.dotCompleted
                            : styles.dotPending,
                      ]}
                    >
                      {isCompleted && <Ionicons name="checkmark" size={12} color="#fff" />}
                    </View>
                    {!isLast && (
                      <View
                        style={[
                          styles.line,
                          !isCancelled && isCompleted && index < currentStageIndex
                            ? styles.lineCompleted
                            : styles.linePending,
                        ]}
                      />
                    )}
                  </View>
                  <View style={styles.timelineContent}>
                    <View style={styles.stageHeaderRow}>
                      <Text style={[styles.stageText, isCompleted ? styles.stageTextCompleted : styles.stageTextPending]}>
                        {stage}
                      </Text>
                      {dateLabel ? <Text style={styles.stageDateText}>{dateLabel}</Text> : null}
                    </View>
                    {isCurrent && (
                      <Text style={styles.stageSubtext}>
                        {isDelivered ? "Order has been delivered." : "Your order is currently in this stage."}
                      </Text>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Order Items Section */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Order Items</Text>
          {[...(order.lineItems || [])]
            .filter((item) => {
              const rawProps = item.properties || item.customAttributes || [];
              const props = Array.isArray(rawProps)
                ? rawProps.reduce((acc, p) => ({ ...acc, [p.key || p.name]: p.value }), {})
                : rawProps;
              return !props['_byj_parent'] && !(props['_byj_group_id'] && !props['_byj_preview']);
            })
            .sort((a, b) => {
              const aIsInsurance = (a.title || "").toLowerCase().includes("insurance");
              const bIsInsurance = (b.title || "").toLowerCase().includes("insurance");
              if (aIsInsurance && !bIsInsurance) return 1;
              if (!aIsInsurance && bIsInsurance) return -1;
              return 0;
            })
            .map((item, idx) => {
            const INSURANCE_VARIANT_ID = "gid://shopify/ProductVariant/47709366026458";
            const isInsurance = (item.variantId || item.variant?.id) === INSURANCE_VARIANT_ID || (item.title || "").toLowerCase().includes("insurance");

            const rawProps = item.properties || item.customAttributes || [];
            const props = Array.isArray(rawProps)
              ? rawProps.reduce((acc, p) => ({ ...acc, [p.key || p.name]: p.value }), {})
              : rawProps;
            const itemImage = props['_byj_preview'] || item.image || item.variant?.image?.url || "https://lucirajewelry.com/cdn/shop/files/placeholder.jpg";

            const itemPrice = parseFloat(item.price?.amount || item.variant?.price?.amount || 0);
            const formattedPrice = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(itemPrice);

            return (
              <View key={idx} style={styles.itemRow}>
                <Image source={itemImage} style={styles.itemImage} contentFit="cover" />
                <View style={styles.itemInfo}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  {!isInsurance && (item.variantTitle || item.variant?.title) && (item.variantTitle || item.variant?.title) !== "Default Title" && (
                    <Text style={styles.itemVariant}>{item.variantTitle || item.variant?.title}</Text>
                  )}

                  {Object.entries(props).filter(([key]) => !key.startsWith('_')).map(([key, value]) => (
                    <Text key={key} style={styles.itemVariant}>
                      {key}: {value}
                    </Text>
                  ))}

                  <Text style={styles.itemQty}>Qty: {item.quantity || 1}</Text>
                  <Text style={styles.itemPrice}>{formattedPrice}</Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* Payment Summary Section */}
        <View style={styles.card}>
          <View style={styles.payHeader}>
            <View style={THEME_UI.iconBadge}>
              <Ionicons name="card-outline" size={20} color={THEME.brand} />
            </View>
            <Text style={styles.sectionTitleInline}>Payment</Text>
          </View>

          <View style={styles.payRow}>
            <Text style={styles.payLabel}>STATUS</Text>
            <View style={[
              styles.payPill,
              { backgroundColor: ['REFUNDED', 'PAID'].includes((order.financialStatus || 'PENDING').toUpperCase()) ? THEME.successSoft : THEME.goldSoft },
            ]}>
               <Text style={[
                 styles.payPillText,
                 { color: ['REFUNDED', 'PAID'].includes((order.financialStatus || 'PENDING').toUpperCase()) ? CART_INK.success : CART_INK.warning },
               ]}>
                 {(order.financialStatus || 'PENDING').toUpperCase()}
               </Text>
            </View>
          </View>

          {parseFloat(order.totalDiscounts || 0) > 0 && (
            <View style={styles.payRow}>
              <Text style={styles.payLabel}>DISCOUNT</Text>
              <Text style={styles.payDiscount}>-₹{parseFloat(order.totalDiscounts).toLocaleString('en-IN')}</Text>
            </View>
          )}

          <View style={[styles.payRow, styles.payTotalRow]}>
            <Text style={styles.payTotalLabel}>Total Amount</Text>
            <Text style={styles.payTotal}>{order.amount}</Text>
          </View>
        </View>

        {/* Delivery Address Section */}
        {order.shippingAddress && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Delivery Address</Text>
            <View style={{ marginTop: 12 }}>
              <Text style={styles.addrName}>
                {order.shippingAddress.firstName} {order.shippingAddress.lastName}
              </Text>
              <Text style={styles.addrLine}>
                {order.shippingAddress.address1}
                {order.shippingAddress.address2 ? `, ${order.shippingAddress.address2}` : ""}
              </Text>
              <Text style={styles.addrLine}>
                {order.shippingAddress.city}, {order.shippingAddress.province} {order.shippingAddress.zip}
              </Text>
              <Text style={styles.addrLine}>
                {order.shippingAddress.country}
              </Text>
              {Boolean(order.shippingAddress.phone) && (
                <Text style={styles.addrPhone}>
                  Phone: {order.shippingAddress.phone}
                </Text>
              )}
            </View>
          </View>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

// Themed to match home / PLP / PDP / checkout (CART_TYPE + appTheme).
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.pageBg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "android" ? 10 : 8,
    paddingBottom: 14,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EFE5DE",
  },
  backButton: { padding: 2 },
  headerTitle: { ...CART_TYPE.pageTitle },
  emptyContainer: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: THEME.warmTint, justifyContent: "center", alignItems: "center" },
  emptyText: { ...CART_TYPE.heading, marginTop: 14 },
  scrollContent: { padding: 16, paddingBottom: 40 },
  card: { ...THEME_UI.card },
  sectionTitle: { ...CART_TYPE.overline, color: CART_INK.secondary, marginBottom: 4 },
  sectionTitleInline: { ...CART_TYPE.heading, fontSize: CART_TYPE.title.fontSize },
  dateText: { ...CART_TYPE.caption, marginTop: 6 },
  invoiceNumberText: { ...CART_TYPE.caption, marginTop: 2 },
  trackActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  trackBtnDisabled: {
    opacity: 0.65,
  },
  cancelledBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#FBEAEA",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  cancelledBannerText: { ...CART_TYPE.body, flex: 1, color: "#B42318", fontWeight: "500" },
  trackHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    paddingBottom: 14,
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  trackBadgeRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  statusPillDelivered: { backgroundColor: THEME.successSoft },
  statusPillCancelled: { backgroundColor: "#FBEAEA" },
  statusPillActive: { backgroundColor: THEME.warmTint },
  statusPillText: { ...CART_TYPE.badge },
  courierText: { ...CART_TYPE.caption },
  trackBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: THEME.brand,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  trackBtnText: { ...CART_TYPE.badge, color: THEME.brand },
  stageHeaderRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  stageDateText: { ...CART_TYPE.caption, fontWeight: "500" },
  timelineContainer: { paddingLeft: 4 },
  timelineRow: { flexDirection: "row", minHeight: 50 },
  timelineIndicator: { alignItems: "center", width: 24 },
  dot: { width: 20, height: 20, borderRadius: 10, justifyContent: "center", alignItems: "center", zIndex: 2 },
  dotCompleted: { backgroundColor: CART_INK.success },
  dotPending: { backgroundColor: THEME.track },
  line: { width: 2, flex: 1, marginVertical: -2, zIndex: 1 },
  lineCompleted: { backgroundColor: CART_INK.success },
  linePending: { backgroundColor: THEME.track },
  timelineContent: { marginLeft: 14, flex: 1, paddingBottom: 22 },
  stageText: { ...CART_TYPE.heading },
  stageTextCompleted: { color: CART_INK.primary },
  stageTextPending: { color: CART_INK.tertiary, fontWeight: "500" },
  stageSubtext: { ...CART_TYPE.caption, marginTop: 2 },
  itemRow: { flexDirection: "row", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: THEME.border },
  itemImage: { width: 64, height: 64, borderRadius: 12, backgroundColor: THEME.warmSurface },
  itemInfo: { flex: 1, marginLeft: 12, justifyContent: "center" },
  itemTitle: { ...CART_TYPE.title, marginBottom: 2, paddingRight: 70 },
  itemVariant: { ...CART_TYPE.meta, marginBottom: 2 },
  itemQty: { ...CART_TYPE.meta },
  itemPrice: { ...CART_TYPE.price, position: "absolute", right: 0, bottom: 0 },

  // Payment card
  payHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  payRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  payTotalRow: { marginBottom: 0, paddingTop: 12, borderTopWidth: 1, borderTopColor: THEME.border },
  payLabel: { ...CART_TYPE.label },
  payPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  payPillText: { ...CART_TYPE.badge, letterSpacing: 0.4 },
  payDiscount: { ...CART_TYPE.value, color: CART_INK.success },
  payTotalLabel: { ...CART_TYPE.total },
  payTotal: { ...CART_TYPE.totalLarge },

  // Delivery address
  addrName: { ...CART_TYPE.heading, marginBottom: 4 },
  addrLine: { ...CART_TYPE.body },
  addrPhone: { ...CART_TYPE.value, marginTop: 6 },
});
