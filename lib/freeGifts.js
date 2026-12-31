// Single source of truth for free gifts in app-frontend
// Completely dynamic and driven by server settings (/api/settings/silver-bracelet)

let dynamicTiers = null;

export const setCachedFreeGiftTiers = (tiers) => {
  if (Array.isArray(tiers)) {
    dynamicTiers = mapRemoteFreeGiftTiers(tiers);
  }
};

export const getCachedFreeGiftTiers = () => dynamicTiers;

export const cleanId = (id) =>
  String(id || "")
    .replace(/^gid:\/\/shopify\/ProductVariant\//i, "")
    .trim()
    .toLowerCase();

export const cleanProdId = (id) =>
  String(id || "")
    .replace(/^gid:\/\/shopify\/Product\//i, "")
    .trim()
    .toLowerCase();

export const isFreeGiftVariant = (variantId, gifts = null) => {
  if (!variantId) return false;
  const target = cleanId(variantId);
  const list = gifts || dynamicTiers || [];
  return list.some((g) => {
    const v = cleanId(g.variantId);
    return v === target || (v && target && (v.includes(target) || target.includes(v)));
  });
};

export const isFreeGiftProduct = (productId, gifts = null) => {
  if (!productId) return false;
  const target = cleanProdId(productId);
  const list = gifts || dynamicTiers || [];
  return list.some((g) => {
    const p = cleanProdId(g.productId);
    return p && target && (p === target || p.includes(target) || target.includes(p));
  });
};

export const isFreeGiftItem = (item, gifts = null) => {
  if (!item) return false;
  if (item.isFreeGift === true) return true;
  if (
    item.properties?._is_free_gift === "true" ||
    item.properties?.is_free_gift === "true"
  ) {
    return true;
  }
  if (
    Array.isArray(item.customAttributes) &&
    item.customAttributes.some(
      (a) =>
        (a.key === "_is_free_gift" || a.key === "is_free_gift") &&
        String(a.value).toLowerCase() === "true"
    )
  ) {
    return true;
  }

  const vid = item.variantId || item.merchandise?.id;
  if (vid && isFreeGiftVariant(vid, gifts)) return true;

  const cleanVid = cleanId(vid);
  if (cleanVid.includes("47661824082138")) return true;

  const pid = item.productId || item.merchandise?.product?.id;
  if (pid && isFreeGiftProduct(pid, gifts)) return true;

  const title = String(
    item.title || item.merchandise?.product?.title || ""
  ).toLowerCase();
  if (
    title.startsWith("free ") ||
    title.includes("free gold coin") ||
    title.includes("free gift") ||
    title.includes("free silver bracelet")
  ) {
    return true;
  }

  const variantTitle = String(
    item.variantTitle || item.merchandise?.title || ""
  ).toLowerCase();
  if (
    variantTitle.startsWith("free ") ||
    variantTitle.includes("free gift") ||
    variantTitle.includes("free gold coin") ||
    variantTitle.includes("free silver bracelet")
  ) {
    return true;
  }

  const isInsurance = cleanVid.includes("47709366026458");
  const rawPrice = Number(
    item.price ?? item.merchandise?.price?.amount ?? item.finalPrice ?? -1
  );
  if (!isInsurance && rawPrice === 0) {
    return true;
  }

  return false;
};

export const mapRemoteFreeGiftTiers = (tiers) => {
  if (!Array.isArray(tiers)) return [];
  return tiers
    .map((t) => ({
      id: t.id,
      enabled: t.enabled !== false && t.enabledInApp !== false,
      enabledInApp: t.enabledInApp !== false,
      startsAt: t.startsAt || null,
      endsAt: t.endsAt || null,
      threshold: Number(t.min) || 0,
      variantId: t.giftVariantId,
      productId: t.giftProductId,
      title: t.giftTitle || t.title,
      image: t.giftImage,
      bannerImage: t.bannerImage || t.giftImage,
      bannerText: t.bannerText,
      worthValue: Number(t.giftWorthValue) || 0,
      worthLabel: `₹${(Number(t.giftWorthValue) || 0).toLocaleString("en-IN")}`,
      combineCoupons: t.combineCoupons === true,
      scaleQuantityWithSpend: t.scaleQuantityWithSpend === true,
      allocationLimit: t.allocationLimit ? Number(t.allocationLimit) : null,
    }))
    .filter((t) => t.variantId)
    .sort((a, b) => a.threshold - b.threshold);
};

export const isTierLive = (tier, now = Date.now()) => {
  if (tier.enabledInApp === false || tier.enabled === false) return false;
  if (tier.startsAt && new Date(tier.startsAt).getTime() > now) return false;
  if (tier.endsAt && new Date(tier.endsAt).getTime() < now) return false;
  return true;
};

export const getEligibleGiftQuantity = (diamondValue, tier) => {
  if (!tier) return 0;
  const value = Number(diamondValue) || 0;
  const threshold = Number(tier.threshold) || 0;
  if (threshold <= 0 || value < threshold) return 0;
  if (!tier.scaleQuantityWithSpend) return 1;

  const count = Math.floor(value / threshold);
  const capped = tier.allocationLimit
    ? Math.min(tier.allocationLimit, count)
    : count;
  return Math.max(1, capped);
};

export const getApplicableFreeGift = (diamondValue, gifts = null) => {
  const tierList = gifts || dynamicTiers || [];
  const value = Number(diamondValue) || 0;
  let applicable = null;
  for (const gift of tierList) {
    if (value >= gift.threshold) applicable = gift;
  }
  return applicable;
};

export const getNextFreeGift = (diamondValue, gifts = null) => {
  const tierList = gifts || dynamicTiers || [];
  const value = Number(diamondValue) || 0;
  return tierList.find((gift) => value < gift.threshold) || null;
};

export const getNextGiftMilestone = (diamondValue, gifts = null, currentTier = null) => {
  const value = Number(diamondValue) || 0;
  const tierList = gifts || dynamicTiers || [];

  const nextHigherTier = tierList.find((g) => value < g.threshold);

  if (currentTier?.scaleQuantityWithSpend && currentTier.threshold > 0) {
    const currentQty = Math.floor(value / currentTier.threshold);
    const nextQty = Math.max(1, currentQty + 1);
    const nextMultipleThreshold = nextQty * currentTier.threshold;

    if (!currentTier.allocationLimit || nextQty <= currentTier.allocationLimit) {
      if (!nextHigherTier || nextMultipleThreshold <= nextHigherTier.threshold) {
        return {
          threshold: nextMultipleThreshold,
          remaining: Math.max(0, nextMultipleThreshold - value),
          title: currentTier.title,
          worthLabel: currentTier.worthLabel,
          worthValue: currentTier.worthValue,
          targetQuantity: nextQty,
          isMultiplier: true,
        };
      }
    }
  }

  if (nextHigherTier) {
    return {
      threshold: nextHigherTier.threshold,
      remaining: Math.max(0, nextHigherTier.threshold - value),
      title: nextHigherTier.title,
      worthLabel: nextHigherTier.worthLabel,
      worthValue: nextHigherTier.worthValue,
      targetQuantity: 1,
      isMultiplier: false,
    };
  }

  return null;
};
