// Single source of truth for coupons and applicability logic in the mobile app.
// Matches versal-live/lucira-frontend/src/lib/coupons.js and MongoDB product_discounts_rules

export const COUPONS = [
  {
    code: "GRAND250",
    title: "Flat ₹250 off*",
    condition: "On Purchase above ₹10,000/-",
    minAmount: 10000,
    discountType: "fixed_amount",
    discountValue: 250,
    showInDrawer: true,
  },
  {
    code: "GRAND500",
    title: "Flat ₹500 off*",
    condition: "On Purchase above ₹15,000/-",
    minAmount: 15000,
    discountType: "fixed_amount",
    discountValue: 500,
    showInDrawer: true,
  },
  {
    code: "GRAND750",
    title: "Flat ₹750 off*",
    condition: "On Purchase above ₹30,000/-",
    minAmount: 30000,
    discountType: "fixed_amount",
    discountValue: 750,
    showInDrawer: true,
  },
  {
    code: "GRAND1000",
    title: "Flat ₹1000 off*",
    condition: "On Purchase above ₹50,000/-",
    minAmount: 50000,
    discountType: "fixed_amount",
    discountValue: 1000,
    showInDrawer: true,
  },
  {
    code: "GRAND1500",
    title: "Flat ₹1500 off*",
    condition: "On Purchase above ₹75,000/-",
    minAmount: 75000,
    discountType: "fixed_amount",
    discountValue: 1500,
    showInDrawer: true,
  },
];

export const COUPON_DISCLAIMER = "*This coupons applicable for Diamond products";

export const INSURANCE_VARIANT_ID = "gid://shopify/ProductVariant/47709366026458";

export const OFFER_CATEGORY = {
  DIAMOND: "diamond",
  GOLD: "gold",
  ALL: "all",
};

export const OFFER_CATEGORY_LABEL = {
  [OFFER_CATEGORY.DIAMOND]: "Diamond Products",
  [OFFER_CATEGORY.GOLD]: "Plain Gold Products",
  [OFFER_CATEGORY.ALL]: "Your Entire Order",
};

export const parsePrice = (price) => {
  if (price === undefined || price === null) return 0;
  if (typeof price === "number") return price;
  const clean = String(price).replace(/[^0-9.]/g, "");
  return parseFloat(clean) || 0;
};

// Returns an array of qualifying static ladder codes up to active tier
export const getApplicableCouponCodes = (diamondCartValue) => {
  const value = parsePrice(diamondCartValue);
  if (value <= 0) return [];
  return COUPONS.filter((c) => value >= Number(c.minAmount || 0)).map((c) => c.code);
};

const STONE_KEYWORDS = /(diamond|solitaire|gemstone)/i;
const DIAMOND_KEYWORDS = /(diamond|solitaire|gemstone)/i;
const GOLD_KEYWORDS = /(gold)/i;

/**
 * Categorize a cart item (Diamond vs Plain Gold).
 * Mirrored from versal-live/lucira-frontend/src/lib/coupons.js.
 */
export const getItemOfferCategory = (item) => {
  const tags = Array.isArray(item?.tags)
    ? item.tags.map((t) => String(t).toLowerCase())
    : [];

  if (tags.some((t) => t.replace(/[-_]/g, " ").includes("plain gold"))) {
    return OFFER_CATEGORY.GOLD;
  }

  let charges = Number(item?.diamondCharges || 0);

  if (charges === 0 && item?.metafields?.variant_config) {
    try {
      const config =
        typeof item.metafields.variant_config === "string"
          ? JSON.parse(item.metafields.variant_config)
          : item.metafields.variant_config;
      if (config.advanced_stone_config) {
        charges = config.advanced_stone_config.reduce(
          (acc, s) => acc + s.stone_weight * 50000,
          0
        );
      } else if (config.diamond_charges) {
        charges = config.diamond_charges;
      }
    } catch (e) {}
  }
  if (charges > 0) return OFFER_CATEGORY.DIAMOND;

  const diamondPcs = Number(item?.diamondTotalPcs || 0);
  if (diamondPcs > 0) return OFFER_CATEGORY.DIAMOND;

  const title = (
    item?.title ||
    item?.merchandise?.product?.title ||
    ""
  ).toLowerCase();
  const handle = (
    item?.handle ||
    item?.merchandise?.product?.handle ||
    ""
  ).toLowerCase();
  const type = (
    item?.type ||
    item?.category ||
    item?.productType ||
    item?.product_type ||
    item?.merchandise?.product?.productType ||
    ""
  ).toLowerCase();

  if (
    STONE_KEYWORDS.test(title) ||
    STONE_KEYWORDS.test(handle) ||
    STONE_KEYWORDS.test(type)
  ) {
    return OFFER_CATEGORY.DIAMOND;
  }

  if (tags.some((t) => STONE_KEYWORDS.test(t) && !t.includes("gold"))) {
    return OFFER_CATEGORY.DIAMOND;
  }

  return OFFER_CATEGORY.GOLD;
};

/**
 * Determine category of a coupon.
 */
export const getOfferCategory = (coupon) => {
  const primaryHaystack = [
    coupon?.code,
    coupon?.title,
    coupon?.condition,
    coupon?.description,
    coupon?.summary,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  const primaryIsDiamond = DIAMOND_KEYWORDS.test(primaryHaystack);
  const primaryIsGold = GOLD_KEYWORDS.test(primaryHaystack);

  if (primaryIsDiamond && !primaryIsGold) return OFFER_CATEGORY.DIAMOND;
  if (primaryIsGold && !primaryIsDiamond) return OFFER_CATEGORY.GOLD;

  const scopeHaystack = [
    ...(Array.isArray(coupon?.collectionTitles) ? coupon.collectionTitles : []),
    ...(Array.isArray(coupon?.productTitles) ? coupon.productTitles : []),
  ]
    .join(" ")
    .toLowerCase();

  const scopeIsDiamond = DIAMOND_KEYWORDS.test(scopeHaystack);
  const scopeIsGold = GOLD_KEYWORDS.test(scopeHaystack);

  if (scopeIsDiamond && !scopeIsGold) return OFFER_CATEGORY.DIAMOND;
  if (scopeIsGold && !scopeIsDiamond) return OFFER_CATEGORY.GOLD;

  return OFFER_CATEGORY.DIAMOND;
};

/**
 * Calculate cart split totals (diamond, gold, productTotal).
 */
export const calculateCartTotals = (items = []) => {
  let diamondTotal = 0;
  let goldTotal = 0;
  let productTotal = 0;

  (items || []).forEach((rawItem) => {
    const variantId =
      rawItem?.variantId || rawItem?.merchandise?.id || rawItem?.id;
    const isFreeGift = rawItem?.isFreeGift || rawItem?.isGift;
    if (variantId === INSURANCE_VARIANT_ID || isFreeGift) {
      return;
    }

    const price = Number(
      rawItem?.price ||
        rawItem?.merchandise?.price?.amount ||
        rawItem?.finalPrice ||
        0
    );
    const quantity = Number(rawItem?.quantity || 1);
    const lineTotal = price * quantity;

    productTotal += lineTotal;

    const cat = getItemOfferCategory(rawItem);
    if (cat === OFFER_CATEGORY.DIAMOND) {
      diamondTotal += lineTotal;
    } else {
      goldTotal += lineTotal;
    }
  });

  return { diamondTotal, goldTotal, productTotal };
};

/**
 * Determine if a specific coupon is applicable for the current items in cart.
 */
export const isCouponApplicable = (coupon, items = []) => {
  if (!coupon || !Array.isArray(items) || items.length === 0) return false;
  if (coupon.isActive === false) return false;

  const { diamondTotal, goldTotal, productTotal } = calculateCartTotals(items);

  const code = String(coupon.code || "").toUpperCase();

  // If this coupon is in the static ladder (or has ladder code):
  const ladderMatch = COUPONS.find((c) => c.code.toUpperCase() === code);
  if (ladderMatch) {
    if (diamondTotal <= 0) return false;
    const min = Number(coupon.minAmount ?? ladderMatch.minAmount ?? 0);
    return diamondTotal >= min;
  }

  // Category determination (Diamond vs Gold vs All)
  const category = getOfferCategory(coupon);
  let baseAmount = productTotal;
  if (category === OFFER_CATEGORY.DIAMOND) {
    baseAmount = diamondTotal;
  } else if (category === OFFER_CATEGORY.GOLD) {
    baseAmount = goldTotal;
  }

  if (baseAmount <= 0) return false;

  const minAmount = Number(coupon.minAmount ?? coupon.minPurchaseAmount ?? 0);
  if (baseAmount < minAmount) return false;

  const maxAmount = Number(coupon.maxAmount ?? coupon.maxPurchaseAmount ?? 0);
  if (maxAmount > 0 && maxAmount < 9999999 && baseAmount > maxAmount) return false;

  return true;
};

/**
 * Filter the coupons list to only applicable ones.
 */
export const filterApplicableCoupons = (coupons = [], items = []) => {
  if (!Array.isArray(coupons) || !Array.isArray(items) || items.length === 0) {
    return [];
  }
  return coupons.filter((c) => isCouponApplicable(c, items));
};

/**
 * Compute coupon discount amount accurately.
 */
export const calculateCouponDiscount = (coupon, items, subtotalValue) => {
  if (!coupon) return 0;

  if (Array.isArray(coupon)) {
    return coupon.reduce(
      (acc, c) => acc + calculateCouponDiscount(c, items, subtotalValue),
      0
    );
  }

  const couponDetails =
    typeof coupon === "object"
      ? coupon
      : { code: coupon, value: 0, valueType: "FIXED_AMOUNT" };

  const code = String(couponDetails.code || "").toUpperCase();
  const ladderMatch = COUPONS.find((c) => c.code.toUpperCase() === code);

  const discountType = (
    couponDetails.discountType ||
    (couponDetails.valueType === "PERCENTAGE" ? "percentage" : "fixed_amount")
  ).toLowerCase();

  const rawValue =
    couponDetails.discountValue ?? couponDetails.value ?? ladderMatch?.discountValue ?? 0;
  const numValue = Number(rawValue || 0);

  if (discountType === "fixed_amount" || couponDetails.valueType === "FIXED_AMOUNT") {
    return numValue;
  }

  if (discountType === "percentage" || couponDetails.valueType === "PERCENTAGE") {
    const applicableItemIds = couponDetails.applicableItemIds || [];
    const isRestricted =
      couponDetails.restricted ?? applicableItemIds.length > 0;

    if (!isRestricted) {
      return (Number(subtotalValue || 0) * numValue) / 100;
    }

    const applicableSubtotal = (items || [])
      .filter((item) => {
        const variantId = item.variantId || item.merchandise?.id;
        if (variantId === INSURANCE_VARIANT_ID || item.isFreeGift) return false;
        const rawId = item.shopifyId || item.productId || item.id;
        const gid =
          rawId && rawId.toString().includes("gid://")
            ? rawId
            : `gid://shopify/Product/${rawId}`;
        return applicableItemIds.includes(gid);
      })
      .reduce((acc, item) => {
        const price = Number(
          item.price || item.merchandise?.price?.amount || 0
        );
        const qty = Number(item.quantity || 1);
        return acc + price * qty;
      }, 0);

    return (applicableSubtotal * numValue) / 100;
  }

  return numValue;
};
