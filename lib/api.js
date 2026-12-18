import Constants from 'expo-constants';
import { store } from "@/store";
import { logout } from "@/store/slices/authSlice";
import { Platform } from 'react-native';

const APP_SOURCE = `app/${Platform.OS}`;

// Dynamically resolve the Metro debugger host IP if connected via dev server
const debuggerHost = Constants.expoConfig?.hostUri;
const metroHost = debuggerHost ? debuggerHost.split(':')[0] : null;

// Read configured API URL directly from environment (e.g. EXPO_PUBLIC_API_BASE_URL)
const RAW_API_URL = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
const IS_DEV = typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV === 'development';

export const API_BASE_URL = (() => {
  // 1. If RAW_API_URL is explicitly configured in .env (EXPO_PUBLIC_API_BASE_URL), ALWAYS use it directly
  if (RAW_API_URL) {
    return RAW_API_URL.replace(/\/+$/, '');
  }

  // 2. Fallback in development mode when no EXPO_PUBLIC_API_BASE_URL is set:
  if (IS_DEV) {
    if (metroHost) {
      return `http://${metroHost}:5000`;
    }
    if (Platform.OS === 'android') {
      return "http://10.0.2.2:5000";
    }
    return "http://localhost:5000";
  }

  // 3. Default fallback to live server
  return "https://server.lucirajewelry.com";
})();

console.log("=== CURRENT API_BASE_URL ===", {
  RAW_API_URL,
  debuggerHost,
  metroHost,
  API_BASE_URL,
  NODE_ENV: process.env.NODE_ENV,
  IS_DEV,
});

export const fetchAnalyticsSearch = async () => {
  const res = await fetch(`${API_BASE_URL}/api/analytics/search`);
  if (!res.ok) throw new Error("Failed to fetch analytics search");
  return res.json();
};


export const fetchCoupons = async () => {
  // 1. Query API_BASE_URL /api/coupons first
  try {
    const res = await fetch(`${API_BASE_URL}/api/coupons?platform=mobile`, {
      headers: { "x-platform": "mobile" }
    });
    if (res.ok) {
      const data = await res.json();
      const list = Array.isArray(data) ? data : (data?.coupons || []);
      if (list.length > 0) return list;
    }
  } catch (e) {}

  // 2. Fallback to webuat active coupons if local coupons endpoint is empty
  try {
    const res = await fetch("https://webuat.lucirajewelry.com/api/cart/coupons/active?platform=mobile", {
      headers: { "x-platform": "mobile" }
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.coupons) && data.coupons.length > 0) {
        return data.coupons;
      }
    }
  } catch (e) {}

  return [];
};

export const fetchNotificationsHistory = async ({ page = 1, limit = 10 } = {}) => {
  const offset = (page - 1) * limit;
  const res = await fetch(`${API_BASE_URL}/api/notifications/history?limit=${limit}&offset=${offset}`);
  const text = await res.text();

  if (!res.ok) {
    throw new Error("Failed to fetch notifications. Status: " + res.status);
  }

  try {
    const data = JSON.parse(text);
    return data.notifications || [];
  } catch (e) {
    console.error("fetchNotificationsHistory JSON Parse Error.");
    throw new Error("Invalid JSON response from notifications API");
  }
};

const checkAuthError = (res) => {
  // Deliberately empty: do not auto-logout users to maintain persistent sessions
  // The user will only be logged out if they explicitly press the logout button.
  if (res.status === 401 || res.status === 403 || res.status === 404) {
    console.log("Auth error occurred, but auto-logout is disabled.");
  }
};

// To clear cache if needed:
// npx expo start --clear
/* ================= PRODUCTS (PAGINATED) ================= */
export async function fetchCategoryProducts(params) {
  const q = new URLSearchParams();

  q.set("handle", params.handle);
  q.set("limit", params.limit);

  if (params.cursor) q.set("cursor", params.cursor);
  if (params.sort) q.set("sort", params.sort);

  // 🔥 IMPORTANT: filters already STRING
  if (params.filters !== undefined && params.filters !== "{}" && params.filters !== "[]") {
    q.set("filters", params.filters);
  }

  const url = `${API_BASE_URL}/api/collection?${q.toString()}`;
  const res = await fetch(url);
  const data = await res.json();
  
  // Strip variants to save memory on listing pages
  if (data?.products) {
    data.products = data.products.map(p => {
      const getIsVariantInStock = (v) => v?.inStock === true || v?.inStock === "true" || (v?.inventory !== undefined && v?.inventory > 0) || (v?.inventory_quantity !== undefined && v?.inventory_quantity > 0) || (v?.inventoryQuantity !== undefined && v?.inventoryQuantity > 0) || v?.availableForSale === true;
      const inStockVariant = p.variants?.find(getIsVariantInStock);
      const defaultInStockColor = inStockVariant?.color || null;

      const { variants, ...rest } = p;
      return { ...rest, defaultInStockColor };
    });
  }
  
  return data;
}


/* ================= FILTERS (FULL COLLECTION) ================= */
export const fetchCategoryFilters = async (handle) => {
  if (!handle) {
    return { filters: {} };
  }

  const res = await fetch(
    `${API_BASE_URL}/api/collection/filters?handle=${handle}`
  );

  if (!res.ok) {
    throw new Error("Failed to fetch filters");
  }

  return res.json();
};

/* ================= Product Page ================= */
export const fetchProduct = async (handle) => {
  const res = await fetch(
    `${API_BASE_URL}/api/product?handle=${handle}`
  );

  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch (_e) {
    throw new Error("Invalid API response");
  }
};

export const fetchProductMedia = async (handle) => {
  const q = new URLSearchParams();
  q.set("handle", handle);

  const res = await fetch(`${API_BASE_URL}/api/product/media?${q.toString()}`);
  if (!res.ok) {
    throw new Error("Failed to fetch product media");
  }

  return res.json();
};

export const fetchProductRelated = async (handle) => {
  const q = new URLSearchParams();
  q.set("handle", handle);

  const res = await fetch(`${API_BASE_URL}/api/product/related?${q.toString()}`);
  if (!res.ok) {
    throw new Error("Failed to fetch related products");
  }

  return res.json();
};

export const fetchProductVariants = async (handle) => {
  const q = new URLSearchParams();
  q.set("handle", handle);

  const res = await fetch(`${API_BASE_URL}/api/product/variants?${q.toString()}`);
  if (!res.ok) {
    throw new Error("Failed to fetch product variants");
  }

  return res.json();
};

/* ================= Collection Filter ================= */
export const fetchCollectionFilters = async (handle) => {
  const res = await fetch(
    `${API_BASE_URL}/api/collection/filters?handle=${handle}`
  );
  return res.json();
};

/* ================= TRENDING SEARCHES ================= */
export const trackProductSearchClick = async (productId) => {
  try {
    await fetch(`${API_BASE_URL}/api/search/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId })
    });
  } catch (err) {
    console.error("Failed to track click", err);
  }
};

export const fetchTrendingSearches = async () => {
  const res = await fetch(`${API_BASE_URL}/api/search/trending`);
  if (!res.ok) {
    const text = await res.text();
    console.error("Backend Error:", text);
    throw new Error(`Failed: ${res.status} ${text}`);
  }
  return res.json();
};

export const fetchRandomBestsellers = async () => {
  const res = await fetch(`${API_BASE_URL}/api/collection?handle=bestsellers&limit=50`);
  if (!res.ok) {
    throw new Error("Failed to fetch bestsellers");
  }
  const data = await res.json();
  const products = data.products || [];
  
  // Shuffle array to get random products
  for (let i = products.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [products[i], products[j]] = [products[j], products[i]];
  }
  
  return { products: products.slice(0, 10) };
};

/* ================= CMS ================= */
export async function fetchStyledVideos() {
  const res = await fetch(`${API_BASE_URL}/api/cms/styled-videos`);
  if (!res.ok) {
    throw new Error("Failed to fetch styled videos");
  }
  return res.json();
}

export const fetchCategories = async () => {
  const res = await fetch(`${API_BASE_URL}/api/cms/categories`);
  if (!res.ok) {
    throw new Error("Failed to fetch categories");
  }
  return res.json();
};

export const fetchHomeReviews = async () => {
  const urlsToTry = [
    `${API_BASE_URL}/api/home-reviews`,
    `${API_BASE_URL}/api/cms/home-reviews`,
    `${API_BASE_URL.replace('5000', '4000')}/api/home-reviews`,
    `${API_BASE_URL.replace('5000', '4000')}/api/cms/home-reviews`
  ];

  let lastError;
  for (const url of urlsToTry) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw new Error("Failed to fetch home reviews");
};

export const fetchAllReviews = async ({ page = 1, limit = 10, rating = "ALL RATINGS", sort = "NEWEST FIRST" } = {}) => {
  const q = new URLSearchParams();
  q.set("page", page);
  q.set("limit", limit);
  q.set("rating", rating);
  q.set("sort", sort);

  const urlsToTry = [
    `${API_BASE_URL}/api/reviews?${q.toString()}`,
    `${API_BASE_URL.replace('5000', '4000')}/api/reviews?${q.toString()}`
  ];

  let lastError;
  for (const url of urlsToTry) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw new Error("Failed to fetch all reviews");
};

export async function fetchCuratedLooks() {
  const urlsToTry = [
    `${API_BASE_URL}/api/cms/curated-looks`,
    `${API_BASE_URL.replace('5000', '4000')}/api/cms/curated-looks`
  ];

  for (const url of urlsToTry) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data && data.looks) {
          return data;
        }
      }
    } catch (error) {
      // Ignore network errors and try the next URL
    }
  }
  
  return { looks: [] };
}

export async function toggleVideoLikeApi(videoId, action) {
  const res = await fetch(`${API_BASE_URL}/api/cms/styled-videos/${videoId}/like`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }) // 'increment' or 'decrement'
  });
  if (!res.ok) {
    throw new Error("Failed to toggle video like");
  }
  return res.json();
}

/* ================= Review ================= */
export async function fetchProductReviews(productId) {
  const res = await fetch(
    `${API_BASE_URL}/api/reviews?productId=${productId}`
  );

  if (!res.ok) {
    throw new Error("Failed to fetch reviews");
  }

  return res.json();
}

/* ================= SEARCH ================= */
export async function searchProducts(params, limit = 12) {
  const options =
    typeof params === "string"
      ? { query: params, limit }
      : params;

  const q = new URLSearchParams();
  q.set("q", options.query);
  q.set("limit", String(options.limit || 12));

  if (options.cursor) q.set("cursor", options.cursor);
  if (options.page) q.set("page", String(options.page));
  if (options.sort) q.set("sort", options.sort);
  if (options.filters && options.filters !== "{}" && options.filters !== "[]") q.set("filters", options.filters);

  if (options.collectionLimit !== undefined) {
    q.set("collectionLimit", String(options.collectionLimit));
  }
  if (options.lite) {
    q.set("lite", "true");
  }

  const res = await fetch(`${API_BASE_URL}/api/search?${q.toString()}`);

  if (!res.ok) {
    throw new Error("Failed to search products");
  }

  const data = await res.json();
  
  // Strip variants to save memory on listing pages
  if (data?.products) {
    data.products = data.products.map(p => {
      const { variants, ...rest } = p;
      return rest;
    });
  }
  
  return data;
}

export async function imageSearchProducts(imageUri, cursor = 1, limit = 12, filters = {}, sort = "") {
  const formData = new FormData();
  formData.append('file', {
    uri: imageUri,
    type: 'image/jpeg',
    name: 'search.jpg',
  });

  const queryParams = new URLSearchParams({
    cursor: cursor.toString(),
    limit: limit.toString(),
    sort: sort,
    filters: JSON.stringify(filters)
  }).toString();
  const res = await fetch(`${API_BASE_URL}/api/search/image?${queryParams}`, {
    method: 'POST',
    body: formData,
    headers: {
      'Accept': 'application/json',
    },
  });

  if (!res.ok) {
    let errorMsg = "Failed to search by image";
    try {
      const text = await res.text();
      try {
        const errorData = JSON.parse(text);
        if (errorData.message) errorMsg = errorData.message;
        else if (errorData.error) errorMsg = errorData.error;
      } catch (e) {
        // Not JSON, it might be an HTML error page (like NGINX 413)
        errorMsg = text.substring(0, 100); 
      }
    } catch(e) {}
    throw new Error(errorMsg);
  }

  return res.json();
}

export async function transcribeVoiceSearch(audioUri) {
  const formData = new FormData();
  formData.append('file', {
    uri: audioUri,
    type: 'audio/m4a',
    name: 'voice.m4a',
  });

  const res = await fetch(`${API_BASE_URL}/api/search/voice`, {
    method: 'POST',
    body: formData,
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'multipart/form-data',
    },
  });

  if (!res.ok) {
    let errorMsg = "Failed to transcribe voice search";
    try {
      const errorData = await res.json();
      if (errorData.error) errorMsg = errorData.error;
    } catch(e) {}
    throw new Error(errorMsg);
  }

  const data = await res.json();
  return data.text;
}

/* ================= Variant Pricing ================= */
export const fetchVariantPricing = async (params) => {
  if (!params) return null;

  try {
    const q = new URLSearchParams();
    if (typeof params === "string") {
      q.set("variantId", params);
    } else {
      if (params.variantId) q.set("variantId", params.variantId);
      if (params.handle) q.set("handle", params.handle);
      if (params.color) q.set("color", params.color);
      if (params.size) q.set("size", params.size);
    }

    const res = await fetch(
      `${API_BASE_URL}/api/variant-pricing?${q.toString()}`
    );

    if (!res.ok) {
      console.warn("Pricing fetch returned not ok:", res.status);
      return null;
    }

    return await res.json();
  } catch (err) {
    console.error("Pricing fetch failed:", err);
    return null;
  }
};

/* ================= AUTH LOGIN ================= */
export const loginCustomer = async (mobile) => {
  const res = await fetch(
    `${API_BASE_URL}/api/auth/login`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ mobile }),
    }
  );

  return res.json();
};
/* ================= SEND OTP ================= */
export const sendOtpApi = async (mobile, appHash = null) => {
  const res = await fetch(`${API_BASE_URL}/api/auth/send-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mobile, appHash }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "Failed to send OTP");
  }

  return data;
};


/* ================= VERIFY OTP ================= */
export const verifyOtpApi = async (mobile, otp) => {
  const res = await fetch(`${API_BASE_URL}/api/auth/verify-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mobile, otp }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "OTP verification failed");
  }

  return data;
};


/* ================= REGISTER ================= */
export const registerCustomer = async (data) => {
  const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  const result = await res.json();

  if (!res.ok) {
    throw new Error(result.error || "Register failed");
  }

  return result;
};

/* ================= CART ================= */
import AsyncStorage from "@react-native-async-storage/async-storage";

export const getSessionId = async () => {
  try {
    let sid = await AsyncStorage.getItem('sessionId');
    if (!sid) {
      sid = "sess_app_" + Math.random().toString(36).substr(2, 9) + Date.now();
      await AsyncStorage.setItem('sessionId', sid);
    }
    return sid;
  } catch (e) {
    return "sess_app_" + Math.random().toString(36).substr(2, 9);
  }
};

export const getCartSessionId = async () => {
  try {
    let sid = await AsyncStorage.getItem('cart_session_id');
    if (!sid) {
      sid = "sess_mobile_" + Math.random().toString(36).substr(2, 9) + Date.now();
      await AsyncStorage.setItem('cart_session_id', sid);
    }
    return sid;
  } catch (e) {
    return "sess_mobile_" + Math.random().toString(36).substr(2, 9);
  }
};

export const createCartApi = async (token) => {
  // Deprecated, but keeping for compatibility if used elsewhere. Carts are auto-created on add/get.
  return { id: null, items: [] };
};

export const addToCartApi = async ({
  userId,
  sessionId,
  product,
  context = 'storefront'
}) => {
  const currentSource = Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';
  const res = await fetch(`${API_BASE_URL}/api/cart/add`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      userId,
      sessionId,
      product: {
        ...product,
        orderSource: currentSource,
        order_source: currentSource,
      },
      context,
      source: APP_SOURCE,
      orderSource: currentSource,
      order_source: currentSource,
    }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error("Add to cart failed");
  return data;
};

export const attachCartApi = async ({ userId, sessionId }) => {
  // Optional: Merge guest cart into user cart
  const res = await fetch(`${API_BASE_URL}/api/cart/merge`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, sessionId, context: 'storefront', source: APP_SOURCE }),
  });
  return res.json();
};

export const fetchFreeGiftSettingsApi = async () => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/settings/silver-bracelet`);
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.error("fetchFreeGiftSettingsApi error:", err);
  }
  return null;
};

/* ================= FETCH CART ================= */
export const fetchCartApi = async ({ userId, sessionId, context = 'storefront' }) => {
  const res = await fetch(`${API_BASE_URL}/api/cart/get`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, sessionId, context, source: APP_SOURCE, platform: Platform.OS }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "Failed to fetch cart");
  }

  return data;
};

/* ================= REMOVE CART ================= */
export const removeCartItemApi = async ({ userId, sessionId, variantId, inStock, lineId, context = 'storefront' }) => {
  const res = await fetch(`${API_BASE_URL}/api/cart/remove`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, sessionId, variantId, inStock, lineId, context, source: APP_SOURCE }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    throw new Error(data?.error || `Remove failed (${res.status})`);
  }
  return data;
};

export const updateCartItemApi = async ({
  userId,
  sessionId,
  currentVariantId,
  nextVariantId,
  quantity,
  size,
  color,
  image,
  price,
  finalPrice,
  compareAtPrice,
  comparePrice,
  variantTitle,
  inStock,
  currentInStock,
  sku,
  goldWeight,
  diamondTotalPcs,
  diamondCarat,
  leadTime,
  estDelivery,
  shippingDate,
  orderStatus,
  context = 'storefront'
}) => {
  const res = await fetch(`${API_BASE_URL}/api/cart/update`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      userId,
      sessionId,
      currentVariantId,
      nextVariantId,
      quantity,
      size,
      color,
      image,
      price,
      finalPrice,
      compareAtPrice,
      comparePrice,
      variantTitle,
      inStock,
      currentInStock,
      sku,
      goldWeight,
      diamondTotalPcs,
      diamondCarat,
      leadTime,
      estDelivery,
      shippingDate,
      orderStatus,
      context,
      source: APP_SOURCE
    }),
  });
  return res.json();
};

/* ================= WISHLIST ================= */
export const toggleWishlistApi = async ({ userId, sessionId, productId, variantId, metadata }) => {
  const mergedMetadata = { ...metadata, source: APP_SOURCE };
  const res = await fetch(`${API_BASE_URL}/api/wishlist/toggle`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, sessionId, productId, variantId, metadata: mergedMetadata }),
  });

  if (!res.ok) throw new Error("Toggle wishlist failed");
  return res.json();
};

export const ensureWishlistApi = async ({ userId, sessionId, productId, variantId, metadata }) => {
  const mergedMetadata = { ...metadata, source: APP_SOURCE };
  const res = await fetch(`${API_BASE_URL}/api/wishlist/add`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, sessionId, productId, variantId, metadata: mergedMetadata }),
  });
  if (!res.ok) throw new Error("Add to wishlist failed");
  return res.json();
};

export const fetchWishlistApi = async ({ userId, sessionId }) => {
  const q = new URLSearchParams();
  if (userId) q.set("userId", userId);
  if (sessionId) q.set("sessionId", sessionId);

  const res = await fetch(`${API_BASE_URL}/api/wishlist?${q.toString()}`);
  if (!res.ok) throw new Error("Fetch wishlist failed");
  return res.json();
};

export const checkWishlistApi = async ({ userId, sessionId, productId }) => {
  const q = new URLSearchParams();
  if (userId) q.set("userId", userId);
  if (sessionId) q.set("sessionId", sessionId);
  if (productId) q.set("productId", productId);

  const res = await fetch(`${API_BASE_URL}/api/wishlist/check?${q.toString()}`);
  if (!res.ok) throw new Error("Check wishlist failed");
  return res.json();
};

export const mergeWishlistApi = async (userId, sessionId) => {
  const res = await fetch(`${API_BASE_URL}/api/wishlist/merge`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, sessionId })
  });
  return res.json();
};

/* ================= GET CUSTOMER ADDRESS ================= */
export const fetchCustomerAddresses = async (token) => {
  const res = await fetch(`${API_BASE_URL}/api/customer/addresses`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  checkAuthError(res);
  if (!res.ok) throw new Error("Failed to fetch addresses");

  return res.json();
};

/* ================= CREATE CUSTOMER ADDRESS ================= */
export const createCustomerAddressApi = async (
  token,
  address,
  makeDefault = false
) => {
  const res = await fetch(
    `${API_BASE_URL}/api/customer/address/create`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ address, makeDefault: Boolean(makeDefault) }),
    }
  );

  checkAuthError(res);
  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "Failed");
  }

  return data;
};

/* ================= UPDATE CUSTOMER ADDRESS ================= */
export const updateCustomerAddressApi = async (token, addressId, address, makeDefault = false) => {
  const res = await fetch(`${API_BASE_URL}/api/customer/address/update`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ addressId, address, makeDefault: Boolean(makeDefault) }),
  });
  
  checkAuthError(res);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to update address");
  return data;
};

/* ================= DELETE CUSTOMER ADDRESS ================= */
export const deleteCustomerAddressApi = async (token, addressId) => {
  const res = await fetch(`${API_BASE_URL}/api/customer/address/delete`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ addressId }),
  });
  
  checkAuthError(res);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to delete address");
  return data;
};

/* ================= SET DEFAULT CUSTOMER ADDRESS ================= */
export const setDefaultCustomerAddressApi = async (token, addressId) => {
  const res = await fetch(`${API_BASE_URL}/api/customer/address/update`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ addressId, mode: "default" }),
  });
  
  checkAuthError(res);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to set default address");
  return data;
};

/* ================= CUSTOMER DASHBOARD ================= */
export const fetchCustomerDashboardStats = async (token) => {
  const res = await fetch(`${API_BASE_URL}/api/customer/dashboard-stats`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  checkAuthError(res);
  if (!res.ok) throw new Error("Failed to fetch dashboard stats");
  return res.json();
};

export const fetchNectorPoints = async (userId) => {
  // Ensure userId is a pure number just like cart page payload
  const numericUserId = Number(String(userId).replace(/\D/g, ""));
  
  const res = await fetch(`${API_BASE_URL}/api/customer/nector-checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId: numericUserId, amount: 317352 })
  });
  
  // Try to parse JSON even if status is not 200, Nectar API might return 200 inside meta
  const data = await res.json();
  if (!res.ok && !data?.data?.points_balance) {
    throw new Error("Failed to fetch nector points");
  }
  return data;
};

export const fetchCustomerOrders = async (token, cursor, limit = 5) => {
  const q = new URLSearchParams();
  if (cursor) q.set("cursor", cursor);
  if (limit) q.set("limit", limit);

  const res = await fetch(`${API_BASE_URL}/api/customer/orders?${q.toString()}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  checkAuthError(res);
  if (!res.ok) throw new Error("Failed to fetch customer orders");
  return res.json();
};

export const fetchCustomerOrderById = async (token, id) => {
  const res = await fetch(`${API_BASE_URL}/api/customer/orders/${id}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  checkAuthError(res);
  if (!res.ok) throw new Error("Failed to fetch customer order");
  return res.json();
};

export const fetchClickpostTracking = async (token, orderId) => {
  if (!orderId) return null;
  try {
    const res = await fetch(`${API_BASE_URL}/api/clickpost/track/${orderId}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) return null;
    return res.json();
  } catch (_err) {
    return null;
  }
};

export const fetchCustomerProfile = async (token) => {
  const res = await fetch(`${API_BASE_URL}/api/customer/profile`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  checkAuthError(res);
  if (!res.ok) throw new Error("Failed to fetch customer profile");
  return res.json();
};

export const updateCustomerProfile = async (token, data) => {
  const res = await fetch(`${API_BASE_URL}/api/customer/profile`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  checkAuthError(res);
  if (!res.ok) {
    const errorData = await res.json().catch(() => null);
    throw new Error(errorData?.error || "Failed to update profile");
  }
  return res.json();
};

export const fetchCustomerSchemes = async (token, mobile) => {
  const res = await fetch(`${API_BASE_URL}/api/schemes`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ mobile }),
  });

  checkAuthError(res);
  if (!res.ok) {
    const errorData = await res.json().catch(() => null);
    throw new Error(errorData?.error || "Failed to fetch schemes");
  }
  return res.json();
};

/* ================= STORES & PINCODES (FROM FASTIFY BACKEND) ================= */
export const fetchStoresApi = async () => {
  const res = await fetch(`${API_BASE_URL}/api/stores`);
  if (!res.ok) throw new Error("Failed to fetch stores");
  return res.json();
};

export const checkPincodeApi = async (pincode) => {
  const res = await fetch(`${API_BASE_URL}/api/pincodes?q=${pincode}`);
  if (!res.ok) throw new Error("Failed to fetch pincode");
  return res.json();
};

/**
 * Resolve a 6-digit Indian PIN to { city, state } for address forms.
 * Our pincode table has coordinates but usually null city/state, so fall back to
 * India Post's public lookup. Only the PIN is sent. Results are cached per session.
 */
const pincodeLocationCache = new Map();
const cleanPlace = (v) => {
  const s = String(v ?? "").trim();
  return !s || s === "null" || s === "NA" || s === "India" ? "" : s;
};
export const lookupPincodeLocation = async (pincode) => {
  const pin = String(pincode || "").trim();
  if (!/^[1-9][0-9]{5}$/.test(pin)) return null;
  if (pincodeLocationCache.has(pin)) return pincodeLocationCache.get(pin);

  let result = null;

  try {
    const res = await checkPincodeApi(pin);
    const p = res?.success && Array.isArray(res.pincodes) ? res.pincodes[0] : null;
    const city = cleanPlace(p?.city);
    const state = cleanPlace(p?.state);
    if (city && state) result = { city, state };
  } catch (e) {}

  if (!result) {
    try {
      const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
      if (res.ok) {
        const data = await res.json();
        const offices = data?.[0]?.Status === "Success" ? data[0].PostOffice : null;
        const office = Array.isArray(offices) ? offices.find((o) => o?.DeliveryStatus === "Delivery") || offices[0] : null;
        const city = cleanPlace(office?.District) || cleanPlace(office?.Block);
        const state = cleanPlace(office?.State).replace(/\s*&\s*/g, " and ");
        if (city || state) result = { city, state };
      }
    } catch (e) {}
  }

  if (result) pincodeLocationCache.set(pin, result);
  return result;
};

/* ================= PUSH NOTIFICATIONS ================= */
export const registerPushTokenApi = async (pushToken, userId = null) => {
  const res = await fetch(`${API_BASE_URL}/api/notifications/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: pushToken, userId }),
  });
  if (!res.ok) {
    console.error("Failed to register push token");
  } else {
    return res.json();
  }
};

/* ================= ORNAVERSE SCHEMES ================= */
export const fetchOrnaverseCustomer = async (mobile, token) => {
  const res = await fetch(`${API_BASE_URL}/api/schemes/customer/get`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ mobile }),
  });
  if (!res.ok) throw new Error('Failed to fetch Ornaverse customer');
  return res.json();
};

export const createOrnaverseCustomer = async (payload, token) => {
  const res = await fetch(`${API_BASE_URL}/api/schemes/customer/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create Ornaverse customer');
  return res.json();
};

export const createSchemeRazorpayPlan = async (amount, tenure, token) => {
  const res = await fetch(`${API_BASE_URL}/api/schemes/razorpay/plan`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ amount, tenure }),
  });
  if (!res.ok) throw new Error('Failed to create scheme Razorpay plan');
  return res.json();
};

export const updateOrnaverseCustomer = async (payload, token) => {
  const res = await fetch(`${API_BASE_URL}/api/schemes/customer/update`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to update Ornaverse customer');
  return res.json();
};

export const createOrnaverseEnrollment = async (payload, token) => {
  const res = await fetch(`${API_BASE_URL}/api/schemes/enrollments/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create Ornaverse enrollment');
  return res.json();
};

export const fetchOrnaverseEnrollments = async (party_id, token) => {
  const res = await fetch(`${API_BASE_URL}/api/schemes/enrollments?party_id=${party_id}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) throw new Error('Failed to fetch Ornaverse enrollments');
  return res.json();
};

export const createOrnaverseReceipt = async (payload, token) => {
  const res = await fetch(`${API_BASE_URL}/api/schemes/receipt/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create Ornaverse receipt');
  return res.json();
};

export const retrieveOrnaverseReceipt = async (payload, token) => {
  const res = await fetch(`${API_BASE_URL}/api/schemes/receipt/retrieve`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to retrieve Ornaverse receipt');
  return res.json();
};

/* ================= HOMEPAGE COMPONENTS ================= */
const COMPONENT_FALLBACKS = {
  "everyone-you-love": [
    {
      id: "1784475763483",
      href: "category/gifts-for-her",
      name: "For Her",
      image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Homepage_Love_ForHer.jpg",
      priority: false,
    },
    {
      id: "1784475763699",
      href: "category/gifts-for-him",
      name: "For Him",
      image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Homepage_Love_ForHim.jpg",
      priority: false,
    },
    {
      id: "1784475763891",
      href: "category/gift-for-mother",
      name: "For Mothers",
      image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Homepage_Love_ForMother.jpg",
      priority: false,
    },
    {
      id: "1784475764115",
      href: "category/kids-collection",
      name: "For Kids",
      image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Homepage_Love_ForKid.jpg",
      priority: false,
    },
  ],
};

const homeComponentCache = new Map();
const inFlightRequests = new Map();

export async function fetchHomeComponent(componentId) {
  // If an identical request is already in-flight, reuse it to prevent concurrent request thrashing
  if (inFlightRequests.has(componentId)) {
    return inFlightRequests.get(componentId);
  }

  const fetchPromise = (async () => {
    const targetUrl = `${API_BASE_URL}/api/cms/homepage-components?id=${componentId}`;
    console.log(`[fetchHomeComponent:${componentId}] Querying:`, targetUrl);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000); // 20s timeout for mobile network resilience

    try {
      const res = await fetch(targetUrl, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (!res.ok) {
        console.warn(`[fetchHomeComponent:${componentId}] HTTP status ${res.status} from:`, targetUrl);
        return homeComponentCache.get(componentId) || COMPONENT_FALLBACKS[componentId] || [];
      }
      const text = await res.text();
      try {
        const data = JSON.parse(text);
        if (data && data.success) {
          let resultData = data.data || [];
          if (typeof resultData === 'string') {
            try {
              resultData = JSON.parse(resultData);
            } catch (e) {
              console.error("Failed to parse component data string", e);
            }
          }
          console.log(`[fetchHomeComponent:${componentId}] Received ${resultData?.length || 0} items from:`, targetUrl);
          homeComponentCache.set(componentId, resultData);
          return resultData;
        }
      } catch (parseError) {
        console.error(`API Parse Error for ${componentId}:`, text.substring(0, 250));
      }
    } catch (error) {
      clearTimeout(timeoutId);
      const isCanceled =
        error?.name === 'AbortError' ||
        /cancel|abort/i.test(error?.message || '');

      if (isCanceled) {
        // Canceled requests occur normally during screen transitions, unmounts, or hot-reloads
        console.log(`[fetchHomeComponent:${componentId}] Request canceled (screen transition or hot reload)`);
      } else {
        console.warn(`[fetchHomeComponent:${componentId}] Network error from ${targetUrl}:`, error?.message || error);
      }

      if (homeComponentCache.has(componentId)) {
        return homeComponentCache.get(componentId);
      }
      if (COMPONENT_FALLBACKS[componentId]) {
        return COMPONENT_FALLBACKS[componentId];
      }
    } finally {
      inFlightRequests.delete(componentId);
    }

    return homeComponentCache.get(componentId) || COMPONENT_FALLBACKS[componentId] || [];
  })();

  inFlightRequests.set(componentId, fetchPromise);
  return fetchPromise;
}

export const deleteCustomerAccount = async (token) => {
  const res = await fetch(`${API_BASE_URL}/api/customer/account`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) throw new Error('Failed to delete account');
  return res.json();
};


export const fetchLocalRates = async () => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/local-rates`);
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    console.warn("Failed to load local rates", e);
    return null;
  }
};
