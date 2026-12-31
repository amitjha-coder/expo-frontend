import { useCallback, useMemo, useRef, useState, useEffect } from "react";
import { Text, View, ScrollView, Pressable, TouchableOpacity, TextInput, Animated, FlatList, Dimensions, ActivityIndicator, Linking, Keyboard, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Reanimated, { SlideInDown, SlideOutUp, FadeIn, FadeOut, Easing } from "react-native-reanimated";
import { Image, ImageBackground } from "expo-image";
import AppHeader from "@/components/AppHeader";
import { getDispatchInfo, getOrderDispatchFields } from "@/lib/dispatch";
import SearchBottomSheet from "@/components/SearchBottomSheet";
import * as WebBrowser from "expo-web-browser";
import { LinearGradient } from "expo-linear-gradient";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetView,
  BottomSheetTextInput,
  BottomSheetFlatList
} from "@gorhom/bottom-sheet";
import { Ionicons, MaterialCommunityIcons, FontAwesome5, Feather } from "@expo/vector-icons";
import ProductDetails from "@/components/products/ProductDetails";
import PriceTabs from "@/components/products/PriceTabs";
import StickyBottomCTA from "@/components/products/StickyBottomCTA";
import ProductCertification from "@/components/products/ProductCertification";
import ProductAccordion from "@/components/products/ProductAccordion";
import ProductSlider from "@/components/products/ProductSlider";
import LuxuryMarquee from "@/components/products/LuxuryMarquee";
import OfferTicker, { LUCIRA_COIN_URL } from "@/components/products/OfferTicker";
import { useProfileCompletion } from "@/lib/profileCompletion";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";
import SameCollection from "@/components/products/SameCollection";
import RecentlyViewed from "@/components/products/RecentlyViewed";
import SizeGuideContent from "@/components/products/SizeGuideContent";
import CustomerReviews from "@/components/products/CustomerReviews";
import FindLuciraStore from "@/components/products/FindLuciraStore";
import JoinLuciraCommunity from "@/components/products/JoinLuciraCommunity";
import VideoReelRow from "@/components/VideoReelRow";
import ExploreOurRange from "@/components/exploreOurRange";
import { router, useLocalSearchParams } from "expo-router";
import { fetchProduct, fetchVariantPricing, fetchStoresApi, checkPincodeApi, fetchProductReviews, fetchProductVariants, API_BASE_URL } from "@/lib/api";
import ProductImageSlider, { GALLERY_ASPECT, THUMB_SIZE } from "@/components/ProductImageSlider";
import { SKELETON } from "@/constants/skeleton";
import SimilarProductsSheet from "@/components/SimilarProductsSheet";
import QuickAddSheet, {
  ColorDotGradient as DrawerColorDot,
  getColorKey as getDrawerColorKey,
} from "@/components/QuickAddSheet";
import DeliveryLocationSheet from "@/components/DeliveryLocationSheet";
import Svg, { Circle, Path, Rect, G, Defs, ClipPath } from "react-native-svg";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useDispatch, useSelector } from "react-redux";
import { createCartApi, addToCartApi, getCartSessionId } from "@/lib/api";
import { setCartId, setCartData } from "@/store/slices/cartSlice";
import { COLORS } from "@/constants/colors";
import { TYPOGRAPHY } from "@/constants/typography";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_BACKGROUND_STYLE,
  DRAWER_WRAPPER_STYLE,
} from "@/constants/drawerStyles";
import Toast from 'react-native-toast-message';
import * as Location from 'expo-location';
import { pushPageView, pushProductView, pushPromoClick, logAddToCart, trackPriceBreakup, trackStoreVisit, trackViewSimilarClicked, trackBookAppointmentClicked, trackBookTrialClicked, trackVariantSelected, trackContactUsClicked } from "@/lib/analytics";
import { computeDgrpPlan, formatInr } from "@/lib/dgrpApi";
import { updateFloatingScroll, removeFloatingScroll } from "@/utils/stickyCtaHeight";
import { openWhatsApp, buildProductWebUrl, setWhatsAppPageContext, clearWhatsAppPageContext } from "@/utils/whatsapp";
import { createPdpStyleSheet, pdpIosValue } from "@/utils/pdpStyles";



function getEstimatedDispatchDate(isInStock, leadTime = 12) {
  return getDispatchInfo({ inStock: Boolean(isInStock), leadTime }).pdpText;
}

const getStoreDisplayName = (store) => {
  if (!store) return "";
  const storeNameMeta = store.metafields?.find(m => m.key === "store_name")?.value;
  let displayName = storeNameMeta || store.name || store.title || 'Store';
  if (!storeNameMeta) {
    const storeNameLower = displayName.toLowerCase();
    const tagMapping = {
      "Malad": ["divinecarat", "malad", "goregaon"],
      "Chembur": ["chembur", "cs1"],
      "Pune": ["pune", "ps1"],
      "Borivali": ["borivali", "bo1"],
      "Noida": ["noida", "nos18"]
    };
    for (const [friendlyName, tags] of Object.entries(tagMapping)) {
      if (tags.some(tag => storeNameLower.includes(tag))) {
        displayName = friendlyName;
        break;
      }
    }
  }

  // City comes from the API with stray spaces ("Borivali ") and sometimes as "Head Office":
  // only append a real city that the name doesn't already contain.
  const city = String(store.city || "").trim();
  if (city && !/head\s*office/i.test(city) && !displayName.toLowerCase().includes(city.toLowerCase())) {
    displayName += `, ${city}`;
  }

  return displayName;
};

/* ================= CUSTOM SKELETON ================= */
const CustomSkeleton = ({ width, height, borderRadius = 4, style, marginTop, marginRight }) => {
  const fadeAnim = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0.4,
          duration: 800,
          useNativeDriver: true,
        })
      ])
    ).start();
  }, [fadeAnim]);

  return (
    <Animated.View
      style={[
        { width, height, borderRadius, backgroundColor: SKELETON.base, opacity: fadeAnim, marginTop, marginRight },
        style
      ]}
    />
  );
};

/* ================= LUXURY TRUST FEATURE ICONS ================= */
const ShippingFeatureIcon = () => (
  <Svg width={21} height={21} viewBox="0 0 26 26" fill="none">
    <Path
      d="M21.125 18.9583C21.125 19.6766 20.8397 20.3655 20.3317 20.8734C19.8238 21.3813 19.135 21.6667 18.4167 21.6667C17.6984 21.6667 17.0095 21.3813 16.5016 20.8734C15.9937 20.3655 15.7083 19.6766 15.7083 18.9583C15.7083 18.24 15.9937 17.5512 16.5016 17.0433C17.0095 16.5353 17.6984 16.25 18.4167 16.25C19.135 16.25 19.8238 16.5353 20.3317 17.0433C20.8397 17.5512 21.125 18.24 21.125 18.9583ZM10.2917 18.9583C10.2917 19.6766 10.0063 20.3655 9.49841 20.8734C8.9905 21.3813 8.30163 21.6667 7.58333 21.6667C6.86504 21.6667 6.17616 21.3813 5.66825 20.8734C5.16034 20.3655 4.875 19.6766 4.875 18.9583C4.875 18.24 5.16034 17.5512 5.66825 17.0433C6.17616 16.5353 6.86504 16.25 7.58333 16.25C8.30163 16.25 8.9905 16.5353 9.49841 17.0433C10.0063 17.5512 10.2917 18.24 10.2917 18.9583ZM21.125 18.9585H10.2917M21.1251 18.9585H21.9517C22.19 18.9585 22.3092 18.9585 22.4088 18.9455C22.7675 18.9008 23.101 18.7379 23.3566 18.4824C23.6123 18.227 23.7755 17.8936 23.8204 17.535C23.8334 17.4342 23.8334 17.3151 23.8334 17.0767V14.0835C23.8334 12.2159 23.0915 10.4249 21.771 9.10429C20.4504 7.78372 18.6593 7.04183 16.7917 7.04183M16.2501 16.7918V7.5835C16.2501 6.05166 16.2501 5.28575 15.7734 4.81016C15.2989 4.3335 14.533 4.3335 13.0001 4.3335H5.41675C3.88491 4.3335 3.119 4.3335 2.64341 4.81016C2.16675 5.28466 2.16675 6.05058 2.16675 7.5835V16.2502C2.16675 17.2631 2.16675 17.769 2.3845 18.146C2.52712 18.393 2.73224 18.5981 2.97925 18.7407C3.35625 18.9585 3.86216 18.9585 4.87508 18.9585"
      stroke="#270F05"
      strokeWidth={1.35}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const ReturnsFeatureIcon = () => (
  <Svg width={21} height={21} viewBox="0 0 26 26" fill="none">
    <Path
      d="M0.8125 15.4375V25.1875M0.8125 23.5625H18.6875C18.6875 22.7005 18.3451 21.8739 17.7356 21.2644C17.1261 20.6549 16.2995 20.3125 15.4375 20.3125H11.375M11.375 20.3125C11.375 19.4505 11.0326 18.6239 10.4231 18.0144C9.8136 17.4049 8.98695 17.0625 8.125 17.0625H0.8125M11.375 20.3125H7.3125M7.1825 0.8125H23.6925C24.0929 0.81821 24.4747 0.982005 24.7548 1.26816C25.0349 1.55431 25.1904 1.93961 25.1875 2.34V11.7433C25.1904 12.1437 25.0349 12.529 24.7548 12.8152C24.4747 13.1013 24.0929 13.2651 23.6925 13.2708H7.1825C6.78214 13.2651 6.40028 13.1013 6.12021 12.8152C5.84015 12.529 5.6846 12.1437 5.6875 11.7433V2.34C5.6846 1.93961 5.84015 1.55431 6.12021 1.26816C6.40028 0.982005 6.78214 0.81821 7.1825 0.8125Z"
      stroke="#270F05"
      strokeWidth={1.35}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M8.66663 4.3335H10.2916M20.5833 9.75016H22.2083M13 7.04183C13 7.68829 13.2568 8.30828 13.7139 8.7654C14.171 9.22252 14.791 9.47933 15.4375 9.47933C16.0839 9.47933 16.7039 9.22252 17.161 8.7654C17.6182 8.30828 17.875 7.68829 17.875 7.04183C17.875 6.39536 17.6182 5.77538 17.161 5.31826C16.7039 4.86114 16.0839 4.60433 15.4375 4.60433C14.791 4.60433 14.171 4.86114 13.7139 5.31826C13.2568 5.77538 13 6.39536 13 7.04183Z"
      stroke="#270F05"
      strokeWidth={1.35}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const ExchangeFeatureIcon = () => (
  <Svg width={21} height={21} viewBox="0 0 26 26" fill="none">
    <Path
      d="M18.3917 21.1248C20.2953 19.8642 21.6962 17.9755 22.3501 15.788C23.004 13.6005 22.8694 11.2529 21.9699 9.15437C21.0704 7.05588 19.463 5.33961 17.4279 4.30473C15.3927 3.26984 13.0589 2.98199 10.8333 3.49135M22.2083 21.1248H18.3917V17.3331M7.58333 4.89209C5.68631 6.15733 4.29275 8.04743 3.64498 10.2337C2.99721 12.42 3.13622 14.7642 4.03782 16.8586C4.93942 18.9531 6.54659 20.6652 8.57984 21.6974C10.6131 22.7296 12.9438 23.0165 15.1667 22.5082M3.79167 4.89209H7.58333V8.66643"
      stroke="#270F05"
      strokeWidth={1.35}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const CertifiedFeatureIcon = () => (
  <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
    <Path
      d="M6 4H18L22 9.5L12 20.5L2 9.5L6 4Z"
      stroke="#270F05"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M2 9.5H22"
      stroke="#270F05"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M9.5 4L7.5 9.5L12 20.5L16.5 9.5L14.5 4"
      stroke="#270F05"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

/* ================= TRUST ROW COMPONENT ================= */
const TrustRow = ({ type, title, desc, isLast }) => {
  const renderIcon = () => {
    switch (type) {
      case "shipping":
        return <ShippingFeatureIcon />;
      case "returns":
        return <ReturnsFeatureIcon />;
      case "exchange":
        return <ExchangeFeatureIcon />;
      case "certified":
        return <CertifiedFeatureIcon />;
      default:
        return null;
    }
  };

  return (
    <View style={[styles.trustRow, isLast && { borderBottomWidth: 0 }]}>
      <View style={styles.trustIconContainer}>{renderIcon()}</View>
      <View style={styles.trustTextWrap}>
        <Text style={styles.trustTitle}>{title}</Text>
        <Text style={styles.trustDesc}>{desc}</Text>
      </View>
    </View>
  );
};

const Feature = TrustRow;
/* ================= COLOR MAP ================= */
const colorMap = {
  yellow: "#F2C94C",
  rose: "#F2A1A1",
  white: "#E5E5E5",
};

const getColorKey = (value) => {
  if (!value || typeof value !== "string") return null;
  const v = value.toLowerCase();
  if (v.includes("yellow")) return "yellow";
  if (v.includes("rose")) return "rose";
  if (v.includes("white")) return "white";
  return null;
};

const normalizeVariantId = (id) => String(id || "").replace(/.*ProductVariant\//i, "").trim();

const promoCardsData = [
  {
    id: "gold-coin",
    img: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/PDPGoldCoin.png",
    title: "Complimentary Gold Coin",
    desc: "Receive a free gold coin with this ring, making your order even more special.",
    bg: "#FDF8F5"
  },
  {
    id: "exchange",
    img: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/PDPOldGoldExchange.jpg",
    title: "Old Gold Exchange",
    desc: "Exchange your old gold at the best value and upgrade to new Lucira Jewelry with ease.",
    bg: "#FAF6F0"
  },
  {
    id: "scheme",
    img: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/PDPScheme.png",
    title: "9 + 1 Scheme",
    desc: "Complete 9 monthly payments and enjoy an extra month benefit from Lucira Jewelry.",
    bg: "#F5F8FA"
  }
];

const Product = () => {
  const insets = useSafeAreaInsets();
  const { slug, color: initialColor, initialSize, fromCart, initialVariantId, collection } = useLocalSearchParams();
  const cartItems = useSelector(s => s.cart?.items || []);

  const queryClient = useQueryClient();
  const productSlug = Array.isArray(slug) ? slug[0] : slug;
  const initialSnippet = queryClient.getQueryData(["product_snippet", productSlug]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["product", productSlug, API_BASE_URL],
    queryFn: () => fetchProduct(productSlug),
    enabled: !!productSlug,
    staleTime: __DEV__ ? 0 : 1000 * 60 * 30,
    refetchOnMount: __DEV__ ? "always" : false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });
  const rawProduct = data?.product || initialSnippet;
  const { data: variantsData, isLoading: isVariantsLoading } = useQuery({
    queryKey: ["product-variants", productSlug, API_BASE_URL],
    queryFn: () => fetchProductVariants(productSlug),
    enabled: !!productSlug && !!rawProduct && !rawProduct.variants,
    staleTime: __DEV__ ? 0 : 1000 * 60 * 30,
  });
  const product = useMemo(() => {
    if (!rawProduct) return rawProduct;
    const variants = variantsData?.variants || rawProduct.variants || (rawProduct.defaultVariant ? [rawProduct.defaultVariant] : []);
    return { ...rawProduct, variants };
  }, [rawProduct, variantsData]);
  const productReviewId = product?.shopifyId || product?.id;

  const { data: productReviewsData } = useQuery({
    queryKey: ["product-reviews", productReviewId, API_BASE_URL],
    queryFn: () => fetchProductReviews(productReviewId),
    enabled: !!productReviewId,
    staleTime: __DEV__ ? 0 : 1000 * 60 * 10,
  });

  const productReviewItems = useMemo(() => (
    productReviewsData?.items ||
    productReviewsData?.list ||
    []
  ), [productReviewsData]);

  const productReviewStats = productReviewsData?.count > 0
    ? productReviewsData
    : product?.reviewStats;

  const customiseSheetRef = useRef(null);
  const customiseSnapPoints = useMemo(() => ["85%"], []);
  const scrollY = useRef(new Animated.Value(0)).current;
  const [showInfo, setShowInfo] = useState(false);
  const HERO_HEIGHT = 600;
  const scrollRef = useRef(null);
  const productDetailsY = useRef(1000);
  const reviewsY = useRef(null); // CustomerReviews offset inside the below-the-fold container
  const flatListRef = useRef(null);
  const similarSheetRef = useRef(null);
  const [similarProduct, setSimilarProduct] = useState(null);

  const quickAddSheetRef = useRef(null);
  const [quickAddProductHandle, setQuickAddProductHandle] = useState(null);

  useEffect(() => {
    const key = `pdp-${slug}`;
    updateFloatingScroll(key, false);
    return () => removeFloatingScroll(key);
  }, [slug]);

  const [widgetsVisible, setWidgetsVisible] = useState(false);
  useEffect(() => {
    if (widgetsVisible) return;
    const id = scrollY.addListener(({ value }) => {
      if (value > 800) {
        setWidgetsVisible(true);
      }
    });
    return () => scrollY.removeListener(id);
  }, [scrollY, widgetsVisible]);

  const handleQuickAdd = useCallback((product) => {
    setQuickAddProductHandle(product.handle);
    quickAddSheetRef.current?.present();
  }, []);

  const handleShowSimilar = useCallback((product) => {
    pushPromoClick({
      creative_name: "View Similar Button",
      promo_id: String(product?.handle || product?.id || ""),
      promo_name: product?.title || "",
      location_id: "pdp",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    trackViewSimilarClicked();
    setSimilarProduct(product);
    similarSheetRef.current?.present();
  }, []);


  const lastSimilarPressTime = useRef(0);
  const handleSimilarProductPress = useCallback((handle, color) => {
    const now = Date.now();
    if (now - lastSimilarPressTime.current < 800) return;
    lastSimilarPressTime.current = now;

    similarSheetRef.current?.dismiss();
    router.push({
      pathname: `/products/${handle}`,
      params: { color }
    });
  }, []);

  const productDetailsRef = useRef(null);
  const [priceBreakup, setPriceBreakup] = useState(null);
  const [isReadyToRenderHeavy, setIsReadyToRenderHeavy] = useState(false);
  const [currentOfferIndex, setCurrentOfferIndex] = useState(0);
  const [isAddingToCart, setIsAddingToCart] = useState(false);

  /* ================= INIT TIMERS ================= */
  useEffect(() => {
    // Wait for the navigation transition to begin before rendering heavy below-the-fold elements
    const timer = setTimeout(() => {
      setIsReadyToRenderHeavy(true);
    }, 200); // 200ms delay allows the transition animation to be butter-smooth
    return () => clearTimeout(timer);
  }, []);

  /* ================= VARIANT STATE ================= */
  const [selectedColor, setSelectedColor] = useState(null);
  const [selectedSize, setSelectedSize] = useState(null);
  const [activeVariant, setActiveVariant] = useState(null);

  /* ================= ENGRAVING STATE ================= */
  const [engraving, setEngraving] = useState("");
  const [engravingFont, setEngravingFont] = useState("Lobster");
  const [savedEngraving, setSavedEngraving] = useState({ text: "", font: "" });
  const engravingSheetRef = useRef(null);
  const engravingScrollRef = useRef(null);
  const engravingSnapPoints = useMemo(() => ["90%"], []);
  const keyboardHeight = useKeyboardHeight();
  const [activePromoSlide, setActivePromoSlide] = useState(1);

  /* ================= SIZE GUIDE STATE ================= */
  const sizeGuideSheetRef = useRef(null);
  const sizeGuideSnapPoints = useMemo(() => ["85%"], []);

  /* ================= SCHEME SHEET STATE ================= */
  const schemeSheetRef = useRef(null);
  const schemeSnapPoints = useMemo(() => ["65%"], []);

  /* ================= PINCODE & STORE STATE ================= */
  const storesSheetRef = useRef(null);
  const storesSnapPoints = useMemo(() => ["80%"], []);
  const deliveryLocationSheetRef = useRef(null);
  const [pincode, setPincode] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("");

  const getDeliveryDateString = useCallback(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]}`;
  }, []);
  const [checkingPincode, setCheckingPincode] = useState(false);
  const [deliveryInfo, setDeliveryInfo] = useState({ status: "idle", message: "", coords: null });

  const [allStores, setAllStores] = useState([]);
  const [availableStores, setAvailableStores] = useState([]);
  const [nearestStore, setNearestStore] = useState(null);
  const [availableStoreCount, setAvailableStoreCount] = useState(0);

  const productPageUrl = useMemo(
    () => buildProductWebUrl(product?.handle || slug),
    [product?.handle, slug]
  );

  useEffect(() => {
    if (product?.title) {
      setWhatsAppPageContext({ type: "product", title: product.title, url: productPageUrl });
    }
    return () => {
      clearWhatsAppPageContext();
    };
  }, [product?.title, productPageUrl]);

  /* ================= SEARCH SHEET ================= */
  const globalSearchSheetRef = useRef(null);
  const openGlobalSearch = () => {
    globalSearchSheetRef.current?.present();
  };

  const calculateDistance = useCallback((lat1, lon1, lat2, lon2) => {
    if (!lat1 || !lon1 || !lat2 || !lon2) return null;
    const R = 6371;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }, []);

  useEffect(() => {
    if (!allStores.length || !activeVariant) return;

    const tagMapping = {
      "Malad": ["divinecarat", "malad", "goregaon"],
      "Chembur": ["chembur", "cs1"],
      "Pune": ["pune", "ps1"],
      "Borivali": ["borivali", "bo1"],
      "Noida": ["noida", "nos18"]
    };

    const inStoreSource =
      product?.inStoreVariants?.find(v => String(v.id) === String(activeVariant?.id)) ||
      activeVariant;
    const inStoreTags = inStoreSource?.metafields?.in_store_available || [];

    const stockStoreIds = allStores.filter(store => {
      const storeIdStr = String(store.shopifyId || store.id || store._id);
      if (inStoreTags.includes(storeIdStr)) return true;
      const storeNumericId = storeIdStr.split("/").pop();
      if (inStoreTags.some(tag => String(tag).includes(storeNumericId))) return true;

      const storeNameLower = (store.name || store.title || "").toLowerCase();
      const storeCityLower = (store.city || "").toLowerCase();

      return inStoreTags.some(tag => {
        const tagLower = String(tag).toLowerCase();
        if (tagLower.includes("gid://")) return false;
        const searchTerms = tagMapping[tag] || [tagLower];
        return searchTerms.some(term => storeNameLower.includes(term) || storeCityLower.includes(term));
      });
    }).map(s => String(s.shopifyId || s.id || s._id));

    setAvailableStoreCount(stockStoreIds.length);

    const storesWithData = allStores.map(store => {
      let distance = null;
      if (deliveryInfo?.coords && (store.latitude || store.lat) && (store.longitude || store.lng)) {
        distance = calculateDistance(
          deliveryInfo.coords.lat,
          deliveryInfo.coords.lng,
          parseFloat(store.latitude || store.lat),
          parseFloat(store.longitude || store.lng)
        );
      }
      return {
        ...store,
        distance,
        isInStock: stockStoreIds.includes(String(store.shopifyId || store.id || store._id))
      };
    });

    storesWithData.sort((a, b) => {
      if (deliveryInfo?.coords) {
        if (a.distance !== null && b.distance !== null) {
          if (a.distance !== b.distance) return a.distance - b.distance;
        } else if (a.distance !== null) {
          return -1;
        } else if (b.distance !== null) {
          return 1;
        }
      }
      if (a.isInStock && !b.isInStock) return -1;
      if (!a.isInStock && b.isInStock) return 1;
      const nameA = a.name || a.title || "";
      const nameB = b.name || b.title || "";
      return nameA.localeCompare(nameB);
    });

    setAvailableStores(storesWithData);
    setNearestStore(storesWithData.length > 0 ? storesWithData[0] : null);
  }, [allStores, activeVariant, product?.inStoreVariants, deliveryInfo?.coords, calculateDistance]);

  useEffect(() => {
    fetchStoresApi().then(data => {
      if (data && data.stores) {
        const filtered = data.stores.filter(s => {
          const combined = `${s?.name || ""} ${s?.title || ""} ${s?.address || ""} ${s?.address1 || ""} ${s?.city || ""}`.toLowerCase();
          return !combined.includes("divinecarat") && !combined.includes("head office") && !combined.includes("dlh park");
        });
        setAllStores(filtered);
      }
    }).catch(e => console.log('Error fetching stores', e));
  }, []);

  const getEstimatedDispatchDate = useCallback((isInStock, leadTime = 12) => {
    return getDispatchInfo({ inStock: Boolean(isInStock), leadTime }).pdpText;
  }, []);

  const productLeadTime = product?.leadTime || product?.metafields?.lead_time || product?.productMetafields?.lead_time;

  const calculateDispatchDate = useCallback(() => {
    const isInStock = activeVariant?.inStock === true || activeVariant?.inStock === "true";
    return getEstimatedDispatchDate(isInStock, productLeadTime);
  }, [activeVariant, productLeadTime, getEstimatedDispatchDate]);

  // Single source of truth for In-Stock (24-hr, 12 PM IST cutoff) and Made-to-Order ((lead_time || 12) + 3 days) dispatch copy.
  const isActiveVariantInStock = activeVariant?.inStock === true || activeVariant?.inStock === "true";
  const pdpDispatchInfo = useMemo(
    () => getDispatchInfo({ inStock: isActiveVariantInStock, leadTime: productLeadTime }),
    [isActiveVariantInStock, productLeadTime]
  );
  const mtoDispatchInfo = useMemo(
    () => getDispatchInfo({ inStock: false, leadTime: productLeadTime }),
    [productLeadTime]
  );

  const fetchAndSetPincode = async () => {
    try {
      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (location && location.coords) {
        const geocode = await Location.reverseGeocodeAsync({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude
        });
        if (geocode && geocode.length > 0) {
          const fetchedPincode = geocode[0].postalCode;
          if (fetchedPincode && fetchedPincode.length === 6) {
            setPincode(fetchedPincode);
            AsyncStorage.setItem('@user_pincode', fetchedPincode).catch(() => { });
            handlePincodeCheck(fetchedPincode);
          }
        }
      }
    } catch (e) {
      console.log("Error fetching location", e);
    }
  };

  useEffect(() => {
    const loadSavedPincode = async () => {
      try {
        const savedPin = await AsyncStorage.getItem('@user_pincode');
        const savedCity = await AsyncStorage.getItem('@user_delivery_city');
        if (savedPin && savedPin.length === 6) {
          setPincode(savedPin);
          if (savedCity) setDeliveryCity(savedCity);
          handlePincodeCheck(savedPin, savedCity);
        }
      } catch (e) { }
    };
    loadSavedPincode();
  }, []);

  const handlePincodeFocus = async () => {
    if (pincode && pincode.length === 6) return; // Don't auto-fetch if user already has a pincode entered
    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') {
        const { status: newStatus } = await Location.requestForegroundPermissionsAsync();
        if (newStatus === 'granted') {
          fetchAndSetPincode();
        }
      } else {
        fetchAndSetPincode();
      }
    } catch (e) { }
  };

  const handlePincodeCheck = async (pinToCheck, cityName) => {
    const pin = typeof pinToCheck === "string" ? pinToCheck : pincode;
    if (pin.length !== 6) return;
    AsyncStorage.setItem('@user_pincode', pin).catch(() => { });
    if (cityName) {
      setDeliveryCity(cityName);
      AsyncStorage.setItem('@user_delivery_city', cityName).catch(() => { });
    }
    setCheckingPincode(true);
    setDeliveryInfo({ status: "loading", message: "Checking..." });
    try {
      const res = await checkPincodeApi(pin);
      if (res && res.success && res.pincodes && res.pincodes.length > 0) {
        const dispatchMsg = calculateDispatchDate();
        const firstPin = res.pincodes[0];
        if (!cityName && (firstPin.district || firstPin.city || firstPin.office_name)) {
          const autoCity = firstPin.district || firstPin.city || firstPin.office_name;
          setDeliveryCity(autoCity);
          AsyncStorage.setItem('@user_delivery_city', autoCity).catch(() => { });
        }
        setDeliveryInfo({
          status: "deliverable",
          message: dispatchMsg,
          coords: firstPin.latitude && firstPin.longitude ? { lat: parseFloat(firstPin.latitude), lng: parseFloat(firstPin.longitude) } : null
        });
      } else {
        setDeliveryInfo({ status: "undeliverable", message: "Sorry, we do not deliver to this pincode yet." });
      }
    } catch (e) {
      setDeliveryInfo({ status: "undeliverable", message: "Error checking pincode. Please try again." });
    } finally {
      setCheckingPincode(false);
    }
  };

  /* ================= ADD TO CART ================= */
  const dispatch = useDispatch();
  const userToken = useSelector((s) => s.auth.accessToken);
  // "FREE ₹500 on completing your profile" — signed-in + incomplete only (website rule).
  const { showPrompt: showProfilePromo } = useProfileCompletion();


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



  /* ================= INIT DEFAULT VARIANT ================= */
  useEffect(() => {
    if (!product?.variants?.length) return;

    let matched = null;
    const isRing = product.productType?.toLowerCase().includes("ring") || product.options?.some(o => o.name?.toLowerCase() === "size");

    // A cart selection must take priority over storefront defaults.
    if (fromCart === "true" || fromCart === true) {
      matched = product.variants.find(v => String(v.id) === String(initialVariantId));

      // Fallback for APIs that return variant IDs in a different format.
      if (!matched && initialSize) {
        matched = product.variants.find(v => {
          const color = v.selectedOptions?.find(o => o?.name?.toLowerCase() === "color")?.value || v.color || "";
          const size = v.size || v.selectedOptions?.find(o => o?.name?.toLowerCase() === "size")?.value;
          const colorMatches = !initialColor || color.toLowerCase().includes(String(initialColor).toLowerCase());
          return colorMatches && String(size) === String(initialSize);
        });
      }
    }

    // 1. "9kt" collection rule
    if (!matched && collection && String(collection).toLowerCase().includes("9kt")) {
      const nineKtVariants = product.variants.filter(v => {
        const color = v.selectedOptions?.find(o => o?.name?.toLowerCase() === "color")?.value || v.color || "";
        const purity = v.metafields?.metal_purity || "";
        return color.toLowerCase().includes("9kt") || color.toLowerCase().includes("9k") || purity.toLowerCase().includes("9kt") || purity.toLowerCase().includes("9k");
      });
      if (nineKtVariants.length > 0) {
        const inStock = nineKtVariants.filter(v => v.availableForSale ?? v.inStock);
        matched = inStock.length > 0 ? inStock[0] : nineKtVariants[0];
      }
    }

    // 2. Try to match the initialColor from query params
    if (!matched && initialColor) {
      const colorMatched = product.variants.filter((v) => {
        const color = v.selectedOptions?.find(
          (o) => o?.name?.toLowerCase() === "color"
        )?.value || v.color;
        return color && color.toLowerCase().includes(initialColor.toLowerCase());
      });

      if (colorMatched.length > 0) {
        const inStock = colorMatched.filter(v => v.availableForSale ?? v.inStock);
        if (inStock.length > 0) {
          matched = inStock[0];
        } else {
          matched = colorMatched[0];
        }
      }
    }

    // 3. Fallback to first available or first variant
    if (!matched) {
      const inStock = product.variants.filter(v => v.availableForSale ?? v.inStock);
      if (inStock.length > 0) {
        matched = inStock[0];
      } else {
        matched = product.variants[0];
      }
    }

    if (matched) {
      const color = matched.selectedOptions?.find(
        (o) => o?.name?.toLowerCase() === "color"
      )?.value || matched.color;

      const size = matched.size || matched.selectedOptions?.find(
        (o) => o?.name?.toLowerCase() === "size"
      )?.value;

      setSelectedColor(color);
      setSelectedSize(size);
      setActiveVariant(matched);
    }

  }, [product, initialColor, initialSize, initialVariantId, fromCart, collection]);

  /* ================= PRICE BREAKUPS ================= */
  useEffect(() => {
    if (!activeVariant?.id) return;

    fetchVariantPricing(activeVariant.id)
      .then((data) => {
        setPriceBreakup(
          data?.price_breakup
            ? {
                ...data.price_breakup,
                raw_breakup: data.raw_breakup || data.price_breakup.raw_breakup || null,
              }
            : null
        );
      })
      .catch((err) => {
        console.error("Pricing fetch failed", err);
      });
  }, [activeVariant]);

  /* ================= TRACK RECENTLY VIEWED ================= */
  useEffect(() => {
    if (!product || !activeVariant) return;

    const trackRecentlyViewed = async () => {
      try {
        const stored = await AsyncStorage.getItem('@recently_viewed_products');
        let recent = stored ? JSON.parse(stored) : [];

        // Handle migration from old object-based cache to string-based cache
        recent = recent.map(p => typeof p === 'string' ? p : p.shopifyId).filter(Boolean);

        // Remove this product if it already exists to move it to the top
        recent = recent.filter(id => id !== product.shopifyId);

        recent.unshift(product.shopifyId);
        if (recent.length > 20) {
          recent = recent.slice(0, 20);
        }

        await AsyncStorage.setItem('@recently_viewed_products', JSON.stringify(recent));
      } catch (e) {
        console.log("Error tracking recently viewed", e);
      }
    };

    trackRecentlyViewed();
  }, [product, activeVariant]);

  /* ================= PDP ANALYTICS TRACKING ================= */
  const trackedProductRef = useRef(null);
  const userVariantChangeRef = useRef(false);
  useEffect(() => {
    if (!product || (!product.id && !product.shopifyId)) return;
    const resolvedVariant = activeVariant || product.defaultVariant || product?.variants?.[0];
    // Wait until a variant with SKU/ID is available when product has variants, so sku & variantId are never blank.
    if (!resolvedVariant?.id && Array.isArray(product.variants) && product.variants.length > 0) return;
    const prodId = String(product.shopifyId || product.id || "").replace("gid://shopify/Product/", "");
    const trackKey = `${productSlug}_${prodId}`;
    if (trackedProductRef.current === trackKey) return;
    trackedProductRef.current = trackKey;

    const source = Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web";
    const prodName = product.title || "";

    pushPageView({
      page_name: "PDP",
      screen_name: `product_${productSlug}`,
      location_id: "pdp",
      product_id: prodId,
      product_name: prodName,
      source,
    });

    const sellingPrice = Number(resolvedVariant?.price || product.price || 0);
    const comparePrice = Number(
      resolvedVariant?.compare_price ||
      resolvedVariant?.compareAtPrice ||
      product.compare_price ||
      product.compareAtPrice ||
      sellingPrice
    );

    pushProductView({
      shopifyId: product.shopifyId,
      product_id: prodId,
      product_name: prodName,
      sku: resolvedVariant?.sku || product?.variants?.[0]?.sku || "",
      productType: product.productType || product.type || "",
      category: product.category || product.productType || product.type || "Jewelry",
      price: sellingPrice,
      comparePrice,
      // WebEngage productView fields.
      handle: product.handle || productSlug,
      variantId: resolvedVariant?.id || resolvedVariant?.shopifyId || "",
      vendor: product.vendor || "",
      image: resolvedVariant?.image || product?.featuredImage || product?.media?.[0]?.url || product?.images?.[0] || "",
      tags: product.tags || "",
      collections: Array.isArray(product.collections) ? product.collections.map((c) => c?.title || c).filter(Boolean) : "",
      totalVariants: Array.isArray(product.variants) ? product.variants.length : 0,
      available: resolvedVariant?.availableForSale ?? resolvedVariant?.inStock ?? product?.inStock ?? true,
      source,
    });
  }, [product?.id, product?.shopifyId, productSlug, activeVariant?.id, activeVariant?.price]);


  /* ================= RENDER HELPERS (ADD HERE) ================= */
  const ColorDotGradient = ({ colorKey, style }) => {
    let colors = ["#ccc", "#ccc"];
    let locations = [0, 1];

    if (colorKey === "yellow") {
      colors = ["rgb(197, 153, 34)", "rgb(234, 213, 158)", "rgb(197, 153, 34)"];
      locations = [0.1798, 0.4814, 0.8384];
    } else if (colorKey === "rose") {
      colors = ["rgb(242, 181, 181)", "rgb(248, 219, 219)"];
      locations = [0.1036, 0.6809];
    } else if (colorKey === "white") {
      colors = ["rgb(223, 223, 223)", "rgb(243, 243, 243)", "rgb(223, 223, 223)"];
      locations = [0.2961, 0.4883, 0.6643];
    }

    return (
      <LinearGradient
        colors={colors}
        locations={locations}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={style}
      />
    );
  };

  const availableColorsSet = useMemo(() => {
    const set = new Set();
    product?.variants?.forEach(v => {
      if (v.inventory?.quantity > 0 || v.inStock || v.availableForSale) {
        const color = v.selectedOptions?.find(o => o?.name?.toLowerCase() === "color")?.value || v.color;
        if (color) set.add(color);
      }
    });
    return set;
  }, [product?.variants]);

  const availableSizesSet = useMemo(() => {
    const set = new Set();
    product?.variants?.forEach(v => {
      if (v.inventory?.quantity > 0 || v.inStock || v.availableForSale) {
        const color = v.selectedOptions?.find(o => o?.name?.toLowerCase() === "color")?.value || v.color;
        if (color === selectedColor) {
          const size = v.size || v.selectedOptions?.find(o => o?.name?.toLowerCase() === "size")?.value;
          if (size) set.add(String(size));
        }
      }
    });
    return set;
  }, [product?.variants, selectedColor]);

  const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
  const renderColorCard = (value) => {
    const isSelected = selectedColor === value;
    const isInStock = availableColorsSet.has(value);

    return (
      <AnimatedPressable
        key={value}
        onPress={() => {
          if (value !== selectedColor) {
            userVariantChangeRef.current = true;
            setSelectedColor(value);
          }
        }}
        style={[
          styles.colorCard,
          isSelected && styles.activeCard,
        ]}
      >
        {isInStock && <View style={styles.selectionDot} />}
        <ColorDotGradient colorKey={getColorKey(value)} style={styles.colorDot} />
        {(() => {
          const parts = (value || "").split(" ");
          const karat = parts[0] ? parts[0].toUpperCase() : "";
          const metalWord = parts.slice(1).join(" ").replace(/gold/i, "").trim();
          const metalDisplay = metalWord ? `${metalWord} Gold`.toUpperCase() : "";

          return (
            <View style={{ alignItems: "center", gap: 2 }}>
              <Text numberOfLines={1} textBreakStrategy="simple" style={styles.colorLabel}>{karat}</Text>
              <Text numberOfLines={1} textBreakStrategy="simple" style={styles.colorLabel}>{metalDisplay}</Text>
            </View>
          );
        })()}
      </AnimatedPressable>
    );
  };

  const renderSizeCard = (value) => {
    const isSelected = selectedSize === value;
    const isInStock = availableSizesSet.has(String(value));

    return (
      <AnimatedPressable
        key={value}
        onPress={() => {
          if (value !== selectedSize) {
            userVariantChangeRef.current = true;
            setSelectedSize(value);
          }
        }}
        style={[
          styles.sizeCard,
          isSelected && styles.activeCard,
        ]}
      >
        {isInStock && <View style={styles.selectionDot} />}
        <Text numberOfLines={1} textBreakStrategy="simple" style={styles.sizeText}>{value}</Text>
      </AnimatedPressable>
    );
  };

  /* ================= MATCH VARIANT ================= */
  useEffect(() => {
    if (!selectedColor) return;

    // Check if the product has size options
    const hasSizeOptions = product?.variants?.some((v) =>
      v.size || v.selectedOptions?.some((o) => o?.name?.toLowerCase() === "size" && o.value)
    );

    if (hasSizeOptions && !selectedSize) return;

    const matched = product?.variants?.find((v) => {
      const color = v.selectedOptions?.find(
        (o) => o?.name?.toLowerCase() === "color"
      )?.value || v.color;

      const size = v.size || v.selectedOptions?.find(
        (o) => o?.name?.toLowerCase() === "size"
      )?.value;

      if (hasSizeOptions) {
        return color === selectedColor && String(size) === String(selectedSize);
      }
      return color === selectedColor;
    });

    if (matched) {
      setActiveVariant(matched);
      if (userVariantChangeRef.current) {
        userVariantChangeRef.current = false;
        trackVariantSelected({
          productId: product?.shopifyId || product?.id || "",
          productName: product?.title || "",
          sku: matched.sku || "",
          variantId: matched.id || "",
          variantName: matched.title || [selectedColor, selectedSize].filter(Boolean).join(" / "),
          color: selectedColor || "",
          size: selectedSize ? String(selectedSize) : "",
          categoryName: product?.productType || product?.type || product?.category || "",
          categoryId: product?.productType || product?.type || "",
          price: Number(matched.price || product?.price || 0),
          comparePrice: Number(matched.compare_price || matched.compareAtPrice || product?.compare_price || product?.compareAtPrice || 0),
          location: "pdp",
        });
      }
    }
  }, [selectedColor, selectedSize, product]);

  // useEffect(() => {
  //   console.log("SelectedColor:", selectedColor);
  //   console.log("ColorKey:", getColorKey(selectedColor));
  //   console.log("FilteredMedia:", filteredMedia);
  // }, [selectedColor, filteredMedia]);

  /* ================= DERIVE LABELS (MUST BE BEFORE EARLY RETURNS) ================= */
  // Derive offers for animation
  const diamondDiscount = priceBreakup?.raw_breakup?.diamond?.discount_percent || product?.diamondDiscount || 0;
  // Same precedence as PriceTabs' "Making Charges" row, so the offer strip always shows the breakup's %:
  // a "% OFF" already in the API row label → raw making_charges / making_charge → product fallback.
  const makingRowLabel = (priceBreakup?.price || []).map(r => (typeof r?.label === "string" ? r.label.replace(/<[^>]+>/g, " ") : "")).find(l => l.toLowerCase().includes("making charge"));
  const makingLabelPercent = Number(makingRowLabel?.match(/(\d+)%\s*OFF/i)?.[1]) || 0;
  const mcDiscount = makingLabelPercent || priceBreakup?.raw_breakup?.making_charges?.discount_percent || priceBreakup?.raw_breakup?.making_charge?.discount_percent || product?.makingDiscount || 0;

  const offerSlides = useMemo(() => {
    const slides = [];
    const currentTotalPrice = activeVariant?.price || priceBreakup?.final_price || 0;
    const isDiamondJewelry = (priceBreakup?.raw_breakup?.diamond?.final || 0) > 0;
    const isGoldCoinEligible = data?.goldCoinEnabled && isDiamondJewelry && currentTotalPrice >= 50000;

    if (diamondDiscount > 0) {
      slides.push({
        id: 'diamond',
        icon: "diamond", // white vector icon, drawn by OfferTicker
        text: (
          <Text style={styles.slideText}>
            You're saving flat <Text style={styles.slideTextBold}>{diamondDiscount}% OFF</Text> on diamond prices.
          </Text>
        )
      });
    }

    if (mcDiscount > 0) {
      slides.push({
        id: 'mc',
        icon: "making", // white vector icon, drawn by OfferTicker
        text: (
          <Text style={styles.slideText}>
            You're saving flat <Text style={styles.slideTextBold}>{mcDiscount}% OFF</Text> on making charges.
          </Text>
        )
      });
    }

    if (isGoldCoinEligible) {
      slides.push({
        id: 'goldcoin',
        icon: "lucira-coin", // brand gold coin (lucira-coin.png)
        text: (
          <Text style={styles.slideText}>
            Complimentary Gold Coin available on this order
          </Text>
        )
      });
    }

    return slides;
  }, [diamondDiscount, mcDiscount, activeVariant?.price, priceBreakup]);

  // Derive Display Labels (Fast Shipping, Trending, etc.)
  const displayLabels = useMemo(() => product?.labels || [], [product?.labels]);

  // Delivery card store row: the nearest store that stocks this variant (stores are sorted by
  // distance from the delivery pincode), otherwise the nearest store, which can order it in.
  const storeToShow = availableStores.find((s) => s.isInStock) || nearestStore;
  const isStoreInStock = !!storeToShow?.isInStock;
  const isAvailableInAnyStore = availableStores.some((s) => s.isInStock);
  const showShipsToStore = isAvailableInAnyStore;
  const otherStockStores = Math.max(0, availableStoreCount - (isStoreInStock ? 1 : 0));
  const storeDistanceText =
    typeof storeToShow?.distance === "number"
      ? `${storeToShow.distance < 10 ? storeToShow.distance.toFixed(1) : Math.round(storeToShow.distance)} km away`
      : null;
  const storeSubtitleRaw = [
    storeDistanceText,
    isStoreInStock
      ? otherStockStores > 0
        ? `+${otherStockStores} more ${otherStockStores === 1 ? "store" : "stores"}`
        : "try it before you buy"
      : showShipsToStore
        ? "ships to store in 5–6 days"
        : `Made to order · ${mtoDispatchInfo.shortText}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const storeSubtitle = storeSubtitleRaw.charAt(0).toUpperCase() + storeSubtitleRaw.slice(1);

  /* ================= LOADING ================= */
  const isSnippetOnly = !data?.product && !!initialSnippet && !initialSnippet.defaultVariant;
  const isFetchingInitial = (isLoading && !initialSnippet) || isSnippetOnly || (!activeVariant && isVariantsLoading);
  if (isFetchingInitial) {
    return (
      <View style={{ flex: 1, backgroundColor: "#fff", paddingTop: insets.top }}>
        <AppHeader showSearch showWishlist showCart showBack />
        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
          {/* Gallery Placeholder (matches ProductImageSlider stage + thumbnail strip) */}
          <CustomSkeleton width="100%" height={Math.round(Dimensions.get("window").width * GALLERY_ASPECT)} borderRadius={0} />
          <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 }}>
            {[0, 1, 2, 3, 4].map((i) => (
              <CustomSkeleton key={i} width={THUMB_SIZE} height={THUMB_SIZE} borderRadius={12} />
            ))}
          </View>

          {/* Offer strip (full width) */}
          <CustomSkeleton width="100%" height={38} borderRadius={0} marginTop={6} />

          {/* Price row + taxes / price breakup */}
          <View style={{ paddingHorizontal: 16, paddingTop: 14 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <CustomSkeleton width={96} height={22} borderRadius={6} />
              <CustomSkeleton width={56} height={14} borderRadius={6} />
              <View style={{ flex: 1 }} />
              <CustomSkeleton width={118} height={22} borderRadius={11} />
            </View>
            <CustomSkeleton width={190} height={12} borderRadius={6} marginTop={12} />
          </View>

          {/* Gold "9=10 Plans" band (full width) */}
          <CustomSkeleton width="100%" height={42} borderRadius={0} marginTop={14} />

          {/* Size & customization: header + combined card (Metal row, Size row, bottom bar) */}
          <View style={{ paddingHorizontal: 16, marginTop: 22 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <CustomSkeleton width={150} height={16} borderRadius={6} />
              <CustomSkeleton width={64} height={12} borderRadius={6} />
            </View>
            <View style={{ marginTop: 10, borderWidth: 1, borderColor: SKELETON.outline, borderRadius: 14, overflow: "hidden" }}>
              {[0, 1].map((row) => (
                <View key={row}>
                  {row === 1 && <View style={{ height: 1, backgroundColor: SKELETON.outline, marginHorizontal: 14 }} />}
                  <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 12 }}>
                    <CustomSkeleton width={22} height={22} borderRadius={11} />
                    <View style={{ marginLeft: 12, flex: 1, gap: 6 }}>
                      <CustomSkeleton width={44} height={10} borderRadius={5} />
                      <CustomSkeleton width={row === 0 ? 130 : 40} height={14} borderRadius={6} />
                    </View>
                  </View>
                </View>
              ))}
              <CustomSkeleton width="100%" height={39} borderRadius={0} />
            </View>

            {/* In stock / made to order banner */}
            <CustomSkeleton width="100%" height={37} borderRadius={10} marginTop={14} />

            {/* Delivery & store card */}
            <CustomSkeleton width="100%" height={110} borderRadius={14} marginTop={14} />
          </View>
        </ScrollView>
        {/* Sticky bottom CTA: WhatsApp square + Add to Bag button (matches StickyBottomCTA) */}
        <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: Math.max(16, insets.bottom + 8), borderTopWidth: 1, borderColor: "rgba(39, 15, 5, 0.06)", borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: "#fff", flexDirection: "row", alignItems: "center", gap: 10 }}>
          <CustomSkeleton width={Platform.OS === "ios" ? 60 : 50} height={Platform.OS === "ios" ? 60 : 50} borderRadius={12} />
          <CustomSkeleton height={Platform.OS === "ios" ? 60 : 50} borderRadius={12} style={{ flex: 1 }} />
        </View>
      </View>
    );
  }

  /* ================= ERROR ================= */
  if (isError || !product) {
    return (
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <AppHeader showSearch showWishlist showCart showBack />
        <View style={styles.center}>
          <Text>Something went wrong</Text>
        </View>
      </View>
    );
  }

  /* ================= NOT FOUND ================= */
  if (!product) {
    return (
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <AppHeader showSearch showWishlist showCart showBack />
        <View style={styles.center}>
          <Text>Product not found</Text>
        </View>
      </View>
    );
  }

  /* ================= PRICE ================= */
  const price = Number(activeVariant?.price || initialSnippet?.price || 0);
  const compare = Number(activeVariant?.compareAtPrice || activeVariant?.compare_price || product?.compareAtPrice || product?.compare_price || initialSnippet?.compare_price || 0);
  const showCompare = compare > price;
  const savingsAmount = showCompare ? compare - price : 0;
  const discountPercent = showCompare ? Math.round(((compare - price) / compare) * 100) : 0;
  const monthlyPlanAmount = price > 0 ? Math.round(price / 10) : 0;
  const dgrpRaw = priceBreakup?.raw_breakup || {};
  const dgrpGoldWeight = Number(
    dgrpRaw?.metal?.weight ||
    activeVariant?.metafields?.metal_weight ||
    0
  );
  const dgrpGoldRate = Number(
    dgrpRaw?.metal?.rate_per_gram ||
    dgrpRaw?.metal?.rate ||
    (dgrpGoldWeight > 0 && Number(dgrpRaw?.metal?.cost || dgrpRaw?.metal?.value || 0) > 0
      ? Math.round(Number(dgrpRaw?.metal?.cost || dgrpRaw?.metal?.value) / dgrpGoldWeight)
      : 0)
  );
  const dgrpDiamondCharges = Number(
    dgrpRaw?.diamond?.final ||
    dgrpRaw?.diamond?.cost ||
    0
  );
  const dgrpDiamondCarat = Number(
    dgrpRaw?.diamond?.carat ||
    dgrpRaw?.diamond?.total_carat ||
    activeVariant?.metafields?.diamond_carat ||
    0
  );
  const dgrpDiamondPcs = Number(
    dgrpRaw?.diamond?.pcs ||
    dgrpRaw?.diamond?.total_pcs ||
    0
  );
  const dgrpIsDiamond = Boolean(
    dgrpDiamondCharges > 0 ||
    dgrpDiamondCarat > 0 ||
    dgrpDiamondPcs > 0 ||
    String(product?.title || "").toLowerCase().includes("diamond") ||
    String(product?.title || "").toLowerCase().includes("solitaire")
  );
  const dgrpKarat =
    activeVariant?.metafields?.metal_purity ||
    dgrpRaw?.metal?.purity ||
    "";
  const dgrpPlan = computeDgrpPlan({
    price,
    productType: product?.productType || product?.type || "",
    title: product?.title || "",
    tags: product?.tags || [],
    goldWeight: dgrpGoldWeight,
    isDiamond: dgrpIsDiamond,
    karat: dgrpKarat,
  });
  const availableSizes = Array.from(new Set(product?.variants?.map(v => v.size || v.selectedOptions?.find(o => o?.name?.toLowerCase() === "size")?.value).filter(Boolean)));
  const hasSizeOption = availableSizes.length > 0;
  const variantSKU = activeVariant?.sku

  const handleScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    {
      useNativeDriver: true,
      listener: (e) => {
        const y = e.nativeEvent.contentOffset.y;
        const shouldShowInfo = y > HERO_HEIGHT - 80;
        if (shouldShowInfo !== showInfo) {
          setShowInfo(shouldShowInfo);
        }
        updateFloatingScroll(`pdp-${slug}`, y > 220);
      },
    }
  );


  const scrollToDetails = () => {
    // Website handlePromoClick('priceBreakup', 'Product Details Section') fields.
    const pbProductId = String(product?.shopifyId || product?.id || "").replace("gid://shopify/Product/", "");
    const pbVariantId = String(activeVariant?.id || "").replace("gid://shopify/ProductVariant/", "");
    const pbImage = activeVariant?.image?.url || activeVariant?.image || product?.featuredImage?.url || product?.featuredImage || product?.media?.[0]?.url || "";
    const raw = priceBreakup?.raw_breakup || {};
    const making = raw.making_charges || raw.making_charge || {};
    const mf = activeVariant?.metafields || {};
    trackPriceBreakup({
      // Promotion info
      creative_name: "priceBreakup",
      promo_id: activeVariant?.sku || product?.sku || "",
      promo_name: product?.title || "",
      promo_position: "Product Details Section",
      // Product info
      product_id: pbProductId,
      product_name: product?.title || "",
      sku: activeVariant?.sku || "",
      variant_id: pbVariantId,
      location_id: pbVariantId,
      // URL & image
      product_url: product?.handle ? `https://lucirajewelry.com/products/${product.handle}${pbVariantId ? `?variant=${pbVariantId}` : ""}` : "",
      product_image: typeof pbImage === "string" ? pbImage : "",
      // Pricing
      price: Number(activeVariant?.price || product?.price || 0),
      comparePrice: Number(raw.original_total || activeVariant?.compare_price || activeVariant?.compareAtPrice || activeVariant?.price || 0),
      // Price breakup values (same keys as the website)
      metal_label: [mf.metal_purity || raw.metal?.purity, mf.metal_color || selectedColor].filter(Boolean).join(" "),
      gold_rate_per_g: Number(raw.metal?.rate_per_gram || raw.metal?.rate || 0),
      metal_price: Number(raw.metal?.cost || raw.metal?.value || 0),
      diamond_price_original: Number(raw.diamond?.original || 0),
      diamond_price_final: Number(raw.diamond?.final || 0),
      diamond_discount_percent: Number(raw.diamond?.discount_percent || 0),
      diamond_pcs: Number(raw.diamond?.pcs || raw.diamond?.pieces || 0),
      making_charges_original: Number(making.original || 0),
      making_charges_final: Number(making.final || making.value || 0),
      making_charges_discount_pct: Number(making.discount_percent || 0),
      gst_percent: Number(raw.gst?.percent || raw.tax?.percent || 3),
      gst_amount: Number(raw.gst?.amount || raw.tax?.value || 0),
      gemstone_price_original: Number(raw.gemstone?.original || 0),
      gemstone_price_final: Number(raw.gemstone?.final || 0),
      gemstone_pcs: Number(raw.gemstone?.pcs || raw.gemstone?.pieces || 0),
      grand_total: Number(raw.total || activeVariant?.price || product?.price || 0),
      savings_amount: Number(raw.total_savings || savingsAmount || 0),
      email: "",
      phone: "",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    if (scrollRef.current) {
      const parentY = productDetailsRef.current || 0;
      const childY = productDetailsY.current || 0;
      scrollRef.current.scrollTo({ y: Math.max(0, parentY + childY - 150), animated: true });
    }
  };

  // Gallery rating pill → jump to the reviews section.
  const scrollToReviews = () => {
    if (!scrollRef.current || reviewsY.current == null) return;
    const parentY = productDetailsRef.current || 0;
    scrollRef.current.scrollTo({ y: Math.max(0, parentY + reviewsY.current - 80), animated: true });
  };

  const getProductSummary = () => {
    if (!activeVariant) return null;
    const metafields = activeVariant.metafields || {};
    const parts = [];

    // 1. Diamond Info
    const diamond = priceBreakup?.raw_breakup?.diamond;
    if (diamond && diamond.final > 0) {
      if (diamond.clarity && diamond.color) {
        parts.push(`${diamond.clarity}, ${diamond.color}`);
      } else if (diamond.title) {
        parts.push(diamond.title);
      }
      if (diamond.carat && diamond.carat !== "0.000") {
        parts.push(`${diamond.carat}ct`);
      }
    }

    // 2. Metal Info
    const metalPurity = metafields.metal_purity || activeVariant.selectedOptions?.find(
      o => o.name.toLowerCase().includes("karat") || o.name.toLowerCase().includes("purity")
    )?.value;

    if (metalPurity) parts.push(metalPurity);

    const metalWeight = metafields.metal_weight || priceBreakup?.raw_breakup?.metal?.weight;
    if (metalWeight) parts.push(`${metalWeight}g`);

    return parts.join(" · ");
  };

  const perkCards = [
    {
      id: "coins",
      type: "coins",
      img: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/PDPGoldCoin.png",
      title: "Lucira Coins",
      desc: `Earn ${Math.floor(price * 0.04).toLocaleString("en-IN")} Lucira Coins worth ₹${Math.floor(price * 0.04).toLocaleString("en-IN")} with this order.`,
      btnText: "1 Coin = ₹1",
      actionType: "coins",
      bgColor: "#FAF7F5",
      btnBg: "#8C5A4C",
      btnColor: "#FFFFFF",
    },
    {
      id: "visit-store",
      type: "image",
      img: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/store_5f7eef5f-e3ba-4088-8fc0-c2b42ce7624e.jpg",
      title: "Visit Our Store",
      desc: "Explore and try favorite designs in person with our expert team.",
      btnText: "Book Appointment",
      actionType: "store",
      bgColor: "#FAF7F5",
      btnBg: "#8C5A4C",
      btnColor: "#FFFFFF",
    },
    {
      id: "try-at-home",
      type: "image",
      img: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Homepage_subscribe-2.jpg",
      title: "Try At Home",
      desc: "Try selected jewelry pieces from the comfort of your home.",
      btnText: "Book Home Trial",
      actionType: "home-trial",
      bgColor: "#FAF7F5",
      btnBg: "#8C5A4C",
      btnColor: "#FFFFFF",
    },
  ];

  /* ================= ADD TO CART FUNCTION ================= */
  const handleAddToCart = async () => {
    // Website handleAddToCart: promoClick fires on the tap itself, before any
    // check, and promo_id names the button ("bottom sticky cta" = sticky bar).
    pushPromoClick({
      creative_name: "add to cart cta",
      promo_id: "bottom sticky cta",
      promo_name: product?.title || "",
      location_id: "pdp",
      product_id: String(product?.id || product?.shopifyId || "").replace("gid://shopify/Product/", ""),
      variant_id: String(activeVariant?.id || "").replace("gid://shopify/ProductVariant/", ""),
      price: Number(activeVariant?.price || 0),
      offer_price: Number(activeVariant?.compare_price || activeVariant?.compareAtPrice || activeVariant?.price || 0),
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });

    if (!activeVariant?.id) {
      Toast.show({ type: "error", text1: "Please select a variant" });
      return;
    }

    const isFromCart = fromCart === "true" || fromCart === true;
    const isSameCartVariant = normalizeVariantId(activeVariant.id) === normalizeVariantId(initialVariantId);
    const isActiveVariantInStock =
      activeVariant.inStock === true ||
      activeVariant.inStock === "true" ||
      activeVariant.availableForSale === true ||
      (activeVariant.inventory?.quantity > 0) ||
      (activeVariant.inventory_quantity > 0) ||
      (activeVariant.inventoryQuantity > 0);

    if (isFromCart && isSameCartVariant && isActiveVariantInStock) {
      router.back();
      return;
    }

    if (isActiveVariantInStock) {
      const isAlreadyInCart = cartItems.some(item =>
        normalizeVariantId(item?.merchandise?.id) === normalizeVariantId(activeVariant.id)
      );
      if (isAlreadyInCart) {
        Toast.show({ type: "info", text1: "Already in cart", text2: "You have already added this item to your cart." });
        return;
      }
    }

    setIsAddingToCart(true);
    try {
      // Calculate robust diamondCharges and fallbacks
      let finalDiamondCharges = priceBreakup?.raw_breakup?.diamond?.final || 0;
      let fallbackMakingCharges = 0;
      let fallbackGst = 0;
      let fallbackFinalPrice = 0;

      // Extract exact displayed values from priceBreakup.price array (used by UI)
      let uiGoldPrice = 0;
      let uiGoldPricePerGram = 0;
      let uiMakingCharges = 0;
      let uiDiamondCharges = 0;
      let uiGst = 0;

      if (Array.isArray(priceBreakup?.price)) {
        priceBreakup.price.forEach(item => {
          let label = String(item.label || "").toLowerCase();
          // Remove commas and currency symbols to parse the numeric value
          let value = Number(String(item.value || "0").replace(/[^0-9.-]+/g, ""));

          if (label.includes("gold") || label.includes("metal")) {
            uiGoldPrice += value;
            const rateMatch = String(item.label || "").match(/(?:₹|Rs\.?|INR)?\s*([\d,.]+)\s*\/\s*g/i);
            if (rateMatch && rateMatch[1]) {
              uiGoldPricePerGram = Number(rateMatch[1].replace(/,/g, ""));
            }
          } else if (label.includes("making")) {
            uiMakingCharges += value;
          } else if (label.includes("diamond") || label.includes("vvs") || label.includes("e-f")) {
            uiDiamondCharges += value;
          } else if (label.includes("gst") || label.includes("tax")) {
            uiGst += value;
          }
        });
      }

      // Calculate fallbacks from components metafield
      let fallbackGoldPricePerGram = 0;
      let fallbackGoldWeight = 0;
      let fallbackGoldPrice = 0;
      let fallbackDiamondTotalPcs = 0;
      let fallbackDiamondCharges = 0;

      try {
        const compSource = activeVariant?.metafields?.components || product?.metafields?.components || activeVariant?.metafields?.ornaverse_components;
        const comps = typeof compSource === 'string' ? JSON.parse(compSource).components : (compSource?.components || []);

        const goldComp = comps.find(c => c.item_group_name === "Gold");
        if (goldComp) {
          fallbackGoldWeight = goldComp.weight || 0;
          fallbackGoldPrice = goldComp.amount || 0;
          fallbackGoldPricePerGram = goldComp.rate || (fallbackGoldWeight > 0 ? (fallbackGoldPrice / fallbackGoldWeight) : 0);
        }
        const diamondComps = comps.filter(c => c.item_group_name === "Diamond" || c.item_group_name === "Color Stone" || c.item_group_name === "Gemstone");
        diamondComps.forEach(d => {
          fallbackDiamondCharges += (d.amount || 0);
          fallbackDiamondTotalPcs += (d.pieces || 0);
        });

        // Apply variant_config logic (making charges, discounts)
        const config = JSON.parse(activeVariant?.metafields?.variant_config || "{}");

        let baseMaking = config.making_charges ? (config.making_charges * fallbackGoldWeight) : 0;
        let makingDiscount = config.making_charges_discount || 0;
        fallbackMakingCharges = baseMaking * (1 - (makingDiscount / 100));

        let diamondDiscount = config.diamond_discount || 0;
        fallbackDiamondCharges = fallbackDiamondCharges * (1 - (diamondDiscount / 100));

        fallbackGst = Math.round((fallbackGoldPrice + fallbackMakingCharges + fallbackDiamondCharges) * 0.03);
        fallbackFinalPrice = Math.round(fallbackGoldPrice + fallbackMakingCharges + fallbackDiamondCharges + fallbackGst);

      } catch (e) { }

      // Fallback: Calculate from variant_config if priceBreakup is not ready and no components
      if (finalDiamondCharges === 0 && fallbackDiamondCharges === 0) {
        try {
          const config = JSON.parse(activeVariant?.metafields?.variant_config || "{}");
          if (config.advanced_stone_config) {
            finalDiamondCharges = config.advanced_stone_config.reduce((acc, s) => acc + (s.stone_weight * 50000), 0);
          } else if (config.diamond_charges) {
            finalDiamondCharges = config.diamond_charges;
          }
        } catch (e) { }
      }

      // Calculate fallbacks from simple metafields
      const fallbackWeight = activeVariant?.metafields?.metal_weight || "0";
      const fallbackDiamondPcs = activeVariant?.metafields?.diamonds?.reduce((acc, d) => acc + (parseInt(d.pieces) || 0), 0) || 0;

      // Extract technical data from the breakup
      const raw = priceBreakup || {};

      const activeKarat = activeVariant?.metafields?.metal_purity || "";
      const getValidSrc = (src) => src?.url || src || "";
      const getColorSpecificImage = (p, c) => p?.variants?.find(v => v.color === c)?.image;
      const targetVid = normalizeVariantId(activeVariant?.id);
      const alreadyHasInStockInCart = cartItems.some((line) => {
        const lineVid = normalizeVariantId(line?.merchandise?.id);
        const lineStock = line?.inStock ?? line?.merchandise?.inStock ?? line?.merchandise?.product?.inStock;
        const lineIsInStock = lineStock === true || lineStock === "true" || lineStock === 1 || lineStock === "1";
        return lineVid === targetVid && lineIsInStock;
      });
      const effectiveAddInStock = isActiveVariantInStock && !alreadyHasInStockInCart;
      const dispatchFields = getOrderDispatchFields({ inStock: effectiveAddInStock, leadTime: productLeadTime });

      const productData = {
        id: product?.id || String(product?.shopifyId || "").replace("gid://shopify/Product/", ""),
        shopifyId: String(product?.shopifyId || "").includes("gid://") ? product?.shopifyId : `gid://shopify/Product/${product?.shopifyId || product?.id}`,
        handle: product?.handle,
        title: product?.title,
        variantId: String(activeVariant?.id).includes("gid://") ? activeVariant?.id : `gid://shopify/ProductVariant/${activeVariant?.id}`,
        variantTitle: activeVariant?.title,
        sku: activeVariant?.sku || "",
        price: activeVariant?.price,
        image: getValidSrc(activeVariant?.image || getColorSpecificImage(product, selectedColor) || product?.featuredImage || (product?.media && product?.media[0]?.url)),
        quantity: 1,
        inStock: effectiveAddInStock,
        ...dispatchFields,
        color: selectedColor,
        karat: activeKarat,
        size: selectedSize,
        engraving: savedEngraving?.text || "",
        engravingText: savedEngraving?.text || "",
        engravingFont: savedEngraving?.font || "",
        giftText: "",
        goldPricePerGram: uiGoldPricePerGram || raw?.raw_breakup?.metal?.rate_per_gram || raw?.raw_breakup?.metal?.rate || fallbackGoldPricePerGram || Math.round(fallbackGoldPrice / (fallbackGoldWeight || 1)) || 0,
        goldWeight: raw?.raw_breakup?.metal?.weight || fallbackGoldWeight || parseFloat(fallbackWeight) || 0,
        goldPrice: uiGoldPrice || raw?.raw_breakup?.metal?.cost || raw?.raw_breakup?.metal?.value || fallbackGoldPrice || 0,
        makingCharges: uiMakingCharges || raw?.raw_breakup?.making_charges?.final || raw?.raw_breakup?.making_charge?.value || fallbackMakingCharges || 0,
        diamondCharges: uiDiamondCharges || finalDiamondCharges || fallbackDiamondCharges || 0,
        gst: uiGst || raw?.raw_breakup?.gst?.amount || raw?.raw_breakup?.tax?.value || fallbackGst || 0,
        finalPrice: priceBreakup?.final_price || activeVariant?.price || raw?.raw_breakup?.total || fallbackFinalPrice || 0,
        diamondTotalPcs: raw?.raw_breakup?.diamond?.pcs || raw?.raw_breakup?.diamond?.pieces || fallbackDiamondTotalPcs || fallbackDiamondPcs || 0,
        metafields: activeVariant.metafields || {},
        hasVideo: Boolean(product.media?.some((m) => m.type === "VIDEO" || m.type === "EXTERNAL_VIDEO")),
        hasSimilar: Boolean(product.handle),
        reviews: product.reviews || null,
        comparePrice: activeVariant?.compare_price || activeVariant?.compareAtPrice || product.compare_price || product.compareAtPrice || "",
        compareAtPrice: activeVariant?.compare_price || activeVariant?.compareAtPrice || product.compare_price || product.compareAtPrice || "",
        fromCart: isFromCart && !isSameCartVariant,
      };

      const userId = userToken?.id || await AsyncStorage.getItem("userId");
      const sessionId = await getCartSessionId();

      const cart = await addToCartApi({
        userId,
        sessionId,
        context: "storefront",
        product: productData
      });

      dispatch(setCartData(cart));

      const source = Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web";

      logAddToCart({
        shopifyId: product?.shopifyId,
        id: String(product?.shopifyId || product?.id || "").replace("gid://shopify/Product/", ""),
        variantId: String(activeVariant?.id || "").replace("gid://shopify/ProductVariant/", ""),
        sku: activeVariant?.sku || product?.defaultVariant?.sku || "",
        title: product?.title || "",
        price: Number(activeVariant?.price || 0),
        quantity: 1,
        productType: product?.productType || product?.type || "",
        category: product?.category || product?.productType || product?.type || "Jewelry",
        // WebEngage addToCart fields (website atcData).
        handle: product?.handle || productSlug,
        comparePrice: Number(activeVariant?.compare_price || activeVariant?.compareAtPrice || product?.compare_price || product?.compareAtPrice || activeVariant?.price || 0),
        variantTitle: activeVariant?.title || "",
        vendor: product?.vendor || "",
        image: activeVariant?.image || product?.featuredImage || product?.media?.[0]?.url || "",
        tags: product?.tags || "",
        source,
      });

      Toast.show({ type: "success", text1: "Added to cart!" });
      setIsAddingToCart(false);

      router.push("/checkout/cart");
    } catch (err) {
      console.error("Add to cart failed:", err);
      Toast.show({ type: "error", text1: "Failed to add to cart" });
    } finally {
      setIsAddingToCart(false);
    }
  };
  return (
    <View style={{ flex: 1, backgroundColor: "#fff", paddingTop: insets.top }}>
      <AppHeader isPDP showWishlist showCart showSearch onSearchPress={openGlobalSearch} title={product?.title || (Array.isArray(slug) ? slug[0] : (slug || "")).replace(/-/g, " ")} />
      {showInfo && (
        <View
          style={[
            styles.pdpBackToTopWrap,
            { top: insets.top + (Platform.OS === "android" ? 78 : 76) },
          ]}
          pointerEvents="box-none"
        >
          <Reanimated.View
            entering={FadeIn.duration(180)}
            exiting={FadeOut.duration(140)}
          >
            <Pressable
              onPress={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
              accessibilityRole="button"
              accessibilityLabel="Back to top"
              style={({ pressed }) => [
                styles.pdpBackToTopPill,
                pressed && styles.pdpBackToTopPillPressed,
              ]}
            >
              <Feather name="arrow-up" size={13} color="#270F05" />
              <Text style={styles.pdpBackToTopText} allowFontScaling={false}>
                Back to top
              </Text>
            </Pressable>
          </Reanimated.View>
        </View>
      )}
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        removeClippedSubviews={true}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 140 }}
      >
        {/* IMAGE / VIDEO GALLERY — badges (Ships in 24 hrs / New arrival), share + similar capsule, counter & thumbs live inside */}
        <ProductImageSlider
          media={product.media || []}
          activeColor={selectedColor}
          activeVariant={activeVariant}
          title={product.title}
          product={product}
          labels={displayLabels}
          showShipBadge={isActiveVariantInStock}
          rating={productReviewStats}
          onRatingPress={scrollToReviews}
          onShowSimilar={handleShowSimilar}
        />
        {/* PROMO / OFFER STRIP — rotates FREE ₹500 profile promo + live offers with a smooth vertical crossfade */}
        <OfferTicker offers={offerSlides} showProfilePromo={showProfilePromo} onProfilePress={() => router.push("/rewards")} onOfferPress={scrollToDetails} />
        {/* PRICE & PLANS SECTION (D5 - GOLD BAND, EDGE TO EDGE) */}
        <View style={styles.priceContainerD5}>
          {/* TOP ROW: PRICE, STRIKETHROUGH & SAVINGS BADGE */}
          <View style={styles.d5PriceRow}>
            <View style={styles.d5PriceGroup}>
              {price > 0 ? (
                <>
                  <Text style={[styles.d5MainPrice, price >= 150000 && styles.d5MainPriceHighValue]}>
                    ₹{price.toLocaleString("en-IN")}
                  </Text>
                  {showCompare && (
                    <Text style={[styles.d5StrikePrice, price >= 150000 && styles.d5StrikePriceHighValue]}>
                      ₹{compare.toLocaleString("en-IN")}
                    </Text>
                  )}
                </>
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <CustomSkeleton width={120} height={32} borderRadius={4} />
                  {showCompare && <CustomSkeleton width={80} height={20} borderRadius={4} />}
                </View>
              )}
            </View>

            {/* YOU SAVE BADGE (ONLY IF CUT PRICE IS PRESENT) */}
            {showCompare && savingsAmount > 0 && (
              <View style={[styles.d5SaveBadge, price >= 150000 && styles.d5SaveBadgeHighValue]}>
                <Text style={[styles.d5SaveBadgeText, price >= 150000 && styles.d5SaveBadgeTextHighValue]}>
                  You save ₹{savingsAmount.toLocaleString("en-IN")} ({discountPercent}%)
                </Text>
              </View>
            )}
          </View>

          {/* SECOND ROW: TAXES & SEE PRICE BREAKUP */}
          <View style={styles.d5SubRow}>
            <Text style={styles.d5TaxText}>Inclusive of all taxes</Text>
            <Text style={styles.d5DotDivider}>·</Text>
            <Pressable style={styles.d5BreakupBtn} onPress={scrollToDetails} hitSlop={8}>
              <Text style={styles.d5BreakupText}>See price breakup</Text>
              <Ionicons name="chevron-down" size={12} color="#3A312F" style={{ marginLeft: 3 }} />
            </Pressable>
          </View>

          {/* THIRD ROW: EDGE-TO-EDGE GOLD BAND (9+1 PLAN) */}
          <Pressable
            style={styles.d5GoldBand}
            onPress={() => {
              pushPromoClick({
                creative_name: "Lucira Gold Plan Sheet",
                promo_id: "gold_plan_9_10",
                promo_name: "9+1 Plan",
                location_id: "pdp",
                source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
              });
              schemeSheetRef.current?.present();
            }}
          >
            <View style={styles.d5GoldBandLeft}>
              <Image source={{ uri: LUCIRA_COIN_URL }} style={styles.d5LuciraCoin} contentFit="contain" cachePolicy="memory-disk" />
              <Text style={styles.d5GoldBandText} numberOfLines={1}>
                <Text style={styles.d5PlanTitle}>9+1 Plan</Text>
                <Text style={styles.d5PlanMuted}> · pay </Text>
                <Text style={styles.d5PlanPay}>₹{monthlyPlanAmount.toLocaleString("en-IN")} × 9, </Text>
                <Text style={styles.d5PlanFree}>1 month free</Text>
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={15} color="#5C473A" />
          </Pressable>

          {/* FOURTH ROW: DOUBLE GOLD RATE PROTECTION (DGRP) TEASER */}
          {dgrpPlan.eligible && (
            <Pressable
              style={styles.dgrpTeaser}
              onPress={() => {
                pushPromoClick({
                  creative_name: "DGRP PDP Teaser",
                  promo_id: activeVariant?.sku || String(product?.shopifyId || product?.id || "dgrp_pdp_teaser"),
                  promo_name: product?.title || "Double Gold Rate Protection",
                  promo_position: "PDP",
                  location_id: "pdp",
                  product_id: String(product?.shopifyId || product?.id || ""),
                  product_name: product?.title || "",
                  sku: activeVariant?.sku || "",
                  price: dgrpPlan.price,
                  advance_amount: dgrpPlan.advanceAmount,
                  monthly_emi: dgrpPlan.monthlyEmi,
                  tenure_months: dgrpPlan.tenureMonths,
                  locked_gold_rate: dgrpGoldRate,
                  karat: dgrpKarat || "18KT",
                  source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                });
                const dgrpImage =
                  activeVariant?.image?.url ||
                  (typeof activeVariant?.image === "string" ? activeVariant.image : "") ||
                  product?.featuredImage?.url ||
                  (typeof product?.featuredImage === "string" ? product.featuredImage : "") ||
                  product?.media?.[0]?.url ||
                  "";
                const dgrpPayload = {
                  productId: product?.shopifyId || product?.id || "",
                  variantId: activeVariant?.id || "",
                  title: product?.title || "",
                  handle: product?.handle || "",
                  image: dgrpImage,
                  sku: activeVariant?.sku || "",
                  variantTitle: activeVariant?.title || `${dgrpKarat || "18KT"} ${selectedColor || "Yellow Gold"}`,
                  productType: product?.productType || product?.type || "",
                  price: dgrpPlan.price,
                  tenureMonths: dgrpPlan.tenureMonths,
                  advanceAmount: dgrpPlan.advanceAmount,
                  monthlyEmi: dgrpPlan.monthlyEmi,
                  lockedGoldRate: dgrpGoldRate,
                  goldWeight: dgrpGoldWeight,
                  goldPrice: Number(dgrpRaw?.metal?.cost || dgrpRaw?.metal?.value || 0),
                  makingCharges: Number(dgrpRaw?.making_charges?.final || dgrpRaw?.making_charge?.value || 0),
                  diamondCharges: dgrpDiamondCharges,
                  diamondTotalPcs: dgrpDiamondPcs,
                  diamondTotalCarat: dgrpDiamondCarat,
                  gst: Number(dgrpRaw?.gst?.amount || dgrpRaw?.tax?.value || 0),
                  isDiamond: dgrpPlan.isDiamond,
                  karat: dgrpKarat || "18KT",
                  color: selectedColor || activeVariant?.metafields?.metal_color || "Yellow Gold",
                  size: selectedSize || "",
                  giftTitle: "Free Silver Diamond Pendant",
                };
                router.push({
                  pathname: "/dgrp",
                  params: { payload: JSON.stringify(dgrpPayload) },
                });
              }}
            >
              <View style={styles.dgrpTeaserTop}>
                <Text style={styles.dgrpTeaserTitle}>Double Gold Rate Protection</Text>
                <Text style={styles.dgrpTeaserLink}>View plan</Text>
              </View>
              <Text style={styles.dgrpTeaserSub}>
                <Text style={styles.dgrpTeaserBold}>₹{formatInr(dgrpPlan.advanceAmount)} today</Text>
                {" · then ₹"}{formatInr(dgrpPlan.monthlyEmi)}/mo × {dgrpPlan.tenureMonths}
              </Text>
            </Pressable>
          )}
        </View>

        {/* SIZE & CUSTOMIZATION SECTION */}
        <View style={styles.sizeCustomSection}>
          <View style={styles.sizeSectionHeader}>
            <Text style={styles.sizeSectionTitle}>Size & customization</Text>
            {hasSizeOption && product?.productType?.toLowerCase().includes("ring") && (
              <Pressable
                onPress={() => {
                  pushPromoClick({
                    creative_name: "Size Guide Sheet",
                    promo_id: "size_guide",
                    promo_name: "Size Guide",
                    location_id: "pdp",
                    source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                  });
                  sizeGuideSheetRef.current?.present();
                }}
                hitSlop={8}
              >
                <Text style={styles.sizeGuideLink}>Size guide</Text>
              </Pressable>
            )}
          </View>

          {/* Combined Customization Card - Fully Clickable */}
          <Pressable
            style={({ pressed }) => [
              styles.customCard,
              pressed && styles.customCardPressed,
            ]}
            onPress={() => {
              pushPromoClick({
                creative_name: "Customise Sheet Card",
                promo_id: "customize",
                promo_name: "Customize",
                location_id: "pdp",
                source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
              });
              customiseSheetRef.current?.present();
            }}
            accessibilityRole="button"
            accessibilityLabel={hasSizeOption ? "Customize Size and Metal" : "Customize Metal"}
          >
            {/* Row 1: Metal */}
            <View style={styles.customCardRow}>
              {/* Same gradient swatch as the Customize drawer */}
              <DrawerColorDot
                colorKey={getDrawerColorKey(selectedColor) || "yellow"}
                style={styles.metalSwatchDot}
              />
              <View style={styles.customCardMeta}>
                <Text style={styles.customCardLabel}>Metal</Text>
                <Text style={styles.customCardValue}>
                  {/* Color options already carry karat/fineness ("14KT Yellow Gold", "999 Yellow Gold"); only prefix when missing */}
                  {(() => {
                    const colorText = (selectedColor || "").trim();
                    if (/\d\s?k|\b(999|995|990|958|950|925|916|875|750|585|375)\b|platinum|plt|pt\s?950/i.test(colorText)) {
                      return colorText;
                    }
                    const rawPurity = String(activeVariant?.karat || activeVariant?.metafields?.metal_purity || "").trim();
                    const purity = rawPurity
                      ? (/^\d+k$/i.test(rawPurity) ? `${rawPurity.toUpperCase()}T` : rawPurity)
                      : "14KT";
                    return `${purity} ${colorText || "Yellow Gold"}`;
                  })()}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={14} color="#C4B8B4" />
            </View>

            {hasSizeOption && (
              <>
                <View style={styles.customCardDivider} />

                {/* Row 2: Size (ring icon only for rings; "Earring" must not match) */}
                <View style={styles.customCardRow}>
                  {/\brings?\b/i.test(product?.productType || "") ? (
                    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" style={{ marginRight: 2 }}>
                      <Circle cx="12" cy="14" r="7.5" stroke="#270F05" strokeWidth="1.6" />
                      <Path d="M9.5 5.5L12 3L14.5 5.5L12 7.5L9.5 5.5Z" fill="#270F05" stroke="#270F05" strokeWidth="0.8" />
                    </Svg>
                  ) : (
                    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" style={{ marginRight: 2 }}>
                      <Rect x="2.75" y="7.5" width="18.5" height="9" rx="1.5" stroke="#270F05" strokeWidth="1.6" />
                      <Path d="M7 8V11M10.5 8V12.5M14 8V11M17.5 8V12.5" stroke="#270F05" strokeWidth="1.4" strokeLinecap="round" />
                    </Svg>
                  )}
                  <View style={styles.customCardMeta}>
                    <Text style={styles.customCardLabel}>
                      {/\brings?\b/i.test(product?.productType || "") ? "Ring size" : "Size"}
                    </Text>
                    <Text style={styles.customCardValue}>{selectedSize || "12"}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={14} color="#C4B8B4" />
                </View>
              </>
            )}

            {/* Bottom Bar: Customize Size & Metal */}
            <View style={styles.customizeBottomBtn}>
              <Text style={styles.customizeBottomBtnText}>
                {hasSizeOption ? "Customize Size & Metal" : "Customize Metal"}
              </Text>
              <Ionicons name="chevron-forward" size={13} color="#FFFFFF" style={{ marginLeft: 3 }} />
            </View>
          </Pressable>

          {/* IN STOCK / MADE TO ORDER BANNER */}
          {isActiveVariantInStock ? (
            <View style={styles.inStockBanner}>
              <View style={styles.inStockLeft}>
                <View style={styles.inStockDot} />
                <Text style={styles.inStockText} numberOfLines={1}>
                  <Text style={styles.inStockBold}>In stock. </Text>
                  {pdpDispatchInfo.shortText}
                </Text>
              </View>
            </View>
          ) : (
            <View style={[styles.inStockBanner, styles.mtoBanner]}>
              <View style={styles.inStockLeft}>
                <View style={[styles.inStockDot, styles.mtoDot]} />
                <Text style={[styles.inStockText, styles.mtoText]} numberOfLines={1}>
                  <Text style={[styles.inStockBold, styles.mtoText]}>Made to order. </Text>
                  {pdpDispatchInfo.shortText}
                </Text>
              </View>
            </View>
          )}

          {/* DELIVERING TO & STORE SECTION */}
          <View style={styles.deliveringHeader}>
            <View style={styles.deliveringHeaderLeft}>
              <Ionicons name="location-outline" size={15} color="#270F05" style={{ marginRight: 5 }} />
              <Text style={styles.deliveringText}>
                {pincode ? (
                  <>
                    Delivering to <Text style={styles.deliveringBold}>{pincode}{deliveryCity ? `, ${deliveryCity}` : ""}</Text>
                  </>
                ) : (
                  <Text style={styles.deliveringBold}>Select delivery location</Text>
                )}
              </Text>
            </View>
            <Pressable
              onPress={() => deliveryLocationSheetRef.current?.present()}
              hitSlop={8}
            >
              <Text style={styles.changeLinkText}>{pincode ? "Change" : "Enter Pincode"}</Text>
            </Pressable>
          </View>

          {/* Card 1: Pincode / Delivery Availability */}
          <Pressable
            style={({ pressed }) => [
              styles.deliveryPincodeCard,
              pressed && { backgroundColor: "#F3F1EF" },
            ]}
            onPress={() => deliveryLocationSheetRef.current?.present()}
            accessibilityRole="button"
            accessibilityLabel={pincode ? "Change delivery location" : "Enter delivery pincode"}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.deliveryPincodeTitle}>
                {pincode ? (
                  <>Free delivery by <Text style={styles.deliveryDateHighlight}>{getDeliveryDateString()}</Text></>
                ) : (
                  "Check delivery date & availability"
                )}
              </Text>
              <Text style={styles.deliveryPincodeSub}>
                {pincode ? "Insured shipping · tracked to your door" : "Enter pincode to see estimated delivery date"}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#9C918C" style={{ marginLeft: 8 }} />
          </Pressable>

          {/* Card 2: Find in a Store Near You */}
          <View style={styles.storeFinderCard}>
            <View style={styles.storeFinderTopRow}>
              <Image
                source={{
                  uri:
                    storeToShow?.image?.url ||
                    (typeof storeToShow?.image === "string" ? storeToShow.image : "") ||
                    "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/store_5f7eef5f-e3ba-4088-8fc0-c2b42ce7624e.jpg",
                }}
                style={styles.storeFinderThumb}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.storeFinderTitle}>Find in a store near you</Text>
                {storeToShow && isStoreInStock ? (
                  <Text style={styles.storeFinderInStock} numberOfLines={1}>
                    In stock at {getStoreDisplayName(storeToShow).split(",")[0]}
                  </Text>
                ) : storeToShow ? (
                  <Text style={styles.storeFinderSub} numberOfLines={1}>
                    Nearest store: {getStoreDisplayName(storeToShow)}
                  </Text>
                ) : (
                  <Text style={styles.storeFinderSub} numberOfLines={1}>
                    Check real-time stock at Lucira stores
                  </Text>
                )}
              </View>
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.checkAllStoresBtn,
                pressed && { backgroundColor: "#F7F5F4" },
              ]}
              onPress={() => {
                pushPromoClick({
                  creative_name: "Check Store Availability Sheet",
                  promo_id: "store_availability",
                  promo_name: "Find In Store",
                  location_id: "pdp",
                  source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                });
                storesSheetRef.current?.present();
              }}
              accessibilityRole="button"
              accessibilityLabel="Check all stores"
            >
              <Ionicons name="storefront-outline" size={16} color="#270F05" />
              <Text style={styles.checkAllStoresBtnText}>
                Check all {allStores?.length > 0 ? allStores.length : 10} stores
              </Text>
              <Ionicons name="chevron-forward" size={14} color="#270F05" />
            </Pressable>
          </View>
        </View>

        <View style={{ paddingHorizontal: 16, marginVertical: 20 }}>
          <View style={styles.divider} />
        </View>

        {/* PERKS / SERVICE CARDS: COINS, VISIT STORE, TRY AT HOME */}
        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={280 + 12}
            decelerationRate="fast"
            snapToAlignment="start"
            contentContainerStyle={{
              paddingHorizontal: 16,
              gap: 12,
            }}
          >
            {perkCards.map((item) => (
              <Pressable
                key={item.id}
                style={({ pressed }) => [
                  styles.perkCard,
                  { backgroundColor: item.bgColor },
                  pressed && { opacity: 0.92 },
                ]}
                onPress={() => {
                  if (item.actionType === "coins") {
                    pushPromoClick({
                      creative_name: "Lucira Coins Perks Card",
                      promo_id: "lucira_coins",
                      promo_name: "Lucira Coins",
                      location_id: "pdp",
                      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                    });
                    router.push("/rewards");
                  } else if (item.actionType === "store") {
                    pushPromoClick({
                      creative_name: "Visit Store Book Appointment",
                      promo_id: "book_appointment",
                      promo_name: "Book Appointment",
                      location_id: "pdp",
                      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                    });
                    trackStoreVisit({
                      action: "book_appointment",
                      product_id: product?.shopifyId || product?.id,
                      product_category: product?.productType || product?.type || "",
                    });
                    trackBookAppointmentClicked();
                    trackContactUsClicked("WhatsApp");
                    openWhatsApp("Hi, I want to book an appointment");
                  } else if (item.actionType === "home-trial") {
                    pushPromoClick({
                      creative_name: "Try At Home Book Trial",
                      promo_id: "try_at_home",
                      promo_name: "Book Home Trial",
                      location_id: "pdp",
                      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                    });
                    trackBookTrialClicked();
                    trackContactUsClicked("WhatsApp");
                    openWhatsApp(`Hi, I'd like to book a free home trial for ${product?.title || ""}${productPageUrl ? ` ${productPageUrl}` : ""}`);
                  }
                }}
              >
                <View style={styles.perkTopRow}>
                  {item.type === "coins" ? (
                    <View style={styles.perkMediaWrap}>
                      <Image
                        source={{ uri: item.img }}
                        style={styles.perkCoinImage}
                        contentFit="contain"
                      />
                    </View>
                  ) : (
                    <Image
                      source={{ uri: item.img }}
                      style={styles.perkImage}
                      contentFit="cover"
                    />
                  )}

                  <View style={styles.perkContentWrap}>
                    <Text style={styles.perkTitle} numberOfLines={1}>{item.title}</Text>
                    <Text style={styles.perkDesc} numberOfLines={2}>{item.desc}</Text>
                  </View>
                </View>

                <View style={[styles.perkActionBadge, { backgroundColor: item.btnBg }]}>
                  {item.id === "coins" ? (
                    <Image
                      source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/PDPGoldCoin.png" }}
                      style={styles.perkCoinPillIcon}
                      contentFit="contain"
                    />
                  ) : null}
                  <Text style={[styles.perkActionText, { color: item.btnColor }]}>{item.btnText}</Text>
                  <Ionicons name="chevron-forward" size={13} color={item.btnColor} style={{ marginLeft: 3 }} />
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* ENGRAVING SECTION */}
        {product?.engravingAvailable && (
          <View>
            <View style={{ paddingHorizontal: 16, marginVertical: 20 }}>
              <View style={styles.divider} />
            </View>

            <View style={styles.engravingContainer}>
              <View style={styles.engravingRow}>
                <Image
                  source={{ uri: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/engraving.png?v=1794054331" }}
                  style={styles.engravingThumb}
                  contentFit="cover"
                />
                <View style={styles.engravingMeta}>
                  <Text style={styles.engravingTitle}>Complimentary Engraving</Text>
                  <Text style={styles.engravingDesc}>
                    Personalise your ring with a custom engraving. Your chosen message will be carefully laser-engraved on the inner band.
                  </Text>
                </View>
              </View>

              <Pressable
                style={styles.engravingInputBtn}
                onPress={() => {
                  pushPromoClick({
                    creative_name: "Engraving Sheet",
                    promo_id: "engraving",
                    promo_name: "Complimentary Engraving",
                    location_id: "pdp",
                    source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                  });
                  engravingSheetRef.current?.present();
                }}
              >
                <Text style={savedEngraving.text ? styles.engravingActiveText : styles.engravingPlaceholder}>
                  {savedEngraving.text ? savedEngraving.text : "Enter name / date / initials"}
                </Text>
                <Text style={styles.engraveBtnText}>
                  {savedEngraving.text ? "EDIT" : "DONE"}
                </Text>
              </Pressable>

              {savedEngraving.text ? (
                <View style={styles.engravingSavedBadge}>
                  <Ionicons name="checkmark-circle" size={14} color="#15803D" />
                  <Text style={styles.engravingSavedText}>
                    Engraving Saved:{" "}
                    <Text style={{ fontStyle: "italic", fontWeight: "600" }}>
                      {savedEngraving.text}
                    </Text>
                  </Text>
                  <Pressable
                    onPress={() => {
                      setSavedEngraving({ text: "", font: "" });
                      setEngraving("");
                    }}
                    style={{ marginLeft: 8, padding: 4 }}
                  >
                    <Ionicons name="close" size={16} color="#7A6E68" />
                  </Pressable>
                </View>
              ) : null}
            </View>
          </View>
        )}

        {/* ASSURANCES & GUARANTEES */}
        <View style={{ paddingHorizontal: 16, marginTop: 20, marginBottom: 4 }}>
          <View style={styles.divider} />
        </View>
        <View style={styles.trustContainer}>
          <TrustRow
            type="shipping"
            title="Free, Fully Insured Shipping"
            desc="Tracked delivery straight to your doorstep"
            isLast={false}
          />
          <TrustRow
            type="returns"
            title="15-Day Hassle-Free Returns"
            desc="Full refund with easy home pickup"
            isLast={false}
          />
          <TrustRow
            type="exchange"
            title="Lifetime Exchange & Value Guarantee"
            desc="Upgrade or exchange jewelry anytime"
            isLast={false}
          />
          <TrustRow
            type="certified"
            title="Authentic IGI & Hallmark Certified"
            desc="100% certified authentic diamonds"
            isLast={true}
          />
        </View>
        <View style={{ paddingHorizontal: 16, marginTop: 4, marginBottom: 20 }}>
          <View style={styles.divider} />
        </View>

        {/* ================= HEAVY BELOW THE FOLD CONTENT ================= */}
        <View
          onLayout={(e) => {
            productDetailsRef.current = e.nativeEvent.layout.y;
          }}
        >
          <ProductDetails
            variant={activeVariant}
            description={product?.description}
            sku={variantSKU}
          />
          {(() => {
            const metafields = activeVariant?.metafields || {};
            const components = metafields?.components?.components || [];
            const hasDiamonds = (Array.isArray(metafields.diamonds) && metafields.diamonds.length > 0) ||
              components.some(c => c.item_group_name === "Diamond");
            return (
              <View onLayout={(e) => { productDetailsY.current = e.nativeEvent.layout.y; }}>
                <PriceTabs
                  priceBreakup={priceBreakup}
                  hasDiamonds={hasDiamonds}
                  activeVariant={activeVariant}
                  diamondDiscount={diamondDiscount}
                  makingDiscount={mcDiscount}
                />
              </View>
            );
          })()}
          <ProductCertification />
          <ProductAccordion />

          <ProductSlider
            title="Wear This With"
            products={product.complementaryProducts}
            maxItems={10}
            hideTracker={true}
            onQuickAdd={handleQuickAdd}
            onShowSimilar={handleShowSimilar}
          />

          <LuxuryMarquee />

          <SameCollection
            productHandle={product.handle}
            isVisible={widgetsVisible}
            onQuickAdd={handleQuickAdd}
            onShowSimilar={handleShowSimilar}
          />

          <View onLayout={(e) => { reviewsY.current = e.nativeEvent.layout.y; }}>
            <CustomerReviews
              reviews={productReviewItems}
              reviewStats={productReviewStats}
            />
          </View>

          <VideoReelRow />

          <RecentlyViewed
            currentProductHandle={product.handle}
            currentProductShopifyId={product.shopifyId}
            isVisible={widgetsVisible}
            onQuickAdd={handleQuickAdd}
            onShowSimilar={handleShowSimilar}
          />

          <FindLuciraStore
            pincode={pincode}
            setPincode={setPincode}
            handlePincodeCheck={handlePincodeCheck}
            checkingPincode={checkingPincode}
            deliveryInfo={deliveryInfo}
            availableStores={availableStores}
            product={product}
            activeVariant={activeVariant}
          />

          <ExploreOurRange />
        </View>

      </Animated.ScrollView>
      <SimilarProductsSheet
        ref={similarSheetRef}
        product={similarProduct}
        locationId="pdp"
        onProductPress={handleSimilarProductPress}
      />
      <QuickAddSheet
        ref={quickAddSheetRef}
        productHandle={quickAddProductHandle}
        locationId="pdp"
      />

      <StickyBottomCTA
        showInfo={showInfo}
        title={product.title}
        productImage={{ uri: activeVariant?.image?.url || activeVariant?.image || product?.featuredImage || product?.media?.[0]?.url }}
        price={price.toLocaleString()}
        onAddToCart={handleAddToCart}
        onWhatsapp={async () => {
          pushPromoClick({
            creative_name: "Product page whatsapp",
            promo_id: String(product?.handle || product?.id || ""),
            promo_name: product?.title || "",
            location_id: "pdp",
            source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
          });
          trackContactUsClicked("WhatsApp");
          await openWhatsApp(
            `Hi, I'd like more details on the: ${product?.title || ""}${productPageUrl ? ` ${productPageUrl}` : ""}`
          );
        }}
        isAddingToCart={isAddingToCart}
      />
      {/* =========================================================
        CUSTOMIZATION BOTTOM SHEET (Matching PLP Quick Add)
      ========================================================= */}
      <QuickAddSheet
        ref={customiseSheetRef}
        productHandle={product?.handle}
        initialProduct={product}
        initialColor={selectedColor}
        initialSize={selectedSize}
        onVariantChange={({ variant, color, size }) => {
          if (color && color !== selectedColor) setSelectedColor(color);
          if (size && size !== selectedSize) setSelectedSize(size);
          if (variant && variant.id !== activeVariant?.id) setActiveVariant(variant);
        }}
        confirmButtonText="Confirm"
        onConfirm={({ variant, color, size }) => {
          if (color && color !== selectedColor) setSelectedColor(color);
          if (size && size !== selectedSize) setSelectedSize(size);
          if (variant && variant.id !== activeVariant?.id) setActiveVariant(variant);
          customiseSheetRef.current?.dismiss();
        }}
        onDismiss={() => {
          scrollRef.current?.scrollTo({ y: Math.max(0, HERO_HEIGHT - 80), animated: true });
        }}
        locationId="pdp"
        title="Customize"
      />

      {/* =========================================================
        SCHEME BOTTOM SHEET
      ========================================================= */}
      <BottomSheetModal
        ref={schemeSheetRef}
        index={0}
        snapPoints={schemeSnapPoints}
        enableDynamicSizing={false}
        enablePanDownToClose
        handleComponent={null}
        backdropComponent={renderBackdrop}
        containerStyle={DRAWER_CONTAINER_STYLE}
        backgroundStyle={DRAWER_BACKGROUND_STYLE}
      >
        <View style={DRAWER_WRAPPER_STYLE}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>9 + 1 Monthly Scheme</Text>
            <Pressable
              hitSlop={8}
              style={styles.sheetClose}
              onPress={() => schemeSheetRef.current?.dismiss()}
              accessibilityLabel="Close Drawer"
            >
              <Ionicons name="close" size={20} color="#270F05" />
            </Pressable>
          </View>
          <BottomSheetScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 16, paddingBottom: Math.max(24, insets.bottom + 8) }}
            showsVerticalScrollIndicator={false}
          >
          {(() => {
            let schemeMonthly = Math.round(price / 10);
            schemeMonthly = Math.round(schemeMonthly / 500) * 500;
            if (schemeMonthly < 2000) schemeMonthly = 2000;
            if (schemeMonthly > 19000) schemeMonthly = 19000;

            const schemePay9 = schemeMonthly * 9;
            const schemeTotalRedeemable = schemeMonthly * 10;
            return (
              <View style={{ gap: 14 }}>
                {/* BREAKDOWN ROWS CARD */}
                <View style={{ backgroundColor: '#FAF7F5', borderRadius: 18, paddingHorizontal: 16, paddingVertical: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#EFE8E4' }}>
                    <Text style={{ fontFamily: "Figtree", fontSize: pdpIosValue(13.5), color: "#6E5E59", fontWeight: '500' }}>Product Price</Text>
                    <Text style={{ fontFamily: "Figtree", fontSize: pdpIosValue(14), fontWeight: '600', color: "#270F05" }}>₹{price.toLocaleString("en-IN")}</Text>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#EFE8E4' }}>
                    <View>
                      <Text style={{ fontFamily: "Figtree", fontSize: pdpIosValue(13.5), color: "#6E5E59", fontWeight: '500' }}>Monthly Installment</Text>
                      <Text style={{ fontFamily: "Figtree", fontSize: pdpIosValue(11.5), color: "#8C7D77", marginTop: 2 }}>9 monthly payments</Text>
                    </View>
                    <Text style={{ fontFamily: "Figtree", fontSize: pdpIosValue(14.5), fontWeight: '600', color: "#8C5A4C" }}>₹{schemeMonthly.toLocaleString("en-IN")}</Text>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#EFE8E4' }}>
                    <Text style={{ fontFamily: "Figtree", fontSize: pdpIosValue(13.5), color: "#6E5E59", fontWeight: '500' }}>You Pay (9 Months)</Text>
                    <Text style={{ fontFamily: "Figtree", fontSize: pdpIosValue(14), fontWeight: '600', color: "#270F05" }}>₹{schemePay9.toLocaleString("en-IN")}</Text>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 13 }}>
                    <Text style={{ fontFamily: "Figtree", fontSize: pdpIosValue(13.5), color: "#6E5E59", fontWeight: '500' }}>10th Month We Pay</Text>
                    <View style={{ backgroundColor: '#E6F4EA', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 }}>
                      <Text style={{ fontFamily: "Figtree", fontSize: pdpIosValue(13), fontWeight: '600', color: '#15803D' }}>+ ₹{schemeMonthly.toLocaleString("en-IN")} Free</Text>
                    </View>
                  </View>
                </View>

                {/* TOTAL REDEEMABLE SUMMARY */}
                <View style={{ backgroundColor: '#F6FBF7', borderRadius: 16, padding: 16 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <Text style={{ fontFamily: "Figtree", fontSize: pdpIosValue(14), fontWeight: "600", color: "#270F05" }}>Total Redeemable Value</Text>
                    <Text style={{ fontFamily: "Figtree", fontSize: pdpIosValue(20), fontWeight: "600", color: "#270F05" }}>₹{schemeTotalRedeemable.toLocaleString("en-IN")}</Text>
                  </View>
                  <Text style={{ fontFamily: "Figtree", fontSize: pdpIosValue(12), color: '#5C4B47', lineHeight: pdpIosValue(17.5), fontWeight: '400' }}>
                    Redeem on any diamond jewelry after 10 months. Any remaining balance can be paid at checkout.
                  </Text>
                </View>

                {/* ENROLL CTA */}
                <TouchableOpacity
                  style={{ backgroundColor: '#8C5A4C', height: pdpIosValue(48, 4), borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 2, flexDirection: 'row', gap: 8 }}
                  onPress={() => {
                    schemeSheetRef.current?.close();
                    router.push({
                      pathname: '/schemes',
                      params: {
                        amount: schemeMonthly,
                        ts: Date.now().toString()
                      }
                    });
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={{ fontFamily: "Figtree", color: '#FFFFFF', fontSize: pdpIosValue(15), fontWeight: "600" }}>Enroll Now</Text>
                  <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
                </TouchableOpacity>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingTop: 2 }}>
                  <Ionicons name="shield-checkmark" size={14} color="#15803D" />
                  <Text style={{ fontFamily: "Figtree", fontSize: pdpIosValue(12), color: "#5C4B47", fontWeight: "500" }}>Secure & Instant Enrollment</Text>
                </View>
              </View>
            );
          })()}
          </BottomSheetScrollView>
        </View>
      </BottomSheetModal>

      {/* =========================================================
        ENGRAVING BOTTOM SHEET
      ========================================================= */}
      <BottomSheetModal
        ref={engravingSheetRef}
        index={0}
        snapPoints={engravingSnapPoints}
        enableDynamicSizing={false}
        enablePanDownToClose
        handleComponent={null}
        backdropComponent={renderBackdrop}
        containerStyle={DRAWER_CONTAINER_STYLE}
        backgroundStyle={[DRAWER_BACKGROUND_STYLE, { backgroundColor: "#F8F8F8" }]}
        keyboardBehavior={Platform.OS === "web" ? "none" : Platform.OS === "android" ? "extend" : "interactive"}
        keyboardBlurBehavior="restore"
        android_keyboardInputMode="adjustResize"
      >
        <View style={[DRAWER_WRAPPER_STYLE, { backgroundColor: "#F8F8F8" }]}>
          <View style={[styles.sheetHeader, styles.engravingHeader]}>
            <Text style={styles.sheetTitle}>Engraving</Text>
            <Pressable
              hitSlop={8}
              style={styles.sheetClose}
              onPress={() => {
                Keyboard.dismiss();
                engravingSheetRef.current?.dismiss();
              }}
              accessibilityLabel="Close Drawer"
            >
              <Ionicons name="close" size={20} color="#270F05" />
            </Pressable>
          </View>

          <BottomSheetScrollView
            ref={engravingScrollRef}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.engravingScrollContent,
              Platform.OS === "android" && keyboardHeight > 0 && { paddingBottom: 24 + keyboardHeight },
            ]}
            keyboardShouldPersistTaps="handled"
            style={{ flex: 1 }}
          >
            {/* Live Preview Card */}
            <View style={styles.engravingCard}>
              <ImageBackground
                source={require("@/assets/engraving_bg.jpg")}
                style={styles.engravingPreviewBox}
                resizeMode="cover"
              >
                <View style={styles.engravingLiveBadge}>
                  <View style={styles.engravingLiveDot} />
                  <Text style={styles.engravingLiveBadgeText}>LIVE PREVIEW</Text>
                </View>
                <Text
                  style={[
                    styles.engravingPreviewText,
                    { fontFamily: engravingFont },
                    !engraving && styles.engravingPreviewPlaceholder,
                  ]}
                  numberOfLines={1}
                >
                  {engraving || "Your text"}
                </Text>
              </ImageBackground>

              <View style={styles.engravingNoteCard}>
                <Ionicons name="information-circle-outline" size={16} color="#8C5A4C" style={{ marginTop: 1 }} />
                <Text style={styles.engravingNote}>
                  Up to 8 English/alphanumeric characters (A-Z, a-z, 0-9) and symbols (♡, ∞).
                </Text>
              </View>
            </View>

            {/* Inner Engraving Input Card (placed before font grid so keyboard never hides it) */}
            <View style={styles.engravingCard}>
              <View style={styles.engravingInputRowHeader}>
                <Text style={styles.fontSectionTitle}>
                  Inner Engraving <Text style={{ color: "#C53030" }}>*</Text>
                </Text>
                <View style={styles.charCountPill}>
                  <Text style={styles.charCount}>{engraving.length}/8 chars</Text>
                </View>
              </View>

              <View style={styles.engravingInputRow}>
                <View style={styles.engravingInputWrap}>
                  <BottomSheetTextInput
                    style={styles.engravingTextInput}
                    value={engraving}
                    onChangeText={setEngraving}
                    onFocus={() => {
                      setTimeout(() => {
                        engravingScrollRef.current?.scrollTo({ y: 155, animated: true });
                      }, 180);
                    }}
                    placeholder="Type your message"
                    placeholderTextColor="#A8999A"
                    maxLength={8}
                    returnKeyType="done"
                  />
                  {engraving.length > 0 && (
                    <Pressable
                      hitSlop={8}
                      onPress={() => setEngraving("")}
                      style={styles.engravingClearIcon}
                    >
                      <Ionicons name="close-circle" size={18} color="#B8ABA6" />
                    </Pressable>
                  )}
                </View>
                <View style={styles.symbolRow}>
                  <Pressable
                    onPress={() => setEngraving((prev) => (prev + "♡").substring(0, 8))}
                    style={({ pressed }) => [styles.symbolBtn, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={styles.symbolText}>♡</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setEngraving((prev) => (prev + "∞").substring(0, 8))}
                    style={({ pressed }) => [styles.symbolBtn, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={styles.symbolText}>∞</Text>
                  </Pressable>
                </View>
              </View>
            </View>

            {/* Font Selection Card */}
            <View style={styles.engravingCard}>
              <View style={styles.engravingLabelRow}>
                <Text style={styles.fontSectionTitle}>
                  Choose a Font <Text style={{ color: "#C53030" }}>*</Text>
                </Text>
              </View>
              <View style={styles.fontGrid}>
                {["Lobster", "Yellowtail", "Satisfy", "ABeeZee"].map((font) => {
                  const isActive = engravingFont === font;
                  return (
                    <Pressable
                      key={font}
                      onPress={() => setEngravingFont(font)}
                      style={[
                        styles.fontCard,
                        isActive && styles.activeFontCard,
                      ]}
                    >
                      <Text
                        style={[
                          styles.fontCardSample,
                          isActive && styles.activeFontCardText,
                          { fontFamily: font },
                        ]}
                        numberOfLines={1}
                      >
                        Aa
                      </Text>
                      <Text
                        style={[
                          styles.fontCardName,
                          isActive && styles.activeFontCardText,
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.85}
                      >
                        {font}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </BottomSheetScrollView>

          <View
            style={[
              styles.engravingFooterBar,
              {
                paddingBottom:
                  insets.bottom > 0
                    ? insets.bottom + (Platform.OS === "ios" ? 8 : 16)
                    : Platform.OS === "ios"
                    ? 26
                    : 16,
              },
            ]}
          >
            <Pressable
              style={[styles.saveBtn, !engraving && styles.saveBtnDisabled]}
              disabled={!engraving}
              onPress={() => {
                Keyboard.dismiss();
                setSavedEngraving({ text: engraving, font: engravingFont });
                setTimeout(() => {
                  engravingSheetRef.current?.dismiss();
                }, 100);
              }}
            >
              <Text style={styles.saveBtnText}>Save Engraving</Text>
            </Pressable>
          </View>
        </View>
      </BottomSheetModal>

      {/* =========================================================
        SIZE GUIDE BOTTOM SHEET
      ========================================================= */}
      <BottomSheetModal
        ref={sizeGuideSheetRef}
        index={0}
        snapPoints={sizeGuideSnapPoints}
        enableDynamicSizing={false}
        enablePanDownToClose
        handleComponent={null}
        backdropComponent={renderBackdrop}
        containerStyle={DRAWER_CONTAINER_STYLE}
        backgroundStyle={DRAWER_BACKGROUND_STYLE}
      >
        <View style={DRAWER_WRAPPER_STYLE}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Size Guide</Text>
            <Pressable
              hitSlop={8}
              style={styles.sheetClose}
              onPress={() => sizeGuideSheetRef.current?.dismiss()}
              accessibilityLabel="Close Drawer"
            >
              <Ionicons name="close" size={20} color="#270F05" />
            </Pressable>
          </View>
          <BottomSheetScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: Math.max(24, insets.bottom + 12) }}
            style={{ flex: 1 }}
          >
            <SizeGuideContent onClose={() => sizeGuideSheetRef.current?.dismiss()} />
          </BottomSheetScrollView>
        </View>
      </BottomSheetModal>

      {/* =========================================================
        STORES BOTTOM SHEET
      ========================================================= */}
      <BottomSheetModal
        ref={storesSheetRef}
        index={0}
        snapPoints={storesSnapPoints}
        enableDynamicSizing={false}
        enablePanDownToClose
        handleComponent={null}
        backdropComponent={renderBackdrop}
        containerStyle={DRAWER_CONTAINER_STYLE}
        backgroundStyle={DRAWER_BACKGROUND_STYLE}
      >
        <View style={styles.sheetWrapper}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Store Availability</Text>
            <Pressable
              hitSlop={8}
              style={styles.sheetClose}
              onPress={() => storesSheetRef.current?.dismiss()}
              accessibilityLabel="Close Drawer"
            >
              <Ionicons name="close" size={20} color="#270F05" />
            </Pressable>
          </View>

          <View style={{ flex: 1 }}>
            {availableStores.length > 0 ? (
              <BottomSheetFlatList
                data={availableStores}
                keyExtractor={(item, index) => index.toString()}
                contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 12, paddingBottom: Math.max(24, insets.bottom + 12), gap: 12 }}
                showsVerticalScrollIndicator={false}
                renderItem={({ item: store }) => {
                  const displayName = getStoreDisplayName(store);
                  const storeTitle = /store/i.test(displayName) ? displayName : `${displayName} Store`;
                  const rawCity = store.city ? String(store.city).trim() : "";
                  const storeCity = rawCity && !/head\s*office/i.test(rawCity) ? rawCity : "";

                  const mapLinkMeta = store.metafields?.find(m => m.key === "maplink")?.value;
                  const storeLocationMeta = store.metafields?.find(m => m.key === "store_location")?.value;
                  const displayAddress = store.address1 || store.address || store.city;

                  return (
                    <View style={styles.storeRowItem}>
                      <View style={styles.storeAvailTop}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.storeAvailName} numberOfLines={1}>{storeTitle}</Text>
                          {storeCity ? (
                            <Text style={styles.storeAvailCity} numberOfLines={1}>{storeCity}</Text>
                          ) : null}
                        </View>

                        <View style={styles.storeAvailBadges}>
                          {store.distance !== null && store.distance !== undefined ? (
                            <View style={styles.storeAvailDistanceBadge}>
                              <Text style={styles.storeAvailDistanceText}>{store.distance.toFixed(1)} km</Text>
                            </View>
                          ) : null}
                          <View style={store.isInStock ? styles.storeAvailStockBadge : styles.storeAvailOrderBadge}>
                            <View style={[styles.storeAvailStockDot, { backgroundColor: store.isInStock ? '#16A34A' : '#D97706' }]} />
                            <Text style={store.isInStock ? styles.storeAvailStockText : styles.storeAvailOrderText}>
                              {store.isInStock ? "IN STOCK" : showShipsToStore ? "SHIPS TO STORE" : "MADE TO ORDER"}
                            </Text>
                          </View>
                        </View>
                      </View>

                      <Text style={styles.storeAvailAddress} numberOfLines={2}>{displayAddress}</Text>

                      <View style={styles.storeAvailBottomRow}>
                        <View style={styles.storeAvailPickupRow}>
                          <View style={[styles.storeAvailStockDot, { backgroundColor: store.isInStock ? '#16A34A' : '#D97706' }]} />
                          <Text style={styles.storeAvailPickupText} numberOfLines={1}>
                            {store.isInStock
                              ? "Ready in 2–4 hrs"
                              : showShipsToStore
                                ? "Ships in 5–6 days"
                                : mtoDispatchInfo.shortText}
                          </Text>
                        </View>

                        <View style={styles.storeAvailActionsRow}>
                          <TouchableOpacity
                            style={styles.storeAvailActionBtn}
                            activeOpacity={0.75}
                            onPress={() => {
                              pushPromoClick({
                                creative_name: "Store Modal Directions",
                                promo_id: String(store.name || store.id || ""),
                                promo_name: String(store.name || "Store Directions"),
                                location_id: "pdp",
                                source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                              });
                              if (mapLinkMeta) {
                                Linking.openURL(mapLinkMeta);
                              } else if (storeLocationMeta) {
                                Linking.openURL(storeLocationMeta);
                              } else if (store.latitude && store.longitude) {
                                Linking.openURL(`https://maps.google.com/?q=${store.latitude},${store.longitude}`);
                              } else {
                                Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(displayAddress)}`);
                              }
                            }}
                          >
                            <Ionicons name="navigate-outline" size={12} color="#5A413F" />
                            <Text style={styles.storeAvailActionText}>Directions</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.storeAvailActionBtn}
                            activeOpacity={0.75}
                            onPress={() => {
                              pushPromoClick({
                                creative_name: "Store Modal Call",
                                promo_id: String(store.name || store.id || ""),
                                promo_name: String(store.name || "Store Call"),
                                location_id: "pdp",
                                source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                              });
                              trackContactUsClicked("Call");
                              const phone = store.phone ? store.phone.replace(/[^0-9]/g, '') : "917304464910";
                              Linking.openURL(`tel:+${phone}`);
                            }}
                          >
                            <Ionicons name="call-outline" size={12} color="#5A413F" />
                            <Text style={styles.storeAvailActionText}>Call</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.storeAvailWhatsappBtn}
                            activeOpacity={0.75}
                            onPress={() => {
                              pushPromoClick({
                                creative_name: "Store Modal WhatsApp",
                                promo_id: String(store.name || store.id || ""),
                                promo_name: String(store.name || "Store WhatsApp"),
                                location_id: "pdp",
                                source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                              });
                              trackContactUsClicked("WhatsApp");
                              openWhatsApp(
                                `Hi, is the ${product?.title || ""} available to see at your ${displayName} store?${productPageUrl ? ` ${productPageUrl}` : ""}`
                              );
                            }}
                          >
                            <FontAwesome5 name="whatsapp" size={12} color="#15803D" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  );
                }}
              />
            ) : (
              <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                <ActivityIndicator size="large" color={COLORS.primaryHighlight} />
                <Text style={{ marginTop: 16, color: COLORS.gray600 }}>Loading stores...</Text>
              </View>
            )}
          </View>
        </View>
      </BottomSheetModal>

      <SearchBottomSheet ref={globalSearchSheetRef} />
      <DeliveryLocationSheet
        ref={deliveryLocationSheetRef}
        initialPincode={pincode}
        initialCity={deliveryCity}
        onLocationSelect={(loc) => {
          if (loc?.pincode) {
            setPincode(loc.pincode);
            if (loc.city) {
              setDeliveryCity(loc.city);
              AsyncStorage.setItem('@user_delivery_city', loc.city).catch(() => { });
            }
            handlePincodeCheck(loc.pincode, loc.city);
          } else {
            setPincode("");
            setDeliveryCity("");
            setDeliveryInfo({ status: "idle", message: "", coords: null });
            AsyncStorage.removeItem('@user_pincode').catch(() => {});
            AsyncStorage.removeItem('@user_delivery_city').catch(() => {});
            AsyncStorage.removeItem('@user_location_details').catch(() => {});
          }
        }}
      />
    </View>
  );
};

export default Product;

/* ================= STYLES ================= */
const styles = createPdpStyleSheet({
  /* ================= SIZE & CUSTOMIZATION SECTION ================= */
  sizeCustomSection: {
    paddingHorizontal: 16,
    marginTop: 4,
  },
  sizeSectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  sizeSectionTitle: {
    fontFamily: "Figtree",
    fontSize: 15,
    fontWeight: "600",
    color: "#1F1A18",
  },
  sizeGuideLink: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "400",
    color: "#1F1A18",
    textDecorationLine: "underline",
  },
  customCard: {
    borderWidth: 1,
    borderColor: "#EAE6E2",
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  customCardPressed: {
    backgroundColor: "#FAF7F5",
    borderColor: "#DECBC6",
  },
  customCardRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  metalSwatchDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.08)",
  },
  customCardMeta: {
    marginLeft: 12,
    flex: 1,
  },
  customCardLabel: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "400",
    color: "#8C827A",
    letterSpacing: 0.2,
  },
  customCardValue: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    fontWeight: "600",
    color: "#1F1A18",
    marginTop: 2,
  },
  customCardDivider: {
    height: 1,
    backgroundColor: "#F2ECE7",
    marginHorizontal: 14,
  },
  customizeBottomBtn: {
    backgroundColor: "#8c5a4c",
    borderTopWidth: 1,
    borderTopColor: "#8c5a4c",
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  customizeBottomBtnText: {
    fontFamily: "Figtree",
    fontSize: 13,
    fontWeight: "500",
    color: "#FFFFFF",
    letterSpacing: 0.3,
  },

  /* ================= IN STOCK BANNER ================= */
  inStockBanner: {
    backgroundColor: "#E9F4EE",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
  },
  inStockLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  inStockDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#16A34A",
    marginRight: 8,
  },
  inStockText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "400",
    color: "#1B4D3E",
  },
  inStockBold: {
    fontWeight: "600",
    color: "#1B4D3E",
  },
  mtoBanner: {
    backgroundColor: "#FFFAEB",
  },
  mtoDot: {
    backgroundColor: "#F59E0B",
  },
  mtoText: {
    color: "#3D2A05",
  },

  /* ================= DELIVERING TO & STORE CARD ================= */
  deliveringHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 18,
    marginBottom: 10,
  },
  deliveringHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  deliveringText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    color: "#6B5E5B",
    fontWeight: "400",
  },
  deliveringBold: {
    fontWeight: "600",
    color: "#1F1A18",
  },
  changeLinkText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "600",
    color: "#1F1A18",
    textDecorationLine: "underline",
  },
  deliveryPincodeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FAFAFA",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  deliveryPincodeTitle: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 14.5,
    fontWeight: "500",
    color: "#270F05",
  },
  deliveryPincodeSub: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 12.5,
    fontWeight: "400",
    color: "#7A6E68",
    marginTop: 4,
  },
  storeFinderCard: {
    backgroundColor: "#FAFAFA",
    borderRadius: 14,
    padding: 14,
    marginTop: 12,
    gap: 14,
  },
  storeFinderTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  storeFinderThumb: {
    width: 58,
    height: 58,
    borderRadius: 12,
    backgroundColor: "#EFECE9",
  },
  storeFinderTitle: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 15,
    fontWeight: "600",
    color: "#270F05",
  },
  storeFinderInStock: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 13.5,
    fontWeight: "600",
    color: "#15803D",
    marginTop: 4,
  },
  storeFinderSub: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 13,
    fontWeight: "400",
    color: "#7A6E68",
    marginTop: 4,
  },
  checkAllStoresBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#270F05",
  },
  checkAllStoresBtnText: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 14,
    fontWeight: "500",
    color: "#270F05",
  },
  deliveryStoreCard: {
    borderWidth: 0,
    borderRadius: 14,
    backgroundColor: "#FAFAFA",
    overflow: "hidden",
  },
  deliveryStoreRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  deliveryStoreIcon: {
    marginRight: 10,
    marginTop: 2,
  },
  deliveryStoreTitle: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 13.5,
    color: "#270F05",
    fontWeight: "500",
  },
  deliveryDateHighlight: {
    fontWeight: "600",
    color: "#15803D",
  },
  deliveryStoreSubtitle: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 11.5,
    fontWeight: "400",
    color: "#7A6E68",
    marginTop: 3,
  },
  deliveryStoreDivider: {
    height: 1,
    backgroundColor: "#EFECE9",
    marginHorizontal: 14,
  },
  findInStoreBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    marginLeft: 8,
  },
  findInStoreText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "600",
    color: "#1F1A18",
  },

  titleRow: {
    paddingHorizontal: 16,
    marginTop: 20,
    gap: 4,
  },
  mainTitle: {
    ...TYPOGRAPHY.h5,
    fontWeight: "700",
    color: "#270F05",
  },
  summaryText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.gray500,
    fontWeight: "500",
  },

  offerPrice: {
    ...TYPOGRAPHY.h4,
    fontWeight: "600",
  },

  crossPrice: {
    ...TYPOGRAPHY.h5,
    textDecorationLine: "line-through",
    color: COLORS.gray400,
  },

  /* ================= BOTTOM SHEET ================= */

  sheetWrapper: {
    ...DRAWER_WRAPPER_STYLE,
    position: 'relative',
  },

  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 16,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#eaeaea",
  },

  sheetClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F5F1EF",
    alignItems: "center",
    justifyContent: "center",
  },

  sheetTitle: {
    fontFamily: "Figtree",
    fontSize: 19,
    lineHeight: 24,
    fontWeight: "600",
    color: "#270F05",
    letterSpacing: -0.2,
  },

  sheetPriceRow: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 16,
    alignItems: "center",
    marginBottom: 24,
  },

  sheetOfferPrice: {
    ...TYPOGRAPHY.h3,
    fontWeight: "700",
    color: "#270F05",
  },

  sheetCrossPrice: {
    ...TYPOGRAPHY.h4,
    textDecorationLine: "line-through",
    color: COLORS.gray400,
  },

  sheetFooter: {
    padding: 16,
    paddingBottom: 16, // Safe area
    backgroundColor: COLORS.white,
  },

  btnSuccess: {
    backgroundColor: COLORS.success,
  },

  confirmButton: {
    backgroundColor: COLORS.primary, // Dark brown mapped to primary
    paddingVertical: Platform.OS === 'ios' ? 20 : 16,
    borderRadius: 8,
    alignItems: "center",
    width: '100%',
  },

  confirmText: {
    color: COLORS.white,
    fontWeight: '700',
    letterSpacing: 1,
    ...TYPOGRAPHY.body,
  },

  /* ================= LUCIRA COINS STYLES ================= */
  coinsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgGray,
    borderWidth: 1,
    borderColor: COLORS.gray100,
    borderRadius: 8,
    padding: 12,
    marginHorizontal: 16,
    marginVertical: 8,
    gap: 12,
  },
  coinsIconBox: {
    width: 40,
    height: 40,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: "rgba(184, 146, 74, 0.25)",
    backgroundColor: "#FDF8F0",
  },
  coinsTextContainer: {
    flex: 1,
    gap: 2,
  },
  coinsEarnText: {
    fontFamily: "Figtree",
    fontSize: 13,
    fontWeight: '600',
    color: "#270F05",
  },
  coinsRateText: {
    fontFamily: "Figtree",
    fontSize: 12,
    color: COLORS.gray700,
  },

  /* ================= PERK / HORIZONTAL CARDS STYLES ================= */
  perkCard: {
    backgroundColor: "#FAF7F5",
    borderRadius: 18,
    padding: 14,
    width: 280,
    justifyContent: "space-between",
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
    ...(Platform.OS === "web" ? { boxShadow: "none" } : {}),
  },
  perkTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  perkMediaWrap: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  perkCoinImage: {
    width: 40,
    height: 40,
  },
  perkImage: {
    width: 56,
    height: 56,
    borderRadius: 14,
  },
  perkContentWrap: {
    flex: 1,
    justifyContent: "center",
  },
  perkTitle: {
    fontFamily: "Figtree",
    fontSize: 15.5,
    fontWeight: "500",
    color: "#270F05",
    marginBottom: 3,
    lineHeight: 20,
  },
  perkDesc: {
    fontFamily: "Figtree",
    fontSize: 12,
    color: "#6E5E59",
    lineHeight: 17,
  },
  perkActionBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#8C5A4C",
    borderRadius: 10,
    height: pdpIosValue(36, 4),
    marginTop: 12,
  },
  perkActionText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  perkCoinPillIcon: {
    width: 14,
    height: 14,
    marginRight: 6,
  },

  /* ================= GRIDS ================= */

  selectedLabelValue: {
    fontWeight: "400",
    color: COLORS.gray500,
    textTransform: 'none',
    fontFamily: "Figtree",
    fontSize: 11,
  },

  colorGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    gap: 10,
    padding: 16,
  },

  colorCard: {
    width: "30%",
    backgroundColor: COLORS.gray50,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.gray200,
    paddingVertical: Platform.OS === 'ios' ? 20 : 16,
    paddingHorizontal: 8,
    marginBottom: 12,
    alignItems: "center",
    position: 'relative',
  },

  selectionDot: {
    position: 'absolute',
    top: 6,
    left: 6,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.success,
  },

  colorDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginBottom: 10,
  },

  colorLabel: {
    ...TYPOGRAPHY.caption,
    fontWeight: "700",
    textAlign: "center",
    color: "#270F05",
    textTransform: "uppercase",
    paddingHorizontal: 2,
    includeFontPadding: false,
  },

  sizeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    padding: 16,
  },

  sizeCard: {
    width: (Dimensions.get('window').width - 32 - 24) / 4, // 32px horizontal padding, 24px for 3 gaps of 8px
    paddingHorizontal: 4,
    minHeight: 48,
    paddingVertical: 8,
    backgroundColor: COLORS.gray50,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.gray200,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
    position: 'relative',
  },

  sizeText: {
    ...TYPOGRAPHY.body,
    fontWeight: "600",
    color: "#270F05",
    textAlign: "center",
    paddingHorizontal: 2,
    includeFontPadding: false,
  },

  activeCard: {
    borderColor: COLORS.black,
    borderWidth: 2,
    backgroundColor: COLORS.white,
  },

  stockText: {
    ...TYPOGRAPHY.overline,
    marginTop: 4,
  },

  /* ================= REST OF PDP ================= */

  container: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 14,
  },

  pincodeBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.gray200,
    borderRadius: 8,
    paddingHorizontal: 10,
  },

  input: {
    flex: 1,
    height: 42,
  },

  locateBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  locateText: {
    ...TYPOGRAPHY.caption,
    fontWeight: "600",
  },

  deliveryText: {
    marginTop: 10,
    ...TYPOGRAPHY.label,
    color: COLORS.gray700,
  },

  highlight: {
    color: COLORS.greenSuccess,
    fontWeight: "600",
  },

  separator: {
    ...TYPOGRAPHY.body,
    color: "#3A312F",
  },

  /* ================= REVAMPED UI STYLES ================= */
  promoBanner: {
    backgroundColor: COLORS.primaryHighlight,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 5,
    paddingHorizontal: 16,
  },
  promoLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  coinIcon: {
    width: 20,
    height: 20,
    borderRadius: 12,
    backgroundColor: COLORS.goldYellow,
    justifyContent: "center",
    alignItems: "center",
  },
  coinText: {
    color: COLORS.gold,
    ...TYPOGRAPHY.caption,
    fontWeight: "700",
  },
  promoText: {
    color: COLORS.white,
    ...TYPOGRAPHY.caption,
    fontWeight: "600",
    alignItems: "center",
  },
  claimBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  claimText: {
    color: COLORS.white,
    fontFamily: "Figtree",
    fontSize: 9,
    fontWeight: "700",
    textTransform: "uppercase",
  },

  infoSection: {
    backgroundColor: COLORS.bgGray,
    marginTop: 6,
    paddingBottom: 16,
    marginBottom: 8,
  },
  priceContainerD5: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    paddingTop: 16,
    marginBottom: 8,
  },
  d5PriceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    rowGap: 8,
    columnGap: 10,
  },
  d5PriceGroup: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    flexShrink: 1,
  },
  d5MainPrice: {
    fontFamily: "Figtree",
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
    color: "#181413",
    letterSpacing: -0.8,
    fontVariant: ["tabular-nums"],
    includeFontPadding: false,
  },
  d5MainPriceHighValue: {
    fontSize: 21,
    lineHeight: 27,
    letterSpacing: -0.8,
    color: "#15110F",
  },
  d5StrikePrice: {
    fontFamily: "Figtree",
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "400",
    color: "#71717A",
    textDecorationLine: "line-through",
  },
  d5StrikePriceHighValue: {
    fontSize: 13.5,
    color: "#8C827A",
  },
  d5SaveBadge: {
    backgroundColor: "#E6F4EA",
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  d5SaveBadgeHighValue: {
    backgroundColor: "#F2F9F4",
    borderWidth: 1,
    borderColor: "#D2EBD9",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  d5SaveBadgeText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "600",
    color: "#1B7E35",
    includeFontPadding: false,
  },
  d5SaveBadgeTextHighValue: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "600",
    color: "#15803D",
    includeFontPadding: false,
    letterSpacing: 0.1,
  },
  d5SubRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
    marginBottom: 14,
  },
  d5TaxText: {
    fontFamily: "Figtree",
    fontSize: 12,
    color: "#786F6B",
    fontWeight: "400",
  },
  d5DotDivider: {
    fontSize: 12,
    color: "#C4B8B4",
    marginHorizontal: 6,
  },
  d5BreakupBtn: {
    flexDirection: "row",
    alignItems: "center",
  },
  d5BreakupText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "500",
    color: "#3A312F",
    textDecorationLine: "underline",
  },
  d5GoldBand: {
    marginHorizontal: -16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#F9F4EB",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  d5GoldBandLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  d5LuciraCoin: {
    width: 22,
    height: 22,
  },
  dgrpTeaser: {
    paddingTop: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F2EEEB",
    gap: 5,
  },
  dgrpTeaserTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dgrpTeaserTitle: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 12,
    fontWeight: "500",
    color: "#8A6A3A",
  },
  dgrpTeaserLink: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 12,
    fontWeight: "400",
    color: "#1F1A18",
    textDecorationLine: "underline",
  },
  dgrpTeaserSub: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 13,
    fontWeight: "400",
    color: "#6E5E59",
  },
  dgrpTeaserBold: {
    fontFamily: "Figtree",
    includeFontPadding: false,
    fontSize: 13,
    fontWeight: "600",
    color: "#2E1E1C",
  },
  d5CoinCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#E3BA5E",
    borderWidth: 1.5,
    borderColor: "#CFA03C",
    justifyContent: "center",
    alignItems: "center",
  },
  d5CoinRupee: {
    fontSize: 12,
    fontWeight: "600",
    color: "#5C3E08",
    includeFontPadding: false,
  },
  d5GoldBandText: {
    fontFamily: "Figtree",
    fontSize: 13,
    color: "#2E1E1C",
    flexShrink: 1,
  },
  d5PlanTitle: {
    fontWeight: "600",
    color: "#2E1E1C",
  },
  d5PlanMuted: {
    fontWeight: "400",
    color: "#4A3B39",
  },
  d5PlanPay: {
    fontWeight: "600",
    color: "#2E1E1C",
  },
  d5PlanFree: {
    fontWeight: "600",
    color: "#8C6324",
  },
  priceContainer: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    paddingTop: 16,
    marginBottom: 8,
  },
  priceRow: {
    alignItems: "center",
    justifyContent: "space-between",
  },
  breakupBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  breakupText: {
    ...TYPOGRAPHY.label,
    color: COLORS.gray600,
    fontWeight: "500",
  },
  iconStyle: {
    width: 10,
    height: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  priceRowMain: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  mainPriceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  mainPrice: {
    ...TYPOGRAPHY.h3,
    fontWeight: "700",
    color: "#270F05",
  },
  strikePrice: {
    ...TYPOGRAPHY.bodyLarge,
    color: COLORS.gray400,
    textDecorationLine: "line-through",
  },
  taxText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.gray400,
    marginTop: 2,
  },
  plansContainer: {
    alignItems: "center",
    flexDirection: "column",
  },
  planBadge: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 8,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  planBadgeText: {
    color: COLORS.white,
    fontFamily: "Figtree",
    fontSize: 9,
    fontWeight: "700",
  },
  plansBtn: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    borderRadius: 5,
    gap: 4,
  },
  plansBtnText: {
    ...TYPOGRAPHY.caption,
    fontWeight: "700",
    color: "#270F05",
  },
  offerSlideCard: {
    borderWidth: 1.4,
    borderStyle: 'dashed',
    borderColor: COLORS.success,
    borderRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.successSoft,
  },
  offerSlideIcon: {
    width: 20,
    height: 20,
  },
  offerSlideEmoji: {
    fontFamily: "Figtree",
    fontSize: 16,
  },
  // Offer messages render inside the rose OfferTicker strip → white text.
  slideText: {
    fontFamily: "Figtree",
    fontSize: 12,
    lineHeight: 16,
    color: "#FFFFFF",
  },
  slideTextBold: {
    fontWeight: "600",
    color: "#FFFFFF",
  },

  deliverySection: {
    marginTop: 6,
    paddingHorizontal: 16,
  },
  deliveryTitle: {
    ...TYPOGRAPHY.label,
    fontWeight: "500",
    color: "#3A312F",
    marginBottom: 10,
    textTransform: "uppercase",
  },
  pincodeRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
  },
  pincodeText: {
    ...TYPOGRAPHY.body,
    color: "#3A312F",
    fontWeight: "500",
  },
  findStoreBtn: {
    borderWidth: 1,
    borderColor: COLORS.btnBackground,
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  findStoreText: {
    ...TYPOGRAPHY.caption,
    fontWeight: "700",
    color: "#270F05",
  },
  deliveryInfoRow: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 16,
    alignItems: "flex-start",
  },
  infoIconBox: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: COLORS.infoSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  infoTextBox: {
    flex: 1,
  },
  infoMainText: {
    ...TYPOGRAPHY.body,
    fontWeight: "600",
    color: "#270F05",
  },
  infoSubText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.gray500,
    marginTop: 4,
  },
  linkText: {
    color: COLORS.primary,
    fontWeight: "700",
  },
  divider: {
    width: "100%",
    height: 1,
    backgroundColor: "#EFE8E4",
    marginVertical: 4,
  },

  sizeContainer: {
    paddingHorizontal: 16,
    marginVertical: 8,
  },

  titleContainer: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  sectionTitle: {
    ...TYPOGRAPHY.label,
    fontWeight: "600",
    color: "#270F05",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  sectionLinkText: {
    ...TYPOGRAPHY.label,
    fontWeight: "500",
    color: COLORS.primaryLight,
  },

  customBlock: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.gray300
  },

  customTextLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 4,
  },
  colorWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  miniColorDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.gray100, // gray-100
  },
  customValueText: {
    ...TYPOGRAPHY.body, // text-sm
    color: "#3A312F", // text-gray-900
    fontWeight: "500", // font-medium
  },
  vLine: {
    width: 1,
    height: 16, // h-4
    backgroundColor: COLORS.gray300, // bg-gray-300
  },

  customBtn: {
    marginTop: 10,
    borderRadius: 6,
    backgroundColor: COLORS.btnBackground,
    alignItems: "center",
    justifyContent: "center",
    height: Platform.OS === 'ios' ? 56 : 48,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  buttonText: {
    letterSpacing: 1,
    ...TYPOGRAPHY.body,
    textTransform: 'uppercase',
    color: COLORS.primaryHighlight,
    fontWeight: '600'
  },

  description: {
    marginHorizontal: 12,
    marginVertical: 16,
    lineHeight: 20,
    color: "#3A312F",
  },
  cardContainer: {
    gap: 14,
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    marginVertical: 8,
  },
  card: {
    flexDirection: "row",
    backgroundColor: COLORS.white,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.gray200,
    alignItems: "stretch",
  },

  cardImage: {
    width: Platform.OS === 'ios' ? 124 : 110,
    height: "100%",
    alignSelf: 'stretch',
  },

  cardContent: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 14,
    gap: 6
  },

  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  cardTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: "600",
    color: "#270F05",
  },

  cardDesc: {
    ...TYPOGRAPHY.caption,
    color: COLORS.gray600,
  },

  primaryBtn: {
    backgroundColor: COLORS.btnBackground,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    borderRadius: 6,
    alignItems: "center",
  },

  primaryBtnText: {
    color: COLORS.white,
    ...TYPOGRAPHY.caption,
    fontWeight: "600",
  },

  secondaryBtn: {
    backgroundColor: COLORS.pinkAccent,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    borderRadius: 6,
    alignItems: "center",
  },

  secondaryBtnText: {
    color: COLORS.white,
    ...TYPOGRAPHY.caption,
    fontWeight: "600",
  },

  trustContainer: {
    marginHorizontal: 16,
    backgroundColor: "transparent",
  },
  trustRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    gap: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F0EAE5",
  },
  trustIconContainer: {
    width: 30,
    height: 30,
    backgroundColor: "transparent",
    justifyContent: "center",
    alignItems: "center",
  },
  trustTextWrap: {
    flex: 1,
    justifyContent: "center",
  },
  trustTitle: {
    fontFamily: "Figtree",
    fontSize: 13,
    fontWeight: "600",
    color: "#270F05",
    lineHeight: 18,
    marginBottom: 2,
  },
  trustDesc: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "400",
    color: "#7A6E68",
    lineHeight: 16,
  },
  storeRowItem: {
    borderRadius: 16,
    padding: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#EAE2DC",
  },
  storeAvailTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  storeAvailName: {
    fontFamily: "Figtree",
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "600",
    color: "#270F05",
    letterSpacing: -0.1,
  },
  storeAvailCity: {
    fontFamily: "Figtree",
    fontSize: 12,
    lineHeight: 16,
    color: "#71717A",
    fontWeight: "400",
    marginTop: 2,
  },
  storeAvailBadges: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  storeAvailDistanceBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 12,
    backgroundColor: "#F5EFEB",
  },
  storeAvailDistanceText: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
    color: "#5A413F",
    includeFontPadding: false,
  },
  storeAvailStockBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 12,
    backgroundColor: "#ECFDF3",
    gap: 5,
  },
  storeAvailOrderBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 12,
    backgroundColor: "#FFF4E5",
    gap: 5,
  },
  storeAvailStockDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  storeAvailStockText: {
    fontFamily: "Figtree",
    fontSize: 10.5,
    fontWeight: "600",
    color: "#15803D",
    includeFontPadding: false,
  },
  storeAvailOrderText: {
    fontFamily: "Figtree",
    fontSize: 10.5,
    fontWeight: "600",
    color: "#B45309",
    includeFontPadding: false,
  },
  storeAvailAddress: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: "400",
    color: "#71717A",
    marginTop: 6,
    marginBottom: 12,
  },
  storeAvailBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F2ECE8",
    gap: 8,
  },
  storeAvailPickupRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
    marginRight: 6,
  },
  storeAvailPickupText: {
    fontFamily: "Figtree",
    fontSize: 12,
    color: "#5A413F",
    fontWeight: "500",
  },
  storeAvailActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  storeAvailActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: pdpIosValue(28, 4),
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: "#FAF7F5",
    borderWidth: 1,
    borderColor: "#EAE2DC",
  },
  storeAvailActionText: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "600",
    color: "#5A413F",
  },
  storeAvailWhatsappBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: pdpIosValue(28, 4),
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: "#ECFDF3",
    borderWidth: 1,
    borderColor: "#BBF7D0",
  },
  outline: {
    color: COLORS.primary,
  },

  linkedText: {
    color: COLORS.primary,
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "600",
    textDecorationLine: "underline",
  },

  promoCardItem: {
    flexDirection: "row",
    width: Math.min(335, Math.round(Dimensions.get('window').width * 0.82)),
    backgroundColor: "#FAF6F0",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: "center",
    gap: 13,
    borderWidth: 1,
    borderColor: "#F0E9E4",
  },
  promoCardImg: {
    width: 86,
    height: 86,
    borderRadius: 12,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  promoCardContent: {
    flex: 1,
    justifyContent: "center",
  },
  promoCardTitle: {
    fontFamily: "Figtree",
    fontSize: 15.5,
    fontWeight: "600",
    fontStyle: "italic",
    color: "#270F05",
    lineHeight: 20,
  },
  promoCardDesc: {
    fontFamily: "Figtree",
    fontSize: 12,
    color: "#5A4E49",
    lineHeight: 16.5,
    marginTop: 3,
    minHeight: pdpIosValue(33, 4),
  },
  perkInlineBadge: {
    alignSelf: "flex-start",
    marginTop: 7,
    paddingHorizontal: 11,
    paddingVertical: 4.5,
    borderRadius: 14,
    backgroundColor: "#FAF7F5",
    borderWidth: 1,
    borderColor: "#EAE2DC",
    flexDirection: "row",
    alignItems: "center",
  },
  perkCoinInlineText: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
    color: "#270F05",
  },
  perkInlineBtn: {
    alignSelf: "flex-start",
    marginTop: 7,
    paddingHorizontal: 11,
    paddingVertical: 4.5,
    borderRadius: 14,
    backgroundColor: "#FAF7F5",
    borderWidth: 1,
    borderColor: "#EAE2DC",
    flexDirection: "row",
    alignItems: "center",
  },
  perkInlineBtnText: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
    color: "#270F05",
  },
  promoProgressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    marginTop: 12,
  },
  promoProgressTrack: {
    flex: 1,
    height: 3,
    backgroundColor: "#EFEBE7",
    borderRadius: 2,
    overflow: "hidden",
  },
  promoProgressBar: {
    height: "100%",
    backgroundColor: "#594340",
    borderRadius: 2,
  },
  promoCounterText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "600",
    color: "#270F05",
    minWidth: 26,
    textAlign: "right",
  },

  /* ================= ENGRAVING STYLES ================= */
  engravingContainer: {
    paddingHorizontal: 16,
  },
  engravingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  engravingThumb: {
    width: 72,
    height: 72,
    borderRadius: 12,
    overflow: "hidden",
  },
  engravingMeta: {
    flex: 1,
  },
  engravingTitle: {
    fontFamily: "Figtree",
    fontSize: 15.5,
    fontWeight: "600",
    color: "#270F05",
    lineHeight: 20,
  },
  engravingDesc: {
    fontFamily: "Figtree",
    fontWeight: "400",
    fontSize: 12,
    lineHeight: 17.3,
    letterSpacing: 0,
    color: "#000000",
    marginTop: 4,
  },
  engravingInputBtn: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e3e3e3",
    borderRadius: 8,
    height: 44,
    paddingHorizontal: 14,
    backgroundColor: "#FFFFFF",
    marginTop: 12,
  },
  engravingPlaceholder: {
    flex: 1,
    fontFamily: "Figtree",
    fontSize: 13.5,
    color: "#9E938D",
  },
  engravingActiveText: {
    flex: 1,
    fontFamily: "Figtree",
    fontSize: 14,
    color: "#270F05",
    fontWeight: "600",
  },
  engraveBtnText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "600",
    color: "#7A6E68",
    letterSpacing: 0.5,
  },
  engravingSavedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F7FAF8",
    borderWidth: 1,
    borderColor: "#D1E5D8",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 10,
    alignSelf: "flex-start",
  },
  engravingSavedText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    color: "#1F2937",
    marginLeft: 6,
  },
  engravingHeader: {
    backgroundColor: "#FFFFFF",
    marginBottom: 0,
  },
  pdpBackToTopWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 100,
  },
  pdpBackToTopPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    ...Platform.select({
      ios: {
        shadowColor: "#270F05",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
        shadowColor: "rgba(39, 15, 5, 0.22)",
      },
      web: {
        boxShadow: "0 2px 10px rgba(39, 15, 5, 0.08)",
      },
    }),
  },
  pdpBackToTopPillPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
  pdpBackToTopText: {
    fontFamily: "Figtree",
    color: "#270F05",
    fontSize: 12,
    fontWeight: "500",
    letterSpacing: 0.3,
  },
  engravingScrollContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 12,
  },
  engravingCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
    gap: 12,
  },
  engravingPreviewBox: {
    height: 136,
    width: "100%",
    backgroundColor: "#FAF7F5",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#EAE2DC",
    overflow: "hidden",
    position: "relative",
  },
  engravingLiveBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderWidth: 1,
    borderColor: "#EAE2DC",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
  },
  engravingLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#16A34A",
  },
  engravingLiveBadgeText: {
    fontFamily: "Figtree",
    fontSize: 9.5,
    fontWeight: "600",
    color: "#5A413F",
    letterSpacing: 0.4,
  },
  engravingPreviewText: {
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: 3,
    color: "#3A312F",
    fontStyle: "italic",
    opacity: 0.85,
    textShadow: '1px 1px 1.5px rgba(255,255,255,0.8)',
  },
  engravingPreviewPlaceholder: {
    opacity: 0.35,
  },
  engravingNoteCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#F8F8F8",
    borderWidth: 1,
    borderColor: "#EFE8E4",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  engravingNote: {
    flex: 1,
    fontFamily: "Figtree",
    fontSize: 12,
    lineHeight: 17,
    color: "#5C4B47",
    fontWeight: "400",
    includeFontPadding: false,
  },
  engravingLabelRow: {
    marginBottom: 0,
  },
  fontSectionTitle: {
    fontFamily: "Figtree",
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "600",
    color: "#270F05",
    includeFontPadding: false,
  },
  fontGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
  },
  fontCard: {
    width: "48.3%",
    minHeight: 48,
    flexDirection: "row",
    borderWidth: 1,
    borderColor: "#EAE2DC",
    borderRadius: 12,
    paddingVertical: pdpIosValue(11),
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#F8F8F8",
  },
  activeFontCard: {
    borderColor: "#594340",
    backgroundColor: "#594340",
  },
  fontCardSample: {
    fontSize: 17,
    lineHeight: 22,
    color: "#270F05",
    includeFontPadding: false,
  },
  fontCardName: {
    fontFamily: "Figtree",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    color: "#3A312F",
    includeFontPadding: false,
    flexShrink: 1,
  },
  activeFontCardText: {
    color: "#FFFFFF",
  },
  engravingInputRowHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  charCountPill: {
    backgroundColor: "#F8F8F8",
    borderWidth: 1,
    borderColor: "#EAE2DC",
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  charCount: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
    color: "#6E5E59",
  },
  engravingInputRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  engravingInputWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    height: pdpIosValue(48, 4),
    borderWidth: 1,
    borderColor: "#EAE2DC",
    borderRadius: 12,
    paddingLeft: 14,
    paddingRight: 10,
    backgroundColor: "#F8F8F8",
  },
  engravingTextInput: {
    flex: 1,
    height: "100%",
    fontFamily: "Figtree",
    fontSize: 14.5,
    fontWeight: "500",
    color: "#270F05",
  },
  engravingClearIcon: {
    marginLeft: 6,
  },
  symbolRow: {
    flexDirection: "row",
    gap: 8,
  },
  symbolBtn: {
    width: pdpIosValue(48, 4),
    height: pdpIosValue(48, 4),
    borderWidth: 1,
    borderColor: "#EAE2DC",
    backgroundColor: "#F8F8F8",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  symbolText: {
    fontSize: 20,
    lineHeight: 24,
    color: "#594340",
  },
  engravingFooterBar: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 26 : 16,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#EAE2DC",
  },
  saveBtn: {
    backgroundColor: "#594340",
    height: pdpIosValue(48, 4),
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 14,
  },
  saveBtnDisabled: {
    opacity: 0.45,
  },
  saveBtnText: {
    color: "#FFFFFF",
    fontFamily: "Figtree",
    fontSize: 15,
    fontWeight: "600",
    letterSpacing: 0.2,
  },

  /* ================= PINCODE & STORE STYLES ================= */
  pincodeInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.gray200,
    backgroundColor: COLORS.white,
    borderRadius: 8,
    paddingLeft: 12,
    paddingVertical: 4,
    paddingRight: 4,
    height: Platform.OS === 'ios' ? 56 : 48,
  },
  pincodeInput: {
    flex: 1,
    height: '100%',
    fontFamily: "Figtree",
    fontSize: Platform.OS === 'ios' ? 15 : 14,
    color: "#3A312F",
  },
  checkBtn: {
    backgroundColor: COLORS.primaryHighlight,
    paddingHorizontal: 20,
    height: '100%',
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkBtnText: {
    color: COLORS.white,
    fontFamily: "Figtree",
    fontSize: Platform.OS === 'ios' ? 13 : 12,
    fontWeight: "700",
  },
  deliveryStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
  },
  deliveryStatusText: {
    ...TYPOGRAPHY.body,
    color: "#3A312F",
  },
  nearestStoreCard: {
    borderWidth: 1,
    borderColor: COLORS.gray200,
    backgroundColor: COLORS.bgGray,
    borderRadius: 8,
    padding: 16,
    marginTop: 20,
  },
  storeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  storeTitle: {
    ...TYPOGRAPHY.bodyLarge,
    color: "#270F05",
    fontWeight: '600',
  },
  designAvailableBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.warningLight,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
    gap: 8,
    marginBottom: 16,
  },
  checkCircle: {
    backgroundColor: COLORS.warningYellow,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  designAvailableText: {
    color: COLORS.warningOrange,
    ...TYPOGRAPHY.caption,
    fontWeight: "700",
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  findStoreBtnBlock: {
    backgroundColor: COLORS.primaryHighlight,
    width: '100%',
    height: 52,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  findStoreBtnText: {
    color: COLORS.white,
    ...TYPOGRAPHY.body,
    fontWeight: "700",
    letterSpacing: 1,
  },

  /* ================= STORE LIST BOTTOM SHEET STYLES ================= */
  storeListItem: {
    borderBottomWidth: 1,
    borderColor: COLORS.gray200,
    paddingVertical: Platform.OS === 'ios' ? 24 : 20,
  },
  storeListHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  storeListName: {
    ...TYPOGRAPHY.h5,
    fontWeight: "700",
    color: "#270F05",
  },
  storeListDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  storeListDetailText: {
    ...TYPOGRAPHY.body,
    color: COLORS.gray700,
    flex: 1,
  },
  storeListAddressText: {
    ...TYPOGRAPHY.body,
    color: COLORS.textMuted,
    flex: 1,
  },
  storeListActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
  },
  whatsappBtn: {
    backgroundColor: COLORS.whatsapp,
    width: 48,
    height: 48,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  callStoreBtn: {
    flex: 1,
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.gray200,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.white,
  },
  callStoreBtnText: {
    color: "#270F05",
    ...TYPOGRAPHY.label,
    fontWeight: "700",
  },
  directionsBtn: {
    flex: 1,
    height: 48,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.primaryHighlight,
  },
  directionsBtnText: {
    color: COLORS.white,
    ...TYPOGRAPHY.label,
    fontWeight: "700",
  },
}, { skipFontKeys: ["pincodeInput", "checkBtnText"] });
