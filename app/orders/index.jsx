import React, { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Dimensions,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSelector } from "react-redux";
import Toast from "react-native-toast-message";
import { fetchCustomerOrders, API_BASE_URL } from "@/lib/api";
import { downloadOrderInvoicePdf } from "@/lib/orderInvoice";
import { getOrderMilestoneStatus, isOrderCancelled } from "@/lib/orderStatus";
import Shimmer from "@/components/Shimmer";
import CheckoutHeader from "@/components/CheckoutHeader";
import { pushPageView, pushPromoClick } from "@/lib/analytics";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { THEME, THEME_UI } from "@/constants/appTheme";

const { width } = Dimensions.get("window");

export default function OrdersScreen() {
  const router = useRouter();
  const token = useSelector((state) => state.auth?.accessToken);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [alertBanner, setAlertBanner] = useState(null);
  const [downloadingOrderId, setDownloadingOrderId] = useState(null);

  const handleDownloadInvoice = async (order) => {
    const targetId = String(order?.id || "");
    if (!targetId || downloadingOrderId) return;
    setDownloadingOrderId(targetId);
    try {
      await downloadOrderInvoicePdf({
        orderId: order.id,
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
      setDownloadingOrderId(null);
    }
  };

  useEffect(() => {
    pushPageView({
      page_name: "My Orders",
      location_id: "orders_list",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  useEffect(() => {
    async function loadOrders() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        const data = await fetchCustomerOrders(token, null, 20);
        if (data && data.orders) {
          const formattedOrders = data.orders.map((order) => {
            const INSURANCE_VARIANT_ID = "gid://shopify/ProductVariant/47709366026458";
            const items = order.lineItems || [];

            let displayProduct = order.product;
            let displayImage = order.image;

            if (items.length > 0) {
              const sortedItems = [...items].sort((a, b) => {
                const isAInsurance = (a.variantId || a.variant?.id) === INSURANCE_VARIANT_ID || (a.title || "").toLowerCase().includes("insurance");
                const isBInsurance = (b.variantId || b.variant?.id) === INSURANCE_VARIANT_ID || (b.title || "").toLowerCase().includes("insurance");

                if (isAInsurance && !isBInsurance) return 1;
                if (!isAInsurance && isBInsurance) return -1;

                const priceA = parseFloat(a.price?.amount || a.variant?.price?.amount || 0);
                const priceB = parseFloat(b.price?.amount || b.variant?.price?.amount || 0);
                return priceB - priceA;
              });
              displayProduct = sortedItems[0]?.title || displayProduct;

              const mainItem = sortedItems[0];
              const rawProps = mainItem?.properties || mainItem?.customAttributes || [];
              const props = Array.isArray(rawProps)
                ? rawProps.reduce((acc, p) => ({ ...acc, [p.key || p.name]: p.value }), {})
                : rawProps;

              displayImage = props['_byj_preview'] || sortedItems[0]?.image || sortedItems[0]?.variant?.image?.url || displayImage;
            }

            const fStatus = (order.fulfillmentStatus || order.status || "").toUpperCase();
            const customStatus = order.status;
            const resolvedStatus = isOrderCancelled(order)
              ? "Cancelled"
              : (getOrderMilestoneStatus(order) || (
                  (customStatus && !["FULFILLED", "UNFULFILLED", "PARTIAL"].includes(String(customStatus).toUpperCase()))
                    ? customStatus
                    : (fStatus === "FULFILLED" || fStatus === "DELIVERED")
                      ? "Delivered"
                      : (fStatus === "PARTIAL" || fStatus === "IN_TRANSIT" || fStatus === "IN_PROGRESS")
                        ? "In Transit"
                        : "Processing"
                ));

            return {
              ...order,
              id: order.id,
              orderNumber: (order.orderNumber || order.order_number || "").toString().replace(/^#+/, ""),
              date: order.date || (order.processedAt || order.processed_at ? new Date(order.processedAt || order.processed_at).toLocaleDateString('en-IN', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
              }) : "N/A"),
              status: resolvedStatus,
              amount: order.amount || new Intl.NumberFormat('en-IN', {
                style: 'currency',
                currency: order.totalPrice?.currencyCode || order.currency || 'INR',
              }).format(parseFloat(order.totalPrice?.amount || order.total_price || order.totalPrice || 0)),
              product: displayProduct || "Jewelry Item",
              image: displayImage || "https://lucirajewelry.com/cdn/shop/files/placeholder.jpg",
              customerEmail: order.customerEmail || order.customer?.email || ""
            };
          });
          setOrders(formattedOrders);
        }
      } catch (error) {
        console.error("Failed to load orders:", error);
      } finally {
        setLoading(false);
      }
    }
    
    async function loadAlertBanner() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/cms/homepage-components?id=order-alert`);
        const data = await res.json();
        if (data.success && data.data && data.data.length > 0) {
          setAlertBanner(data.data[0]); // Take the first alert configured
        }
      } catch (err) {
        console.log("Failed to load order alert banner", err);
      }
    }

    loadOrders();
    loadAlertBanner();
  }, [token]);

  const filteredOrders = useMemo(() => {
    if (!searchQuery) return orders;
    return orders.filter((o) =>
      o.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.product.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [orders, searchQuery]);

  const renderOrderCard = ({ item }) => {
    const isCancelled = item.status === "Cancelled";
    const isDelivered = item.status === "Delivered";
    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.7}
        onPress={() => {
          pushPromoClick({
            creative_name: "Order Card Click",
            promo_id: String(item.orderNumber || item.id),
            promo_name: `Order #${item.orderNumber}`,
            location_id: "orders_list",
            source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
          });
          router.push({ pathname: `/orders/${item.id.split('/').pop()}` });
        }}
      >
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.orderNumber}>Order #{item.orderNumber}</Text>
            <Text style={styles.orderDate}>{item.date}</Text>
          </View>
          <View
            style={[
              styles.statusBadge,
              isCancelled
                ? styles.statusCancelled
                : isDelivered
                  ? styles.statusDelivered
                  : styles.statusProcessing,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                isCancelled
                  ? styles.statusTextCancelled
                  : isDelivered
                    ? styles.statusTextDelivered
                    : styles.statusTextProcessing,
              ]}
            >
              {item.status}
            </Text>
          </View>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.imageContainer}>
            <Image
              source={item.image}
              style={styles.productImage}
              contentFit="cover"
              transition={300}
            />
          </View>
          <View style={styles.productInfo}>
            <Text style={styles.productTitle} numberOfLines={2}>{item.product}</Text>
            <Text style={styles.productAmount}>{item.amount}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={CART_INK.tertiary} />
        </View>

        {!isCancelled && item.invoice?.available && (
          <View style={styles.cardFooter}>
            {!!item.invoice?.documentNo && (
              <Text style={styles.invoiceDocText} numberOfLines={1}>
                Inv: {item.invoice.documentNo}
              </Text>
            )}
            <TouchableOpacity
              style={[
                styles.invoiceBtn,
                downloadingOrderId === String(item.id) && styles.invoiceBtnDisabled,
              ]}
              activeOpacity={0.8}
              disabled={Boolean(downloadingOrderId)}
              onPress={(e) => {
                e?.stopPropagation?.();
                handleDownloadInvoice(item);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Download invoice for order ${item.orderNumber}`}
            >
              {downloadingOrderId === String(item.id) ? (
                <ActivityIndicator size="small" color={THEME.brand} />
              ) : (
                <Ionicons name="download-outline" size={14} color={THEME.brand} />
              )}
              <Text style={styles.invoiceBtnText}>
                {downloadingOrderId === String(item.id) ? "Preparing..." : "Invoice"}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderDynamicBanner = () => {
    const titleText = alertBanner?.name || alertBanner?.title;
    if (!alertBanner || !titleText) return null;
    return (
      <View style={[styles.monsoonBanner, alertBanner.backgroundImage ? { overflow: 'hidden', backgroundColor: 'transparent' } : {}]}>
        {Boolean(alertBanner.backgroundImage) && (
          <Image 
            source={alertBanner.backgroundImage} 
            style={[StyleSheet.absoluteFill, { zIndex: 0 }]} 
            contentFit="cover" 
          />
        )}
        
        {alertBanner.image ? (
          <Image 
            source={alertBanner.image} 
            style={{ width: 32, height: 32, zIndex: 2, marginRight: 8 }} 
            contentFit="contain" 
          />
        ) : (
          <Ionicons name="rainy" size={22} color={alertBanner.backgroundImage ? "#fff" : THEME.brand} style={{ zIndex: 2 }} />
        )}
        <Text style={[
          styles.monsoonText, 
          { 
            zIndex: 2, 
            marginLeft: alertBanner.image ? 4 : 12,
            color: alertBanner.backgroundImage ? '#fff' : CART_INK.primary 
          }
        ]}>
          {titleText}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <CheckoutHeader title="My Orders" />

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={18} color={CART_INK.tertiary} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by order # or product..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholderTextColor={THEME.placeholder}
        />
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          {/* Same structure as renderOrderCard: header (order no. + date | status), then thumb + title + amount */}
          {[...Array(3)].map((_, i) => (
            <View key={i} style={[styles.card, styles.shimmerCard]}>
              <View style={styles.cardHeader}>
                <View>
                  <Shimmer width={120} height={16} radius={4} style={{ marginBottom: 6 }} />
                  <Shimmer width={84} height={11} radius={4} />
                </View>
                <Shimmer width={76} height={20} radius={999} />
              </View>
              <View style={styles.cardBody}>
                <Shimmer width={64} height={64} radius={12} style={{ marginRight: 14 }} />
                <View style={styles.productInfo}>
                  <Shimmer width="85%" height={14} radius={4} style={{ marginBottom: 6 }} />
                  <Shimmer width="55%" height={14} radius={4} style={{ marginBottom: 8 }} />
                  <Shimmer width={70} height={15} radius={4} />
                </View>
                <Shimmer width={18} height={18} radius={9} />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item) => item.id}
          renderItem={renderOrderCard}
          ListHeaderComponent={renderDynamicBanner}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIcon}><Ionicons name="cube-outline" size={30} color={THEME.brand} /></View>
              <Text style={styles.emptyText}>No orders found</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

// Themed to match home / PLP / PDP / checkout (CART_TYPE + appTheme).
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.pageBg },
  searchContainer: {
    ...THEME_UI.input,
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 12,
  },
  searchIcon: { marginRight: 8 },
  searchInput: {
    flex: 1,
    minHeight: 46,
    fontFamily: "Figtree",
    fontSize: Platform.OS === "ios" ? 16 : 14,
    fontWeight: "500",
    color: CART_INK.primary,
    paddingVertical: 0,
  },
  listContainer: { padding: 16, paddingBottom: 40 },
  monsoonBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: THEME.goldSoft,
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
  },
  monsoonText: { ...CART_TYPE.bodyStrong, flex: 1, marginLeft: 12 },
  card: { ...THEME_UI.card },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    paddingBottom: 12,
  },
  orderNumber: { ...CART_TYPE.heading, marginBottom: 2 },
  orderDate: { ...CART_TYPE.caption },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  statusDelivered: { backgroundColor: THEME.successSoft },
  statusCancelled: { backgroundColor: "#FBEAEA" },
  statusProcessing: { backgroundColor: THEME.warmTint },
  statusText: { ...CART_TYPE.badge, textTransform: "uppercase", letterSpacing: 0.4 },
  statusTextDelivered: { color: CART_INK.success },
  statusTextCancelled: { color: "#B42318" },
  statusTextProcessing: { color: THEME.brand },
  cardBody: { flexDirection: "row", alignItems: "center" },
  imageContainer: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: THEME.warmSurface,
    overflow: "hidden",
    marginRight: 14,
  },
  productImage: { width: "100%", height: "100%" },
  productInfo: { flex: 1 },
  productTitle: { ...CART_TYPE.title, marginBottom: 4 },
  productAmount: { ...CART_TYPE.price },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    gap: 10,
  },
  invoiceDocText: {
    ...CART_TYPE.caption,
    flex: 1,
  },
  invoiceBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginLeft: "auto",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: THEME.brand,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  invoiceBtnDisabled: {
    opacity: 0.65,
  },
  invoiceBtnText: {
    ...CART_TYPE.badge,
    color: THEME.brand,
  },
  loadingContainer: { padding: 16 },
  shimmerCard: { marginBottom: 12 },
  emptyContainer: { alignItems: "center", justifyContent: "center", paddingTop: 60 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: THEME.warmTint, justifyContent: "center", alignItems: "center" },
  emptyText: { ...CART_TYPE.heading, marginTop: 14 },
});
