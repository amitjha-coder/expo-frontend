import { Platform } from "react-native";
import { webengageLogin, webengageLogout, trackWebEngage, normalizeUserPayload, toE164 } from "@/lib/webengage";

/*
 * App analytics, aligned with the website (lucira-website/lucira-frontend/src/lib/gtm.js).
 *
 * The website pushes dataLayer events and GTM (GTM-MKZBJB8M) turns them into GA4
 * events. The app has no GTM, so this file does both halves itself: it keeps the
 * same dataLayer push (for debugging) and sends the GA4 event GTM would have sent,
 * via Firebase Analytics, into the same GA4 property.
 *
 * GTM mapping (verified 2026-11-20 against the live container: tag #24 renames the
 * browse events and builds their `ecommerce`, tag #1 sends every name below to GA4):
 *   dataLayer event   -> GA4 event          item_id
 *   pageView          -> page_view
 *   promoClick        -> select_promotion
 *   productImpression -> productImpression + view_item_list ("Product Impressions")   SKU
 *   productClick      -> select_item ("Recommended Products")                         SKU
 *   productView       -> view_item (item_variant = product type)                      SKU
 *   addToCart         -> add_to_cart (item_category = product type)                   SKU
 *   addToWishlist     -> add_to_wishlist                                              SKU
 *   viewCart          -> view_cart                                                    SKU
 *   removeFromCart    -> remove_from_cart                                             SKU
 *   begin_checkout / add_shipping_info / add_payment_info / purchase
 *                     -> same names, website item shape                    numeric Shopify product ID
 *   login             -> login,  signup -> signup
 *   (search results)  -> view_search_results
 *   promoView, logout, Payment failure: not forwarded to GA4 by GTM, so dataLayer only.
 *
 * All Firebase events go through logEvent() so extra website item params
 * (e.g. `category`) are passed through instead of being dropped by typed helpers.
 *
 * WebEngage (verified 2026-11-25 against the live container, tag #318): GTM calls
 * webengage.track(<dataLayer event name>, <one dataLayer key>), so the WebEngage
 * event name is the dataLayer name and its attributes are that key's object:
 *   (pageView is NOT sent in the app: WebEngage tracks app screens via webengage.screen())
 *   promoClick, priceBreakup -> promoClick
 *   productView, addToCart, addToWishlist, productImpression -> products
 *   viewCart, removeFromCart -> cart (removeFromCart re-sends the last viewCart cart)
 *   begin_checkout, add_shipping_info, add_payment_info -> eventModel
 *   login, signup, logout -> user (+ webengage.user.login(mobile))
 * The we* builders below reproduce the website's objects key for key.
 * Also sent because they are in the WebEngage event sheet with these keys:
 * purchase (eventModel; in the GTM trigger but missing from tag #318's map),
 * the Shopify-storefront events (Cart Updated, Category Viewed, Searched Product) and
 * Scheme Enrolled, scheme_success, scheme_failed, Profile Updated.
 * Not sent (duplicates, removed at WebEngage's request): "Product Viewed" (= productView),
 * "Added To Cart" (= addToCart), "Removed From Cart" (= removeFromCart),
 * "Cart Viewed" (= viewCart).
 */

/** Website origin used for product / page URLs sent to WebEngage. */
const WEBSITE_ORIGIN = "https://lucirajewelry.com";

let currentRoute = "";
/** Set from app/_layout.jsx on every route change. */
export const setCurrentRoute = (pathname) => {
  currentRoute = String(pathname || "");
};

/**
 * Human-readable screen name for webengage.screen(name, data) and GA4 screen_view.
 * Never passes raw "/" or route paths as screen names.
 */
export const webEngageScreenName = (pathname = "") => {
  const raw = String(pathname || "").replace(/^\/\(tabs\)/, "").replace(/^\/\(auth\)/, "").replace(/\/+$/, "");
  if (raw === "" || raw === "/") return "Home";
  if (raw === "/category") return "Categories";
  if (raw.startsWith("/category/") || raw.startsWith("/collections/")) return "Category";
  if (raw.startsWith("/products/")) return "Product Details";
  if (raw === "/search" || raw.startsWith("/search/")) return "Search";
  if (raw === "/checkout/cart") return "Cart";
  if (raw === "/checkout/shipping") return "Shipping";
  if (raw === "/checkout/payment") return "Payment";
  if (raw.startsWith("/checkout/success") || raw.startsWith("/order-success")) return "Order Success";
  if (raw === "/orders") return "Orders";
  if (raw.startsWith("/orders/")) return "Order Details";
  if (raw === "/profile") return "Profile";
  if (raw === "/account" || raw.startsWith("/account/")) return "Account";
  if (raw === "/addresses" || raw.startsWith("/addresses/")) return "Addresses";
  if (raw === "/wishlist") return "Wishlist";
  if (raw === "/rewards" || raw.startsWith("/rewards/")) return "Rewards";
  if (raw === "/store" || raw.startsWith("/store/")) return "Store Locator";
  if (raw === "/dgrp" || raw.startsWith("/dgrp/")) return "DGRP";
  if (raw === "/my-dgrp" || raw.startsWith("/my-dgrp/")) return "My DGRP";
  if (raw === "/plan" || raw === "/schemes" || raw.startsWith("/schemes/")) return "Schemes";
  if (raw.startsWith("/my-scheme")) return "My Schemes";
  if (raw === "/login") return "Login";
  if (raw === "/otp") return "OTP Verification";
  if (raw === "/register") return "Register";
  const firstSeg = raw.replace(/^\/+/, "").split("/")[0] || "Screen";
  return firstSeg
    .split(/[-_]/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
};

/**
 * Screen data for webengage.screen(name, data) (WebEngage RN docs: in-app and in-line
 * content target screens by name / data). Replaces the website-style pageView event.
 */
export const webEngageScreenData = (pathname = "") => ({
  pageType: pageTypeFor(pathname),
  pageUrl: `${WEBSITE_ORIGIN}${pathname || "/"}`,
});

/** Website GtmPageView getPageType(), mapped onto app routes. */
const pageTypeFor = (pathname = "") => {
  const p = String(pathname || "").replace(/^\/\(tabs\)/, "").replace(/^\/\(auth\)/, "");
  if (p === "/" || p === "") return "index";
  if (p.startsWith("/category") || p.startsWith("/collections")) return "collection";
  if (p.startsWith("/products")) return "product";
  if (p === "/checkout/cart") return "cart";
  if (p.startsWith("/checkout/shipping") || p.startsWith("/checkout/payment") || p.startsWith("/dgrp")) return "checkout";
  if (p.startsWith("/search")) return "search";
  if (p.startsWith("/store")) return "store";
  if (p.startsWith("/plan") || p.startsWith("/scheme")) return "scheme";
  if (/^\/(account|profile|orders|addresses|overview|rewards|wishlist|my-scheme|my-dgrp)/.test(p)) return "account";
  if (p === "/login" || p === "/otp" || p === "/register") return "login";
  return "other";
};

const stripLineSuffix = (gid) => String(gid ?? "").replace(/_(instock|mto)$/i, "").trim();

const productUrlFor = (handle, variantId) => {
  if (!handle) return "";
  const vid = getNumericIdSafe(variantId);
  return `${WEBSITE_ORIGIN}/products/${handle}${vid ? `?variant=${vid}` : ""}`;
};

const getNumericIdSafe = (gid) => {
  if (gid === undefined || gid === null || gid === "") return "";
  const cleaned = stripLineSuffix(gid);
  // Only accept pure numeric IDs or Shopify GIDs ending in digits (reject UUIDs like 7adbdb95-...-0cc3f8211aeb)
  if (/^\d+$/.test(cleaned)) return cleaned;
  const gidMatch = cleaned.match(/gid:\/\/shopify\/[^/]+\/(\d+)$/i);
  if (gidMatch) return gidMatch[1];
  const slashMatch = cleaned.match(/\/(\d+)$/);
  return slashMatch ? slashMatch[1] : "";
};

const imageOf = (p = {}) => {
  const img = p.image ?? p.thumbnailImage ?? p.featuredImage ?? p.thumbnail_image;
  if (!img) return "";
  if (typeof img === "string") return img;
  return String(img.url || img.uri || img.src || "");
};

const BRAND = "Lucira Jewelry";
const CURRENCY = "INR";

export const getAppSource = () => {
  if (Platform.OS === "ios") return "iOS";
  if (Platform.OS === "android") return "Android";
  if (typeof navigator !== "undefined" && navigator.userAgent) {
    const ua = navigator.userAgent;
    if (/iPad|iPhone|iPod/i.test(ua)) return "iOS";
    if (/Android/i.test(ua)) return "Android";
  }
  return "Web";
};

export const APP_SOURCE = getAppSource();

export const resolveSource = (rawSource) => {
  const currentSource = getAppSource();
  return Platform.OS === "web" && (rawSource === "Android" || rawSource === "iOS" || !rawSource)
    ? currentSource
    : (rawSource || currentSource);
};

// Maintain global dataLayer array for React Native runtime and Debuggers
if (typeof global !== "undefined") {
  global.dataLayer = global.dataLayer || [];
}
if (typeof window !== "undefined") {
  window.dataLayer = window.dataLayer || [];
}

let firebaseAnalytics = null;

try {
  // Only attempt native Firebase on Android / iOS native runtimes
  if (Platform.OS === "android" || Platform.OS === "ios") {
    const analyticsModule = require("@react-native-firebase/analytics");
    firebaseAnalytics = analyticsModule.default || analyticsModule;
    if (firebaseAnalytics) {
      try {
        firebaseAnalytics().setAnalyticsCollectionEnabled(true);
        firebaseAnalytics().setDefaultEventParameters({ source: APP_SOURCE });
        firebaseAnalytics().setUserProperty("source", APP_SOURCE);
      } catch (paramErr) {
        // Safe fallback if native SDK method is pending initialization
      }
    }
  }
} catch (e) {
  if (__DEV__) {
    console.log("[Analytics] Native Firebase analytics not loaded yet:", e.message);
  }
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const toNumber = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const round2 = (v) => Math.round(toNumber(v) * 100) / 100;

/** "gid://shopify/Product/123" -> "123"; strips _instock/_mto suffixes; plain ids pass through. */
export const getNumericId = (gid) => {
  if (gid === undefined || gid === null || gid === "") return "";
  const cleaned = stripLineSuffix(gid);
  const numeric = getNumericIdSafe(cleaned);
  return numeric || cleaned;
};

/** Same SKU resolution order as the website's gtm.js helpers. */
export const getProductSku = (p = {}) =>
  String(
    p?.sku ||
    p?.item_sku ||
    p?.variantSku ||
    p?.merchandise?.sku ||
    p?.activeVariant?.sku ||
    p?.defaultVariant?.sku ||
    (Array.isArray(p?.variants) && p.variants[0]?.sku) ||
    (Array.isArray(p?.variantOptions) && p.variantOptions[0]?.sku) ||
    ""
  );

/** Fallback category inference when a product or cart item has no productType. */
export const inferCategory = (title = "", type = "") => {
  if (type && String(type).trim() && String(type).trim().toLowerCase() !== "jewelry") {
    return String(type).trim();
  }
  const t = String(title).toLowerCase();
  if (t.includes("mangalsutra")) return "Mangalsutra";
  if (t.includes("necklace")) return "Necklaces";
  if (t.includes("earring") || t.includes("bali") || t.includes("stud") || t.includes("hoop") || t.includes("jhumka") || t.includes("sui dhaga")) return "Earrings";
  if (t.includes("ring") || t.includes("band")) return "Rings";
  if (t.includes("pendant")) return "Pendants";
  if (t.includes("bracelet") || t.includes("bangle")) return "Bracelets";
  if (t.includes("nosepin") || t.includes("nose pin")) return "Nosepins";
  if (t.includes("chain")) return "Chains";
  if (t.includes("gold coin") || t.includes("coin")) return "Gold Coins";
  return type ? String(type).trim() : "";
};

const productIdOf = (p = {}) => {
  const candidates = [p.shopifyId, p.productId, p.product_id, p.item_id, p.id];
  for (const c of candidates) {
    const num = getNumericIdSafe(c);
    if (num) return num;
  }
  for (const c of candidates) {
    if (c !== undefined && c !== null && String(c).trim() !== "") return getNumericId(c);
  }
  return "";
};

const nameOf = (p = {}) =>
  String(p.title || p.item_name || p.product_name || p.productName || p.name || "");

/**
 * Canonical price resolver for WebEngage & analytics events:
 * - `price` = MRP / compare-at (original, higher or equal) as a number
 * - `offerPrice` = discounted selling price (lower or equal, ALWAYS offerPrice <= price) as a number
 */
export const resolvePrices = (p = {}) => {
  const rawPrice = toNumber(p.price);
  const rawCompare = toNumber(
    p.comparePrice ?? p.compare_price ?? p.compareAtPrice ?? p.originalPrice ?? p.mrp
  );
  const rawOffer = toNumber(p.offer_price ?? p.offerPrice);

  let selling = rawPrice;
  let mrp = rawCompare;

  if (mrp > 0) {
    if (selling <= 0) selling = rawOffer > 0 ? rawOffer : mrp;
  } else if (rawOffer > 0 && rawPrice > 0) {
    mrp = Math.max(rawPrice, rawOffer);
    selling = Math.min(rawPrice, rawOffer);
  } else {
    const single = rawPrice || rawOffer || 0;
    mrp = single;
    selling = single;
  }

  if (mrp < selling) mrp = selling;
  return {
    price: mrp,
    offerPrice: selling,
  };
};

/**
 * GTM tag #24 reads the website's `offerPrice` / `offer_price`.
 * For GA4 browse events, keep selling price / MRP fallback cleanly.
 */
const offerOf = (p = {}) => resolvePrices(p).offerPrice;

/**
 * Website-style item for browse events (GTM tag #24 shape): item_id is the SKU
 * (product id if no SKU) and shopify_product_id is the numeric product id.
 */
const skuItem = (p = {}, extra = {}) => ({
  item_id: getProductSku(p) || productIdOf(p),
  shopify_product_id: productIdOf(p),
  item_name: nameOf(p),
  price: toNumber(p.price),
  ...extra,
});

/** Shopify variant id of the "Lucira insurance" line the website special-cases. */
const INSURANCE_VARIANT_ID = "47709366026458";

/**
 * Normalise a cart line (store/slices/cartSlice shape) into the fields the
 * checkout events need. Use this in cart, shipping and payment screens.
 */
export const mapCartLine = (line = {}) => {
  const m = line?.merchandise || {};
  const title = m?.product?.title || line?.title || "";
  return {
    id: m?.product?.id || line?.productId || line?.id,
    productId: m?.product?.id || line?.productId,
    variantId: m?.id || line?.variantId,
    sku: m?.sku || line?.sku || "",
    title,
    variantTitle: m?.title || line?.variantTitle || "",
    price: toNumber(m?.price?.amount ?? line?.price),
    comparePrice: toNumber(m?.compareAtPrice?.amount ?? line?.compareAtPrice ?? line?.comparePrice),
    quantity: toNumber(line?.quantity || 1) || 1,
    category: inferCategory(title, m?.product?.productType || line?.productType || ""),
    image: String(m?.image?.url || m?.product?.featuredImage?.url || line?.image || ""),
    handle: String(m?.product?.handle || line?.handle || ""),
    isFreeGift: Boolean(line?.isFreeGift),
  };
};

/** Website getStandardCartItem() (viewCart / Cart Updated items). */
const weCartItem = (it = {}, idx = 0) => {
  const category = inferCategory(nameOf(it), it.category || it.productType || "");
  const { price, offerPrice } = resolvePrices(it);
  return {
    id: productIdOf(it),
    sku: getProductSku(it),
    variant_id: getNumericId(it.variantId),
    product_name: nameOf(it),
    product_type: category,
    category: category || "Lucira Jewelry",
    sub_category: String(it.variantTitle || category || ""),
    price,
    offer_price: offerPrice,
    quantity: toNumber(it.quantity || 1) || 1,
    thumbnail_image: imageOf(it),
    index_position: idx + 1,
  };
};

/** Website viewCart `cart` object (MainHeader / MobileHeader). */
const weCart = (items = [], total = 0) => ({
  currency: CURRENCY,
  cart_total: toNumber(total),
  grand_total: toNumber(total),
  discount_amount: 0,
  total_quantity: items.reduce((s, it) => s + (toNumber(it.quantity) || 1), 0),
  total_product: items.length,
  coupon_code: "",
  items: items.map((it, idx) => weCartItem(it, idx)),
});

/** Last viewCart `cart`: the website's removeFromCart WebEngage event carries it. */
let lastWeCart = null;

/** Website checkout category: product type, title keywords, then Free Gift / Insurance. */
const checkoutCategory = (it = {}) => {
  const c = inferCategory(nameOf(it), it.category || it.productType || "");
  if (c) return c;
  if (it.isFreeGift) return "Free Gift";
  if (getNumericId(it.variantId) === INSURANCE_VARIANT_ID) return "Insurance";
  return "";
};

/**
 * Website checkout item shape (begin_checkout … purchase): item_id = numeric product id,
 * variant_id = numeric variant id. `purchase` (Razorpay handler) sets item_category to
 * the category; the other checkout events leave it empty.
 */
const checkoutItem = (it = {}, idx = 0, { categoryInItemCategory = false } = {}) => {
  const category = checkoutCategory(it);
  return {
    item_id: productIdOf(it),
    variant_id: getNumericId(it.variantId),
    item_name: nameOf(it),
    item_variant: String(it.variantTitle || it.item_variant || ""),
    item_brand: BRAND,
    item_category: categoryInItemCategory ? category : "",
    price: toNumber(it.price),
    quantity: toNumber(it.quantity || 1) || 1,
    category,
    index: idx,
  };
};

/** Website drops free gifts from begin_checkout / shipping / payment items (not from purchase). */
const withoutFreeGifts = (items = []) => items.filter((it) => !it?.isFreeGift);

const paymentTypeName = (method) => {
  const m = String(method || "").toLowerCase().trim();
  if (m === "dgrp") return "DGRP";
  if (m === "partial_cod" || m === "partial cod") return "Partial COD";
  if (m.includes("phonepe")) return "PhonePe UPI";
  return "Razorpay";
};

async function fb(name, params = {}) {
  if (!firebaseAnalytics) return;
  await firebaseAnalytics().logEvent(name, { source: APP_SOURCE, ...params });
}

/* ------------------------------------------------------------------ */
/* dataLayer                                                           */
/* ------------------------------------------------------------------ */

/**
 * Universal Data Layer Push
 * Appends event to global.dataLayer and window.dataLayer, logs to console, and sets source.
 * @param {object} data - DataLayer payload
 */
export function pushToDataLayer(data = {}) {
  const payload = {
    ...data,
    source: resolveSource(data.source),
  };

  if (typeof global !== "undefined") {
    global.dataLayer = global.dataLayer || [];
    global.dataLayer.push(payload);
  }
  if (typeof window !== "undefined") {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(payload);
  }

  if (__DEV__) console.log(`[DataLayer ${payload.event || "event"}]:`, payload);
  return payload;
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

/**
 * Log a generic custom event
 * @param {string} name - Event name (e.g. 'search_performed')
 * @param {object} params - Event parameters
 */
export async function logEvent(name, params = {}) {
  try {
    const payload = { source: APP_SOURCE, ...params };
    pushToDataLayer({ event: name, ...payload });
    await fb(name, payload);
  } catch (err) {
    if (__DEV__) console.warn(`[Analytics] Failed to log event ${name}:`, err);
  }
}

/**
 * Website pageView -> GA4 page_view. Call once per screen.
 * @param {object} pageData - { page_name, location_id, ... }
 */
export async function pushPageView(pageData = {}) {
  try {
    const sanitized = { source: APP_SOURCE, ...pageData };
    pushToDataLayer({ event: "pageView", pageData: sanitized });

    // No WebEngage "pageView" in the app: per WebEngage (React Native docs) screens are
    // tracked with webengage.screen() — see webEngageScreenData() / app/_layout.jsx.

    const pageName = sanitized.page_name || sanitized.screen_name || "Screen";
    await fb("page_view", {
      page_title: String(pageName),
      page_name: String(pageName),
      location_id: String(sanitized.location_id || ""),
      source: resolveSource(sanitized.source),
    });
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to push pageView:", err);
  }
}

/**
 * Native screen tracking (GA4 screen_view) for route changes. App-only: the
 * website has no equivalent, and screens send page_view via pushPageView.
 * @param {string} screenName - Screen display name or route path
 * @param {string} screenClass - Component class or route
 */
export async function logScreenView(screenName, screenClass = "") {
  try {
    if (!firebaseAnalytics) return;
    await firebaseAnalytics().logScreenView({
      screen_name: String(screenName || "Screen"),
      screen_class: String(screenClass || screenName || "Screen"),
    });
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to log screen_view:", err);
  }
}

/**
 * Website productView -> GA4 view_item (item_id = SKU, item_variant = product type).
 * @param {object} productData - { product_id, product_name, sku, productType, category, price, offer_price }
 */
export async function pushProductView(productData = {}) {
  try {
    if (!productData) return;
    const source = resolveSource(productData.source);
    const productType = inferCategory(
      nameOf(productData),
      productData.productType || productData.product_type || productData.category || ""
    );
    const { price, offerPrice } = resolvePrices(productData);
    const item = {
      product_id: productIdOf(productData),
      product_name: nameOf(productData),
      sku: getProductSku(productData),
      category: String(productType || productData.category || "Jewelry"),
      price,
      offer_price: offerPrice,
      source,
    };

    pushToDataLayer({ event: "productView", products: item, source });

    await fb("view_item", {
      currency: CURRENCY,
      value: offerPrice,
      items: [skuItem({ ...productData, price: offerPrice }, { item_variant: String(productType), quantity: 1 })],
    });

    // WebEngage productView = website ProductPageClient productViewData.
    const variantId = getNumericId(
      productData.variantId ||
      productData.activeVariant?.id ||
      productData.defaultVariant?.id ||
      (Array.isArray(productData.variants) && productData.variants[0]?.id)
    );
    const image = imageOf(productData);
    trackWebEngage("productView", {
      productId: toNumber(item.product_id),
      sku: item.sku,
      variantId: String(variantId || ""),
      vendorCode: String(productData.vendor || BRAND),
      productName: item.product_name,
      productType: String(productType),
      category: String(productType),
      productUrl: productData.handle ? `${WEBSITE_ORIGIN}/products/${productData.handle}` : "",
      productUrlw: productData.handle ? `/products/${productData.handle}` : "",
      thumbnailImage: image,
      image,
      price,
      offerPrice,
    });
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to push productView:", err);
  }
}

/** Alias kept for older call sites. */
export const logViewItem = (product = {}) => pushProductView(product);

/**
 * Website productImpression -> GA4 productImpression + view_item_list.
 * @param {Array} products - [{ item_id, item_name, sku, category, price }]
 */
export async function pushProductImpression(products = []) {
  try {
    const list = Array.isArray(products) ? products : [products];
    if (list.length === 0) return;
    pushToDataLayer({ event: "productImpression", products: list, source: APP_SOURCE });

    // WebEngage productImpression: numeric prices (price = MRP, offer_price = selling price).
    trackWebEngage("productImpression", {
      products: list.map((p, idx) => {
        const { price, offerPrice } = resolvePrices(p);
        return {
          item_id: productIdOf(p),
          item_name: nameOf(p),
          item_sku: getProductSku(p),
          category: inferCategory(nameOf(p), p.productType || p.type || p.category) || "Jewelry",
          item_url: productUrlFor(p.handle, p.variantId || p?.variants?.[0]?.id),
          price,
          offer_price: offerPrice,
          index: idx + 1,
        };
      }),
    });

    const listName = "Product Impressions";
    await fb("productImpression", { item_list_name: listName });
    await fb("view_item_list", {
      currency: CURRENCY,
      item_list_name: listName,
      items: list.map((p, idx) =>
        skuItem(p, {
          item_brand: "LuciraJewelry",
          item_category: String(p.category || p.productType || ""),
          item_variant: String(p.item_variant || ""),
          price: offerOf(p),
          index: toNumber(p.index_position || p.index) || idx + 1,
        })
      ),
    });
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to push productImpression:", err);
  }
}

/**
 * Website productClick -> GA4 select_item ("Recommended Products", item_id = SKU).
 * @param {object} productData - { item_id, item_name, sku, category, price, index_position }
 */
export async function pushProductClick(productData = {}) {
  try {
    const sanitized = { source: APP_SOURCE, ...productData };
    pushToDataLayer({ event: "productClick", products: sanitized, source: APP_SOURCE });

    const listName = "Recommended Products";
    await fb("select_item", {
      currency: CURRENCY,
      value: offerOf(sanitized),
      item_list_name: listName,
      items: [
        skuItem(sanitized, {
          item_brand: "LuciraJewelry",
          item_category: String(sanitized.category || sanitized.productType || ""),
          item_variant: String(sanitized.productType || ""),
          quantity: 1,
          index: toNumber(sanitized.index_position || sanitized.index) || 1,
          item_list_id: "",
        }),
      ],
    });
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to push productClick:", err);
  }
}

/**
 * Website addToCart -> GA4 add_to_cart (item_id = SKU, item_category = product type).
 * @param {object} item - { id, sku, title, price, quantity, category }
 */
export async function logAddToCart(item = {}) {
  try {
    if (!item) return;
    const source = item.source || APP_SOURCE;
    const quantity = toNumber(item.quantity || 1) || 1;
    const { price, offerPrice } = resolvePrices(item);
    const productType = inferCategory(nameOf(item), item.productType || item.category || "");

    pushToDataLayer({
      event: "addToCart",
      products: {
        productId: productIdOf(item),
        variantId: getNumericId(item.variantId),
        sku: getProductSku(item),
        productName: nameOf(item),
        productType,
        price,
        offerPrice,
        quantity,
      },
      source,
    });

    await fb("add_to_cart", {
      currency: CURRENCY,
      value: offerPrice * quantity,
      items: [skuItem({ ...item, price: offerPrice }, { item_category: productType, quantity })],
    });

    // WebEngage addToCart: numeric price (MRP) and offerPrice (selling price <= price).
    trackWebEngage("addToCart", {
      productId: productIdOf(item),
      variantId: getNumericId(item.variantId),
      sku: getProductSku(item),
      productName: nameOf(item),
      productType,
      vendor: String(item.vendor || BRAND),
      price,
      offerPrice,
      productUrl: item.handle ? `${WEBSITE_ORIGIN}/products/${item.handle}` : "",
      image: imageOf(item),
      category: productType,
      quantity,
    });
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to log add_to_cart:", err);
  }
}

export const pushAddToCart = logAddToCart;

/**
 * Website addToWishlist -> GA4 add_to_wishlist.
 * @param {object} item - { id | item_id, sku, title | item_name, price, category }
 */
export async function pushAddToWishlist(item = {}) {
  try {
    if (!item) return;
    const source = item.source || APP_SOURCE;
    const { price, offerPrice } = resolvePrices(item);
    const productType = inferCategory(nameOf(item), item.productType || item.type || item.category || "");

    pushToDataLayer({
      event: "addToWishlist",
      products: {
        sku: getProductSku(item),
        productId: productIdOf(item),
        productName: nameOf(item),
        price,
        offerPrice,
        currency: CURRENCY,
      },
      source,
    });

    await fb("add_to_wishlist", {
      currency: CURRENCY,
      value: offerPrice,
      items: [
        skuItem({ ...item, price: offerPrice }, {
          item_brand: "LuciraJewelry",
          item_category: productType,
          item_variant: productType,
          price: offerPrice,
          quantity: 1,
        }),
      ],
    });

    // WebEngage addToWishlist: numeric price (MRP) and offerPrice (selling price).
    const variantId = getNumericId(
      item.variantId ||
      item.activeVariant?.id ||
      item.defaultVariant?.id ||
      (Array.isArray(item.variants) && item.variants[0]?.id)
    );
    const image = imageOf(item);
    trackWebEngage("addToWishlist", {
      sku: getProductSku(item),
      productId: productIdOf(item),
      variantId,
      productName: nameOf(item),
      brand: "LuciraJewelry",
      productCategory: productType,
      productType,
      price,
      offerPrice,
      quantity: 1,
      productUrl: productUrlFor(item.handle, variantId),
      image: image ? [image] : [],
      thumbnailImage: image,
      currency: CURRENCY,
    });
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to push addToWishlist:", err);
  }
}

/**
 * Website removeFromCart -> GA4 remove_from_cart (item_id = SKU).
 * WebEngage removeFromCart carries product-level attributes per staging audit.
 * @param {object} item - mapCartLine() output or { id, sku, title, price, quantity }
 */
export async function logRemoveFromCart(item = {}) {
  try {
    if (!item) return;
    const source = item.source || APP_SOURCE;
    const quantity = toNumber(item.quantity || 1) || 1;
    const { price, offerPrice } = resolvePrices(item);
    const categoryName = inferCategory(nameOf(item), item.category || item.productType || "");
    const variantId = getNumericId(item.variantId);
    const variantName = String(item.variantTitle || item.variant_name || "");

    pushToDataLayer({
      event: "removeFromCart",
      ecommerce: {
        product: {
          productId: productIdOf(item),
          sku: getProductSku(item),
          variantId,
          productName: nameOf(item),
          category: categoryName,
          price,
          offerPrice,
          quantity,
        },
      },
      source,
    });

    await fb("remove_from_cart", {
      currency: CURRENCY,
      value: offerPrice * quantity,
      items: [skuItem({ ...item, price: offerPrice }, { item_category: categoryName, quantity })],
    });

    // WebEngage removeFromCart: product-level attributes (numeric prices).
    trackWebEngage("removeFromCart", {
      product_name: nameOf(item),
      product_id: productIdOf(item),
      sku: getProductSku(item),
      category_name: categoryName,
      category_id: String(getNumericIdSafe(item.categoryId || item.collectionId) || categoryName),
      sub_category_name: String(item.subCategoryName || item.sub_category_name || variantName || ""),
      sub_category_id: String(getNumericIdSafe(item.subCategoryId || item.sub_category_id) || ""),
      price,
      offer_price: offerPrice,
      variant_id: variantId,
      variant_name: variantName,
      quantity,
      currency: CURRENCY,
    });
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to log remove_from_cart:", err);
  }
}

export const pushRemoveFromCart = logRemoveFromCart;

/**
 * Website viewCart -> GA4 view_cart (item_id = SKU).
 * @param {object} cartData - { totalAmount, items: mapCartLine()[] }
 */
export async function pushViewCart(cartData = {}) {
  try {
    const source = resolveSource(cartData.source);
    const items = withoutFreeGifts(cartData.items || []);
    const totalValue = toNumber(cartData.totalAmount || cartData.totalPrice);

    pushToDataLayer({
      event: "viewCart",
      cart: {
        currency: CURRENCY,
        cart_total: totalValue,
        grand_total: totalValue,
        total_quantity: items.reduce((s, it) => s + (toNumber(it.quantity) || 1), 0),
        total_product: items.length,
        items,
      },
      source,
    });

    await fb("view_cart", {
      currency: CURRENCY,
      value: totalValue,
      items: items.map((it, idx) =>
        skuItem(it, {
          item_brand: "LuciraJewelry",
          item_category: String(it.category || ""),
          quantity: toNumber(it.quantity || 1) || 1,
          index: idx + 1,
        })
      ),
    });

    // WebEngage viewCart = website `cart` object.
    lastWeCart = weCart(items, totalValue);
    trackWebEngage("viewCart", lastWeCart);
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to push viewCart:", err);
  }
}

/**
 * Website begin_checkout (website fires it when the shipping step loads).
 * @param {object} checkoutData - { totalAmount, items: mapCartLine()[], coupon }
 */
export async function logBeginCheckout(checkoutData = {}) {
  try {
    if (!checkoutData) return;
    const source = resolveSource(checkoutData.source);
    const paymentType = checkoutData.payment_type || checkoutData.paymentType || "Pay Via UPI / COD";
    const paymentMode = checkoutData.payment_mode || checkoutData.paymentMode || paymentType;
    const params = {
      payment_type: paymentType,
      payment_mode: paymentMode,
      value: toNumber(checkoutData.totalAmount || checkoutData.totalPrice),
      currency: checkoutData.currency || CURRENCY,
      coupon: checkoutData.coupon || "NA",
      // Website begin_checkout items also carry shopify_product_id (set to the SKU there).
      items: withoutFreeGifts(checkoutData.items || []).map((it, idx) => ({
        ...checkoutItem(it, idx),
        shopify_product_id: getProductSku(it),
      })),
    };

    pushToDataLayer({ event: "begin_checkout", eventModel: params, source });
    await fb("begin_checkout", params);

    // Website fires a companion promoClick with every begin_checkout.
    await pushPromoClick({ creative_name: "Begin checkout cta", source });

    // WebEngage begin_checkout = website eventModel (with explicit Source).
    trackWebEngage("begin_checkout", { ...params, Source: source });
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to log begin_checkout:", err);
  }
}

export const pushBeginCheckout = logBeginCheckout;

/**
 * Website add_shipping_info.
 * @param {object} shippingData - { totalAmount, items: mapCartLine()[], coupon }
 */
export async function logAddShippingInfo(shippingData = {}) {
  try {
    if (!shippingData) return;
    const source = resolveSource(shippingData.source);
    const params = {
      value: toNumber(shippingData.totalAmount || shippingData.totalPrice),
      currency: shippingData.currency || CURRENCY,
      coupon: shippingData.coupon || "NA",
      items: withoutFreeGifts(shippingData.items || []).map((it, idx) => checkoutItem(it, idx)),
    };

    pushToDataLayer({ event: "add_shipping_info", eventModel: params, source });
    await fb("add_shipping_info", params);

    // WebEngage add_shipping_info = website eventModel.
    trackWebEngage("add_shipping_info", params);
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to log add_shipping_info:", err);
  }
}

export const pushAddShippingInfo = logAddShippingInfo;

/**
 * Website add_payment_info. value is the full order total, not the amount charged now.
 * Items are every cart line (insurance and free gifts included), like the website.
 * @param {object} paymentData - { paymentMethod, totalAmount, items: mapCartLine()[], coupon, loyaltyPoints }
 */
export async function logAddPaymentInfo(paymentData = {}) {
  try {
    if (!paymentData) return;
    const source = resolveSource(paymentData.source);
    const resolvedPaymentType = paymentTypeName(paymentData.paymentMethod || paymentData.payment_type);
    const params = {
      payment_type: resolvedPaymentType,
      payment_mode: paymentData.payment_mode || paymentData.paymentMode || resolvedPaymentType,
      value: toNumber(paymentData.totalAmount || paymentData.totalPrice),
      currency: paymentData.currency || CURRENCY,
      coupon: paymentData.coupon || "NA",
      items: (paymentData.items || []).map((it, idx) => checkoutItem(it, idx)),
    };
    if (paymentData.loyaltyPoints !== undefined) params.loyalty_points = toNumber(paymentData.loyaltyPoints);

    pushToDataLayer({ event: "add_payment_info", eventModel: params, source });
    await fb("add_payment_info", params);

    // WebEngage add_payment_info = website eventModel (with explicit Source).
    trackWebEngage("add_payment_info", { ...params, Source: source });
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to log add_payment_info:", err);
  }
}

export const pushAddPaymentInfo = logAddPaymentInfo;

/*
 * Purchase de-duplication. The success screen can mount more than once for one
 * order (remount, back navigation, app restored onto the route), so the ids of
 * purchases already sent are kept in memory and in AsyncStorage.
 */
const PURCHASE_SENT_KEY = "ga4_purchase_sent_ids";
const PURCHASE_SENT_MAX = 50;
const purchasesSentThisRun = new Set();

let AsyncStorage = null;
try {
  const mod = require("@react-native-async-storage/async-storage");
  AsyncStorage = mod.default || mod;
} catch (_e) {
  AsyncStorage = null;
}

async function readSentPurchaseIds() {
  try {
    const raw = AsyncStorage ? await AsyncStorage.getItem(PURCHASE_SENT_KEY) : null;
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.map(String) : [];
  } catch (_e) {
    return [];
  }
}

/** True the first time an id is claimed, false if it was already sent. */
async function claimPurchaseId(transactionId) {
  const id = String(transactionId);
  if (purchasesSentThisRun.has(id)) return false;
  purchasesSentThisRun.add(id); // synchronous claim: blocks a concurrent second call
  const sent = await readSentPurchaseIds();
  if (sent.includes(id)) return false;
  try {
    if (AsyncStorage) {
      await AsyncStorage.setItem(
        PURCHASE_SENT_KEY,
        JSON.stringify([...sent, id].slice(-PURCHASE_SENT_MAX))
      );
    }
  } catch (_e) {
    // In-memory claim still prevents duplicates for this run.
  }
  return true;
}

/**
 * Website purchase. Fires at most once per transaction_id (see claimPurchaseId).
 * transaction_id: Razorpay payment id (as on the website) or the PhonePe merchant
 * order id. value = full order total after coupon and points (partial COD included);
 * tax = 3% of value; shipping = 0. Items include insurance and free gifts, with
 * item_category = category, as in the website's Razorpay success handler.
 * @param {object} order - { paymentId, orderId, totalAmount, items: mapCartLine()[], coupon }
 */
export async function logPurchase(order = {}) {
  try {
    if (!order) return;
    const transactionId = order.paymentId || order.orderId || order.id;
    if (!transactionId) {
      if (__DEV__) console.warn("[Analytics] purchase skipped: no transaction id");
      return;
    }
    if (!(await claimPurchaseId(transactionId))) {
      if (__DEV__) console.log(`[Analytics] purchase ${transactionId} already sent, skipping`);
      return;
    }

    const source = resolveSource(order.source);
    const value = toNumber(order.totalAmount || order.totalPrice);
    const params = {
      ...(order.payment_type || order.paymentType ? { payment_type: order.payment_type || order.paymentType } : {}),
      currency: order.currency || CURRENCY,
      value,
      tax: round2(value * 0.03),
      shipping: 0,
      affiliation: BRAND,
      transaction_id: String(transactionId),
      coupon: order.coupon || "NA",
      items: (order.items || []).map((it, idx) =>
        checkoutItem(it, idx, { categoryInItemCategory: true })
      ),
    };

    pushToDataLayer({ event: "purchase", eventModel: params, source });
    await fb("purchase", params);

    // WebEngage purchase = website eventModel (sheet keys: transaction_id, coupon,
    // affiliation, currency, value, tax, items). The capitalised "Purchase" event in
    // WebEngage is not sent by the website's pages, so it is not sent here either.
    trackWebEngage("purchase", params);
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to log purchase:", err);
  }
}

export const pushPurchase = logPurchase;

/**
 * Website "Payment failure" (dataLayer only: GTM does not forward it to GA4).
 * @param {object} failureData - { paymentId, orderId, totalAmount, items, error }
 */
export async function pushPaymentFailure(failureData = {}) {
  try {
    const items = (failureData.items || []).map((it, idx) => checkoutItem(it, idx));
    pushToDataLayer({
      event: "Payment failure",
      ecommerce: {
        ...failureData,
        items,
      },
    });

    // No WebEngage event: the website's "Payment failure" is not in GTM's WebEngage map.
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to push payment failure:", err);
  }
}

/**
 * Search results shown -> GA4 view_search_results (website gets this from GA4
 * enhanced measurement on the /search?q= page). Call from the results screen only.
 * @param {object} searchData - { search_term, query, source }
 */
export async function logSearch(searchData = {}) {
  try {
    const source = resolveSource(searchData.source);
    const term = String(searchData.search_term || searchData.query || "").trim();
    if (!term) return;

    pushToDataLayer({ event: "search", search_term: term, source });
    await fb("view_search_results", { search_term: term.slice(0, 100) });

    trackWebEngage("Searched Product", {
      Terms: term,
      "Total Items": toNumber(searchData.totalItems || searchData.total_items),
      Source: source,
    });
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to log search:", err);
  }
}

export const pushSearch = logSearch;

/**
 * WebEngage login / signup, as GTM tag #318 does it: the `user` object is the
 * website's useCompleteLogin gtmUser ({ id, mobile, phone, email, name }) after
 * normalizeUserPayload (E.164 mobile / phone / cuid). The user is logged in to
 * WebEngage with the mobile first, so the event lands on the right profile.
 * @param {string} eventName - "login" | "signup"
 * @param {object} data - { user, mobile }; `mobile` is the number typed at login,
 *   used when the API user has no phone.
 */
/**
 * WebEngage auth helper:
 * - For "login": invokes the system webengageLogin() ONLY (no custom "login" event per audit).
 * - For "signup": invokes webengageLogin() and tracks the "signup" event.
 */
function trackAuthWebEngage(eventName, data = {}) {
  const u = data.user || {};
  const firstName = u.firstName || u.first_name || "";
  const lastName = u.lastName || u.last_name || "";
  const name = firstName ? `${firstName} ${lastName}`.trim() : String(u.name || "");
  const phone = u.phone || u.mobile || data.mobile || "";
  const user = normalizeUserPayload({
    id: String(getNumericIdSafe(u.id) || u.id || data.user_id || ""),
    mobile: String(phone),
    phone: String(phone),
    email: String(u.email || ""),
    name: name || String(phone),
  });
  if (user.mobile) webengageLogin({ ...u, ...user });
  if (eventName !== "login") {
    trackWebEngage(eventName, user);
  }
}

/** OTP requested event (fired when OTP is sent/resent, before OTP entered and signup/login). */
export function trackOtpRequested({ mobile = "", method = "phone_otp", source } = {}) {
  const e164 = toE164(mobile) || String(mobile || "");
  trackWebEngage("OTP requested", {
    mobile: e164,
    method: String(method || "phone_otp"),
    Source: resolveSource(source),
  });
}

/** OTP entered event (fired when user submits/verifies OTP, before signup/login). */
export function trackOtpEntered({ mobile = "", method = "phone_otp", source } = {}) {
  const e164 = toE164(mobile) || String(mobile || "");
  trackWebEngage("OTP entered", {
    mobile: e164,
    method: String(method || "phone_otp"),
    Source: resolveSource(source),
  });
}

/**
 * Website login -> GA4 login. No personal data goes to GA4.
 * @param {object} loginData - { method, source }
 */
export async function logLogin(loginData = {}) {
  try {
    const source = resolveSource(loginData.source);
    const method = String(loginData.method || "phone_otp");
    pushToDataLayer({ event: "login", method, source });
    await fb("login", { method });
    trackAuthWebEngage("login", loginData);
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to log login:", err);
  }
}

/**
 * Website signup -> GA4 `signup` (the website's custom name, not GA4's sign_up).
 * @param {object} signUpData - { method, source }
 */
export async function logSignUp(signUpData = {}) {
  try {
    const source = resolveSource(signUpData.source);
    const method = String(signUpData.method || "phone_otp");
    pushToDataLayer({ event: "signup", method, source });
    await fb("signup", { method });
    // "Customer Registered" comes from WebEngage's Shopify integration when the
    // Shopify customer is created, so the app does not send it (it would double).
    trackAuthWebEngage("signup", signUpData);
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to log signup:", err);
  }
}

/**
 * Website logout (dataLayer only: GTM does not forward it to GA4).
 */
export async function pushLogout(userData = {}) {
  try {
    const source = resolveSource(userData?.source);
    pushToDataLayer({ event: "logout", user: { id: String(userData?.id || "") }, source });
    // WebEngage logout = website MainHeader pushLogout user (normalised), sent while
    // the user is still identified, then the SDK forgets the user.
    const user = normalizeUserPayload({
      id: String(userData?.id || ""),
      mobile: String(userData?.phone || userData?.mobile || ""),
      first_name: String(userData?.firstName || userData?.first_name || ""),
      last_name: String(userData?.lastName || userData?.last_name || ""),
      email: String(userData?.email || ""),
    });
    if (user.mobile) webengageLogin(user);
    trackWebEngage("logout", user);
    webengageLogout();
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to push logout:", err);
  }
}

/** Shopify-storefront "Category Viewed" (WebEngage sheet keys: Id, Title, Product Count, sub_category_id, subcategories, Source). */
export function trackCategoryViewed({
  id = "",
  title = "",
  productCount = 0,
  subCategoryId = "",
  subcategories = [],
  source,
} = {}) {
  const numericId = toNumber(getNumericIdSafe(id));
  const payload = {
    Id: numericId || (id ? String(id) : undefined),
    Title: String(title || ""),
    "Product Count": toNumber(productCount),
    Source: resolveSource(source),
  };
  if (subCategoryId) {
    payload.sub_category_id = String(getNumericIdSafe(subCategoryId) || subCategoryId);
  }
  if (Array.isArray(subcategories) && subcategories.length > 0) {
    payload.subcategories = subcategories.map(String).filter(Boolean);
  }
  trackWebEngage("Category Viewed", payload);
}

/** Shopify-storefront "Cart Updated" (WebEngage sheet keys). */
export function trackCartUpdated({ items = [], total = 0 } = {}) {
  const list = withoutFreeGifts(items);
  trackWebEngage("Cart Updated", {
    "Variant Ids": list.map((it) => getNumericId(it.variantId || it?.merchandise?.id)).filter(Boolean),
    "Line Items": list.map((it, idx) => weCartItem(it, idx)),
    "Number of Products": list.length,
    Total: toNumber(total),
    "Product Names": list.map((it) => nameOf(it)).filter(Boolean).join(", "),
  });
}

/** "Scheme Enrolled" (WebEngage sheet keys; all strings). */
export function trackSchemeEnrolled(data = {}) {
  trackWebEngage("Scheme Enrolled", {
    email: String(data.email || ""),
    first_name: String(data.first_name || ""),
    phone: String(data.phone || ""),
    scheme_id: String(data.scheme_id || ""),
    scheme_name: String(data.scheme_name || ""),
    scheme_duration: String(data.scheme_duration || ""),
    scheme_bonus_value: String(data.scheme_bonus_value || ""),
    monthly_amount: String(data.monthly_amount || ""),
    total_amount: String(data.total_amount || ""),
    currency: String(data.currency || CURRENCY),
  });
}

/** "Profile Updated" (WebEngage sheet keys: step_1_* … step_4_*). */
export function trackProfileUpdated(data = {}) {
  const { source: _source, Source: _Source, ...rest } = data || {};
  trackWebEngage("Profile Updated", rest);
}

/** "scheme_success" (WebEngage sheet keys; scheme_id and tenure are numbers). */
export function trackSchemeSuccess(data = {}) {
  trackWebEngage("scheme_success", {
    amount: toNumber(data.amount),
    scheme_id: toNumber(getNumericId(data.scheme_id)),
    tenure: toNumber(data.tenure || 9),
    payment_status: String(data.payment_status || "success"),
    subscription_id: String(data.subscription_id || ""),
    payment_id: String(data.payment_id || ""),
    platform: Platform.OS,
    status: "success",
  });
}

/** "scheme_failed" (WebEngage sheet keys). */
export function trackSchemeFailed(data = {}) {
  trackWebEngage("scheme_failed", {
    amount: toNumber(data.amount),
    tenure: toNumber(data.tenure || 9),
    subscription_id: String(data.subscription_id || ""),
    failure_reason: String(data.failure_reason || ""),
    platform: Platform.OS,
    status: "failed",
  });
}

/**
 * PDP price-breakup tap. The website fires promoClick with creative_name
 * "priceBreakup" (ProductPageClient handlePromoClick); GTM sends a "priceBreakup"
 * event with that same promoClick object. Both are sent here.
 * @param {object} promoData - website handlePromoClick fields (product_id, sku, variant_id, …)
 */
export function trackPriceBreakup(promoData = {}) {
  const { price, offerPrice } = resolvePrices(promoData);
  const data = {
    promo_position: "Product Details Section",
    ...promoData,
    creative_name: promoData.creative_name || "priceBreakup",
    price,
    offer_price: offerPrice,
  };
  pushPromoClick(data);
  const { source: _source, ...weData } = data;
  trackWebEngage("priceBreakup", weData);
}

/**
 * Store WhatsApp / call / book-appointment taps. dataLayer only: WebEngage "Store
 * Visit" is an in-store footfall record (attended_by, reason_for_purchase, …), not
 * a tap, so the app must not send it. The promoClick fired next to each call
 * already reaches WebEngage, like on the website.
 */
export function trackStoreVisit(data = {}) {
  pushToDataLayer({
    event: "store_contact",
    store_name: String(data.store_name || ""),
    action: String(data.action || "book_appointment"),
    product_id: String(getNumericId(data.product_id || data.productId) || ""),
    source: resolveSource(data.source),
  });
}


/**
 * Identify user
 * @param {string} userId - Unique user ID
 */
export async function setAnalyticsUserId(userId) {
  try {
    if (firebaseAnalytics && userId) {
      await firebaseAnalytics().setUserId(String(userId));
    }
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to set user ID:", err);
  }
}

/**
 * Set custom user properties
 * @param {object} properties - Key/value pairs (e.g. { customer_type: 'gold' })
 */
export async function setAnalyticsUserProperties(properties = {}) {
  try {
    if (firebaseAnalytics && properties) {
      for (const [key, value] of Object.entries(properties)) {
        await firebaseAnalytics().setUserProperty(key, String(value));
      }
    }
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to set user properties:", err);
  }
}

/**
 * Website promoClick -> GA4 select_promotion.
 * @param {object} promoClickData - { creative_name, promo_id, promo_name, promo_position, location_id, ... }
 */
export async function pushPromoClick(promoClickData = {}) {
  try {
    const resolvedSource = resolveSource(promoClickData.source);
    const sanitized = { ...promoClickData, source: resolvedSource };

    const coerceNum = (v) => {
      if (v === undefined || v === null || v === "") return undefined;
      const n = Number(v);
      return Number.isFinite(n) ? n : undefined;
    };

    if (sanitized.price !== undefined || sanitized.offer_price !== undefined || sanitized.offerPrice !== undefined) {
      const pNum = coerceNum(sanitized.price);
      const oNum = coerceNum(sanitized.offer_price ?? sanitized.offerPrice);
      if (pNum !== undefined && oNum !== undefined) {
        const mrp = Math.max(pNum, oNum);
        const selling = Math.min(pNum, oNum);
        sanitized.price = mrp;
        if (sanitized.offer_price !== undefined) sanitized.offer_price = selling;
        if (sanitized.offerPrice !== undefined) sanitized.offerPrice = selling;
      } else {
        if (sanitized.price !== undefined) sanitized.price = pNum;
        if (sanitized.offer_price !== undefined) sanitized.offer_price = coerceNum(sanitized.offer_price);
        if (sanitized.offerPrice !== undefined) sanitized.offerPrice = coerceNum(sanitized.offerPrice);
      }
    }
    for (const key of ["location_id", "promo_id", "promo_position", "product_id", "variant_id"]) {
      if (sanitized[key] !== undefined && sanitized[key] !== null) sanitized[key] = String(sanitized[key]);
    }

    pushToDataLayer({ event: "promoClick", promoClick: sanitized, source: resolvedSource });

    // WebEngage promoClick = website `promoClick` object (call-site fields; the
    // website object has no `source`).
    const { source: _promoSource, ...wePromo } = sanitized;
    trackWebEngage("promoClick", wePromo);

    // GTM tag #24 shape: promotion fields at event level plus one item carrying
    // creative_slot / location_id. promotion_name is promo_name only, as on the website.
    const promotionId = String(sanitized.promo_id || "");
    const promotionName = String(sanitized.promo_name || "");
    const creativeName = String(sanitized.creative_name || "");
    await fb("select_promotion", {
      promotion_id: promotionId,
      promotion_name: promotionName,
      creative_name: creativeName,
      creative_slot: String(sanitized.promo_position || ""),
      location_id: String(sanitized.location_id || ""),
      source: resolvedSource,
      items: [
        {
          item_id: promotionId,
          promotion_name: promotionName,
          creative_name: creativeName,
          creative_slot: String(sanitized.promo_position || ""),
          location_id: String(sanitized.location_id || ""),
        },
      ],
    });
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to push promoClick:", err);
  }
}

/**
 * Website promoView (dataLayer only: GTM does not forward it to GA4).
 * @param {object} promoViewData - { creative_name, promo_id, promo_name, promo_position, location_id, ... }
 */
export async function pushPromoView(promoViewData = {}) {
  try {
    const resolvedSource = resolveSource(promoViewData.source);
    const sanitized = { ...promoViewData, source: resolvedSource };
    if (sanitized.location_id !== undefined && sanitized.location_id !== null) {
      sanitized.location_id = String(sanitized.location_id);
    }
    if (sanitized.promo_id !== undefined && sanitized.promo_id !== null) {
      sanitized.promo_id = String(sanitized.promo_id);
    }
    pushToDataLayer({ event: "promoView", promoView: sanitized, source: resolvedSource });
  } catch (err) {
    if (__DEV__) console.warn("[Analytics] Failed to push promoView:", err);
  }
}

/* ------------------------------------------------------------------ */
/* WebEngage App Audit Events (Data model - app)                       */
/* ------------------------------------------------------------------ */

export function trackQuickAddClicked({
  productName = "",
  productId = "",
  categoryName = "",
  categoryId = "",
  offerPrice = 0,
  price = 0,
  comparePrice = 0,
  discountPercentage = 0,
} = {}) {
  const resolved = resolvePrices({ price, comparePrice, offerPrice });
  const computedDiscount =
    Number(discountPercentage) ||
    (resolved.price > resolved.offerPrice && resolved.price > 0
      ? Math.round(((resolved.price - resolved.offerPrice) / resolved.price) * 100)
      : 0);
  const inferredCat = inferCategory(productName, categoryName);

  trackWebEngage("Quick add clicked", {
    product_name: String(productName || ""),
    product_id: productIdOf({ productId, id: productId }),
    category_name: inferredCat,
    category_id: String(getNumericIdSafe(categoryId) || inferredCat),
    offer_price: resolved.offerPrice,
    price: resolved.price,
    discount_percentage: computedDiscount,
  });
}

export function trackVariantSelected({
  productId = "",
  productName = "",
  sku = "",
  variantId = "",
  variantName = "",
  color = "",
  size = "",
  categoryName = "",
  categoryId = "",
  price = 0,
  comparePrice = 0,
  offerPrice = 0,
  location = "",
} = {}) {
  const resolved = resolvePrices({ price, comparePrice, offerPrice });
  const inferredCat = inferCategory(productName, categoryName);

  trackWebEngage("variant selected", {
    product_id: productIdOf({ productId, id: productId }),
    product_name: String(productName || ""),
    sku: String(sku || ""),
    variant_id: getNumericId(variantId),
    variant_name: String(variantName || [color, size].filter(Boolean).join(" / ")),
    color: String(color || ""),
    size: String(size || ""),
    category_name: inferredCat,
    category_id: String(getNumericIdSafe(categoryId) || inferredCat),
    price: resolved.price,
    offer_price: resolved.offerPrice,
    ...(location ? { location: String(location) } : {}),
  });
}

export function trackViewSimilarClicked() {
  trackWebEngage("View similar product clicked", {});
}

export function trackContactUsClicked(optionName = "") {
  if (!optionName) return;
  trackWebEngage("Contact us clicked", {
    "option name": String(optionName),
  });
}

export function trackAddressAdded({ city = "", state = "", country = "India", pincode = "" } = {}) {
  const numericPincode = Number(String(pincode || "").replace(/\D/g, "")) || 0;
  trackWebEngage("Address added", {
    city: String(city || ""),
    state: String(state || ""),
    country: String(country || "India"),
    pincode: numericPincode,
  });
}

export function trackPickupStoreSelected(storeName = "") {
  if (!storeName) return;
  trackWebEngage("Pickup store selected", {
    "store name": String(storeName),
  });
}

export function trackProductVideoViewed({
  sectionName = "",
  productName = "",
  productId = "",
  categoryName = "",
  categoryId = "",
} = {}) {
  const inferredCat = inferCategory(productName, categoryName);
  trackWebEngage("Product video viewed", {
    section_name: String(sectionName || ""),
    product_name: String(productName || ""),
    product_id: productIdOf({ productId, id: productId }),
    category_name: inferredCat,
    category_id: String(getNumericIdSafe(categoryId) || inferredCat),
  });
}

export function trackBookAppointmentClicked() {
  trackWebEngage("Book an appointment clicked", {});
}

export function trackBookTrialClicked() {
  trackWebEngage("Book trial clicked", {});
}

export function trackBottomNavClicked(optionName = "") {
  if (!optionName) return;
  trackWebEngage("Bottom navigation clicked", {
    "option name": String(optionName),
  });
}

export function trackBannerClicked({ bannerName = "", bannerCta = "", bannerId = "" } = {}) {
  trackWebEngage("Banner clicked", {
    "banner name": String(bannerName || ""),
    "banner cta": String(bannerCta || ""),
    "banner id": String(bannerId || ""),
  });
}

export function trackStoreDesignClicked(storeName = "") {
  if (!storeName) return;
  trackWebEngage("Store design clicked", {
    "store name": String(storeName),
  });
}

export function trackFilterApplied({ filterValue = "", category = "" } = {}) {
  trackWebEngage("Filter applied", {
    "filter value": String(filterValue || ""),
    category: String(category || ""),
  });
}

export default {
  APP_SOURCE,
  getNumericId,
  getProductSku,
  mapCartLine,
  pushToDataLayer,
  pushPageView,
  pushPromoClick,
  pushPromoView,
  pushProductClick,
  pushProductImpression,
  pushProductView,
  pushAddToCart,
  pushAddToWishlist,
  pushViewCart,
  pushBeginCheckout,
  pushAddShippingInfo,
  pushAddPaymentInfo,
  pushPurchase,
  pushPaymentFailure,
  pushRemoveFromCart,
  pushLogout,
  logEvent,
  logScreenView,
  logViewItem,
  logAddToCart,
  logRemoveFromCart,
  logBeginCheckout,
  logAddShippingInfo,
  logAddPaymentInfo,
  logPurchase,
  logSearch,
  pushSearch,
  logLogin,
  logSignUp,
  setAnalyticsUserId,
  setAnalyticsUserProperties,
  trackQuickAddClicked,
  trackVariantSelected,
  trackOtpRequested,
  trackOtpEntered,
  trackViewSimilarClicked,
  trackContactUsClicked,
  trackAddressAdded,
  trackPickupStoreSelected,
  trackProductVideoViewed,
  trackBookAppointmentClicked,
  trackBookTrialClicked,
  trackBottomNavClicked,
  trackBannerClicked,
  trackStoreDesignClicked,
  trackFilterApplied,
  webEngageScreenName,
  webEngageScreenData,
  resolvePrices,
  inferCategory,
};
