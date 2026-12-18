import { createSlice } from "@reduxjs/toolkit";

const INSURANCE_VID = "47709366026458";
const normalizeVid = (id) => String(id || "").replace(/.*ProductVariant\//i, "").trim();

const countVisibleQty = (items = []) =>
  (items || []).reduce((sum, line) => {
    const vid = normalizeVid(line?.merchandise?.id || line?.id);
    if (vid === INSURANCE_VID) return sum;
    return sum + (Number(line?.quantity) || 1);
  }, 0);

const initialState = {
  cartId: null,
  items: [],
  totalQty: 0,
  loading: false,
  coupon: null,
  nectorPoints: null,
  giftTiersConfig: null,
  variantOverrides: {},
};

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    setCartId(state, action) {
      state.cartId = action.payload;
    },

    setGiftTiersConfig(state, action) {
      state.giftTiersConfig = action.payload;
    },

    setVariantOverride(state, action) {
      const { variantId, image, color, compareAtPrice } = action.payload || {};
      const vid = normalizeVid(variantId);
      if (!vid) return;
      if (!state.variantOverrides) state.variantOverrides = {};
      state.variantOverrides[vid] = {
        ...(state.variantOverrides[vid] || {}),
        ...(image ? { image } : {}),
        ...(color ? { color } : {}),
        ...(compareAtPrice ? { compareAtPrice } : {}),
      };
    },

    setCartData(state, action) {
      const payloadCart = action.payload?.data?.cart || action.payload?.cart || action.payload || {};
      state.cartId = payloadCart.id || payloadCart._id || state.cartId;
      if (!state.variantOverrides) state.variantOverrides = {};

      const rawItems = payloadCart.lines?.edges?.map(edge => edge.node) || payloadCart.lines?.nodes || payloadCart.items || [];

      state.items = rawItems.map(item => {
        const isFree = item.isFreeGift === true ||
          item.properties?._is_free_gift === "true" ||
          item.properties?.is_free_gift === "true" ||
          (Array.isArray(item.customAttributes) && item.customAttributes.some(a => (a.key === "_is_free_gift" || a.key === "is_free_gift") && a.value === "true"));

        if (item.merchandise) {
          const vid = normalizeVid(item.merchandise?.id);
          const ov = vid ? state.variantOverrides[vid] : null;
          if (!ov) {
            return {
              ...item,
              isFreeGift: isFree,
            };
          }
          const prevOpts = Array.isArray(item.merchandise?.selectedOptions)
            ? item.merchandise.selectedOptions
            : [];
          const nextOpts = ov.color
            ? prevOpts.map((o) =>
                String(o?.name || "").toLowerCase() === "color" ? { ...o, value: ov.color } : o
              )
            : prevOpts;
          return {
            ...item,
            isFreeGift: isFree,
            merchandise: {
              ...item.merchandise,
              ...(ov.color ? { color: ov.color } : {}),
              ...(ov.image ? { image: { url: ov.image } } : {}),
              ...(ov.compareAtPrice
                ? {
                    compareAtPrice: { amount: String(ov.compareAtPrice), currencyCode: "INR" },
                    comparePrice: { amount: String(ov.compareAtPrice), currencyCode: "INR" },
                  }
                : {}),
              selectedOptions: nextOpts,
            },
          };
        }

        const vid = normalizeVid(item.variantId || item.id);
        const ov = vid ? state.variantOverrides[vid] : null;

        return {
          id: item.variantId || item.id,
          quantity: item.quantity || 1,
          diamondTotalPcs: item.diamondTotalPcs || 0,
          diamondCharges: item.diamondCharges || 0,
          makingCharges: item.makingCharges || 0,
          estDelivery: item.estDelivery || "",
          inStock: item.inStock || false,
          isFreeGift: isFree,
          properties: item.properties || {},
          customAttributes: item.customAttributes || [],
          merchandise: {
            id: item.variantId || item.id,
            sku: item.sku || "",
            title: item.variantTitle || "",
            karat: item.karat || "",
            color: ov?.color || item.color || "",
            metal: item.metal || "",
            price: { amount: isFree ? "0" : String(item.price || 0), currencyCode: "INR" },
            compareAtPrice: { amount: String(ov?.compareAtPrice || item.compareAtPrice || item.comparePrice || 0), currencyCode: "INR" },
            comparePrice: { amount: String(ov?.compareAtPrice || item.comparePrice || item.compareAtPrice || 0), currencyCode: "INR" },
            image: { url: ov?.image || item.image || "" },
            selectedOptions: [
              { name: "Color", value: ov?.color || item.color || "" },
              { name: "Size", value: item.size || "" }
            ],
            product: {
              id: item.productId || "",
              title: item.title || "",
              handle: item.handle || "",
              inStock: item.inStock || false,
              availableSizes: item.availableSizes || [],
              productType: item.productType || item.type || ""
            }
          }
        };
      });

      state.totalQty = rawItems.length === 0 ? 0 : countVisibleQty(state.items);
    },

    setCartCount(state, action) {
      state.totalQty = action.payload;
    },

    setCartLoading(state, action) {
      state.loading = action.payload;
    },

    clearCart(state) {
      state.cartId = null;
      state.items = [];
      state.totalQty = 0;
      state.coupon = null;
      state.nectorPoints = null;
    },
    updateLineQuantity: (state, action) => {
      const { lineId, quantity } = action.payload;

      const line = state.items.find(l => l.id === lineId);
      if (line) {
        line.quantity = quantity;
      }

      state.totalQty = countVisibleQty(state.items);
    },

    removeLineItem: (state, action) => {
      const lineId = action.payload;
      state.items = state.items.filter(line => line.id !== lineId);
      state.totalQty = countVisibleQty(state.items);
    },

    applyCoupon(state, action) {
      state.coupon = action.payload;
    },

    removeCoupon(state) {
      state.coupon = null;
    },

    applyPoints(state, action) {
      state.nectorPoints = action.payload;
    },

    removePoints(state) {
      state.nectorPoints = null;
    },
  },
});

export const {
  setCartId,
  setCartData,
  setGiftTiersConfig,
  setVariantOverride,
  setCartCount,
  setCartLoading,
  clearCart,
  updateLineQuantity,
  removeLineItem,
  applyCoupon,
  removeCoupon,
  applyPoints,
  removePoints,
} = cartSlice.actions;

export default cartSlice.reducer;
