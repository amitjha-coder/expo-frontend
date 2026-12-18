import React, { useEffect, useMemo, useState, useRef } from "react";
import {
  Platform,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";

const fs = (n) => (Platform.OS === "ios" ? n + 2 : n);
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { useSelector, useDispatch } from "react-redux";
import Toast from "react-native-toast-message";
import {
  fetchFreeGiftSettingsApi,
  addToCartApi,
  updateCartItemApi,
  removeCartItemApi,
  getCartSessionId,
} from "@/lib/api";
import {
  cleanId,
  isFreeGiftItem,
  getApplicableFreeGift,
  getNextFreeGift,
  getNextGiftMilestone,
  getEligibleGiftQuantity,
  mapRemoteFreeGiftTiers,
  isTierLive,
  setCachedFreeGiftTiers,
} from "@/lib/freeGifts";
import {
  setGiftTiersConfig,
  removeCoupon,
} from "@/store/slices/cartSlice";

const COIN_FALLBACK_IMG = "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/lucira-coin.png";

export default function FreeGiftReward({
  diamondTotal = 0,
  sessionId,
  onOpenLogin,
  onRefreshCart,
}) {
  const dispatch = useDispatch();
  const items = useSelector((state) => state.cart.items || []);
  const appliedCoupon = useSelector((state) => state.cart.coupon);
  const user = useSelector((state) => state.auth?.user);
  const giftTiersConfig = useSelector((state) => state.cart.giftTiersConfig);

  const [fetchedConfig, setFetchedConfig] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const isMountedRef = useRef(true);
  const lastAttemptedSyncRef = useRef("");

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Fetch free gift settings from server if not already in store
  useEffect(() => {
    let active = true;
    fetchFreeGiftSettingsApi()
      .then((data) => {
        if (!active || !data) return;
        setFetchedConfig({
          enabled: data.enabled !== false && data.enabledInApp !== false,
          tiers: mapRemoteFreeGiftTiers(data.tiers),
        });
        if (data.tiers) {
          setCachedFreeGiftTiers(data.tiers);
          dispatch(setGiftTiersConfig(data));
        }
      })
      .catch((err) => {
        console.warn("[FreeGiftReward] Fetch error:", err?.message);
      });

    return () => {
      active = false;
    };
  }, [dispatch]);

  const remoteConfig = useMemo(() => {
    return giftTiersConfig
      ? {
          enabled: giftTiersConfig.enabled !== false && giftTiersConfig.enabledInApp !== false,
          tiers: mapRemoteFreeGiftTiers(giftTiersConfig.tiers),
        }
      : fetchedConfig;
  }, [giftTiersConfig, fetchedConfig]);

  const effectiveGifts = useMemo(() => {
    if (!remoteConfig || !Array.isArray(remoteConfig.tiers)) return [];
    return remoteConfig.tiers;
  }, [remoteConfig]);

  const activeGifts = useMemo(() => {
    return effectiveGifts.filter((g) => g.enabled !== false && g.enabledInApp !== false && isTierLive(g));
  }, [effectiveGifts]);

  // Find if a free gift is already in the cart
  const appliedItem = useMemo(() => {
    return (items || []).find((item) => {
      if (!isFreeGiftItem(item, effectiveGifts)) return false;
      const v = cleanId(item.variantId || item.merchandise?.id);
      return effectiveGifts.some((g) => {
        const target = cleanId(g.variantId);
        return v === target || v.includes(target) || target.includes(v);
      });
    });
  }, [items, effectiveGifts]);

  const appliedTier = useMemo(() => {
    if (!appliedItem) return null;
    const v = cleanId(appliedItem.variantId || appliedItem.merchandise?.id);
    return (
      effectiveGifts.find((g) => {
        const target = cleanId(g.variantId);
        return v === target || v.includes(target) || target.includes(v);
      }) || null
    );
  }, [appliedItem, effectiveGifts]);

  const gift = useMemo(
    () => getApplicableFreeGift(diamondTotal, activeGifts),
    [diamondTotal, activeGifts]
  );

  const nextGift = useMemo(
    () => getNextFreeGift(diamondTotal, activeGifts),
    [diamondTotal, activeGifts]
  );

  const isApplied = !!appliedItem;
  const displayGift = isApplied ? appliedTier : gift;
  const isLocked = !displayGift;
  const needsLogin = !isApplied && !!gift && !user?.id;

  const hasFreeGift = gift || nextGift || isApplied;
  const isFreeGiftEnabled = remoteConfig?.enabled === true;
  const showFreeGiftBanner = isFreeGiftEnabled && hasFreeGift;

  const nextMilestone = useMemo(
    () => getNextGiftMilestone(diamondTotal, activeGifts, displayGift),
    [diamondTotal, activeGifts, displayGift]
  );

  const eligibleQty = displayGift
    ? getEligibleGiftQuantity(diamondTotal, displayGift)
    : 0;

  // Cleanup: if diamond spend dropped below threshold or tier ended, remove the gift
  useEffect(() => {
    if (isProcessing || !appliedItem) return;
    const minThreshold = appliedTier?.threshold || 30000;
    const isStillValid =
      Boolean(appliedTier) &&
      appliedTier.enabled !== false &&
      appliedTier.enabledInApp !== false &&
      isTierLive(appliedTier) &&
      diamondTotal >= minThreshold;

    if (!isStillValid) {
      console.log("[FreeGiftReward] Removing invalid/stale gift tier from cart...");
      setIsProcessing(true);
      const vId = appliedItem.variantId || appliedItem.merchandise?.id;
      (async () => {
        try {
          const activeSid = sessionId || (await getCartSessionId());
          await removeCartItemApi({
            userId: user?.id,
            sessionId: activeSid,
            variantId: vId,
            inStock: true,
          });
          if (onRefreshCart) await onRefreshCart();
          Toast.show({
            type: "info",
            text1: "Free Gift Removed",
            text2: "Threshold requirement is no longer met.",
          });
        } catch (err) {
          console.warn("Auto-remove gift error:", err?.message);
        } finally {
          if (isMountedRef.current) setIsProcessing(false);
        }
      })();
    }
  }, [diamondTotal, appliedItem, appliedTier, user?.id, sessionId, onRefreshCart]);

  // If combineCoupons is false and user applied a coupon, remove gift automatically
  useEffect(() => {
    if (isProcessing || !isApplied || !appliedTier) return;
    if (appliedCoupon && !appliedTier.combineCoupons) {
      console.log("[FreeGiftReward] Removing gift because non-combinable coupon was applied...");
      setIsProcessing(true);
      const vId = appliedItem.variantId || appliedItem.merchandise?.id;
      (async () => {
        try {
          const activeSid = sessionId || (await getCartSessionId());
          await removeCartItemApi({
            userId: user?.id,
            sessionId: activeSid,
            variantId: vId,
            inStock: true,
          });
          if (onRefreshCart) await onRefreshCart();
          Toast.show({
            type: "info",
            text1: "Free Gift Removed",
            text2: "Cannot be combined with an applied coupon.",
          });
        } catch (err) {
          console.warn("Remove gift on coupon error:", err?.message);
        } finally {
          if (isMountedRef.current) setIsProcessing(false);
        }
      })();
    }
  }, [appliedCoupon, isApplied, appliedTier, appliedItem, user?.id, sessionId, onRefreshCart]);

  // Auto-sync gift quantity when diamondTotal changes and tier scales with spend
  useEffect(() => {
    if (!appliedItem || !appliedTier || !appliedTier.scaleQuantityWithSpend || isProcessing) return;
    const targetQty = getEligibleGiftQuantity(diamondTotal, appliedTier);
    const currentQty = Number(appliedItem.quantity || appliedItem.qty || 1);
    const vId = appliedItem.variantId || appliedItem.merchandise?.id;
    const syncKey = `${targetQty}_${vId}_${diamondTotal}`;

    if (targetQty > 0 && targetQty !== currentQty && lastAttemptedSyncRef.current !== syncKey) {
      lastAttemptedSyncRef.current = syncKey;
      console.log(`[FreeGiftReward] Auto-syncing gift quantity from ${currentQty} to ${targetQty}...`);
      setIsProcessing(true);
      (async () => {
        try {
          const activeSid = sessionId || (await getCartSessionId());
          await updateCartItemApi({
            userId: user?.id,
            sessionId: activeSid,
            currentVariantId: vId,
            quantity: targetQty,
          });
          if (onRefreshCart) await onRefreshCart();
        } catch (err) {
          console.warn("Auto-sync gift quantity error:", err?.message);
        } finally {
          if (isMountedRef.current) setIsProcessing(false);
        }
      })();
    }
  }, [diamondTotal, appliedItem, appliedTier, user?.id, sessionId, onRefreshCart]);

  if (!showFreeGiftBanner) return null;

  const handleToggle = async () => {
    if (isProcessing) return;

    if (needsLogin) {
      if (onOpenLogin) onOpenLogin();
      return;
    }

    setIsProcessing(true);
    try {
      const activeSid = sessionId || (await getCartSessionId());
      if (isApplied) {
        const vId = appliedItem.variantId || appliedItem.merchandise?.id || appliedItem.id;
        await removeCartItemApi({
          userId: user?.id,
          sessionId: activeSid,
          variantId: vId,
          inStock: true,
        });

        if (onRefreshCart) await onRefreshCart();
        Toast.show({
          type: "info",
          text1: "Free Gift Removed",
          text2: `${appliedItem.title || "Free Gift"} removed from your order.`,
        });
      } else if (gift) {
        if (appliedCoupon && !gift.combineCoupons) {
          dispatch(removeCoupon());
          Toast.show({
            type: "info",
            text1: "Coupon Removed",
            text2: "The free gift offer cannot be combined with coupons.",
          });
        }

        const claimQty = getEligibleGiftQuantity(diamondTotal, gift);
        const giftTitleText = gift.giftTitle
          ? (gift.giftTitle.toLowerCase().startsWith("free") ? gift.giftTitle : `Free ${gift.giftTitle}`)
          : (gift.title && gift.title.toLowerCase().startsWith("free") ? gift.title : `Free ${gift.title || "100 mg gold coin"}`);

        await addToCartApi({
          userId: user?.id,
          sessionId: activeSid,
          product: {
            productId: gift.productId,
            variantId: gift.variantId,
            title: giftTitleText,
            image: gift.image || gift.bannerImage,
            price: 0,
            originalPrice: gift.worthValue,
            comparePrice: gift.worthValue,
            quantity: claimQty,
            variantTitle: "Free Gift",
            inStock: true,
            isFreeGift: true,
            properties: {
              _is_free_gift: "true",
            },
          },
        });

        if (onRefreshCart) await onRefreshCart();
        Toast.show({
          type: "success",
          text1: "Free Gift Claimed!",
          text2: `Free ${gift.title}${claimQty > 1 ? ` (${claimQty})` : ""} added to your cart!`,
        });
      }
    } catch (err) {
      console.error("[FreeGiftReward] handleToggle error:", err);
      Toast.show({
        type: "error",
        text1: "Action Failed",
        text2: err?.message || "Could not update free gift.",
      });
    } finally {
      if (isMountedRef.current) setIsProcessing(false);
    }
  };

  const currentGift = isLocked ? nextGift : displayGift;
  const imageSource = currentGift?.bannerImage || currentGift?.image || COIN_FALLBACK_IMG;

  // Layout on every screen size: image + heading + one-line message on top, the action
  // as a full-width button underneath (Claim / Unlock filled, Remove outlined).
  // Only the locked state keeps its small "Locked" tag on the right.
  const stackAction = !isLocked;
  const messageBreak = " ";

  // Render message
  const renderHighlightedFree = (rawText) => {
    const match = String(rawText || "").match(/^(.*?)(\bFREE\b.*)$/i);
    if (!match) return rawText;
    const lead = match[1].trimEnd();
    return (
      <>
        {lead ? `${lead}${messageBreak}` : ""}
        <Text style={styles.bannerHighlight}>{match[2]}</Text>
      </>
    );
  };

  const renderMessage = () => {
    if (isLocked && nextGift) {
      const remaining = Math.max(0, nextGift.threshold - diamondTotal);
      return (
        <Text style={styles.bannerTextLocked}>
          Add <Text style={styles.bannerHighlight}>₹{remaining.toLocaleString("en-IN")}*</Text> more to unlock a <Text style={styles.bannerHighlight}>FREE {nextGift.title}</Text>.
        </Text>
      );
    }

    if (needsLogin && gift) {
      if (gift.bannerText) {
        return <Text style={styles.bannerText}>{renderHighlightedFree(gift.bannerText)}</Text>;
      }
      return (
        <Text style={styles.bannerText}>
          Unlock to claim a <Text style={styles.bannerHighlight}>FREE {gift.title}</Text>{eligibleQty > 1 ? ` (${eligibleQty})` : ""}.
        </Text>
      );
    }

    if (displayGift) {
      if (displayGift.bannerText) {
        const text = displayGift.bannerText.replace(/\s*worth\s*₹?\s*[\d,]+/gi, "").trim();
        const qtySuffix = eligibleQty > 1 && !text.includes(String(eligibleQty)) ? ` (${eligibleQty})` : "";
        return <Text style={styles.bannerText}>{renderHighlightedFree(text)}{qtySuffix}</Text>;
      }
      return (
        <Text style={styles.bannerText}>
          {`You've unlocked ${eligibleQty > 1 ? `${eligibleQty}x` : "a"}${messageBreak}`}
          <Text style={styles.bannerHighlight}>FREE {displayGift.title}</Text>.
          {nextMilestone?.isMultiplier && (
            <Text> Add <Text style={styles.bannerHighlight}>₹{nextMilestone.remaining.toLocaleString("en-IN")}*</Text> more to get {nextMilestone.targetQuantity}x <Text style={styles.bannerHighlight}>FREE {displayGift.title}</Text>!</Text>
          )}
        </Text>
      );
    }

    return null;
  };

  const claimBtnLayout = stackAction ? styles.claimBtnFull : styles.claimBtnWide;

  const actionButton = isLocked ? (
          <View style={styles.lockedBtn}>
            <Ionicons name="lock-closed" size={12} color="#7A6E68" style={{ marginRight: 3 }} />
            <Text style={styles.lockedBtnText}>Locked</Text>
          </View>
        ) : needsLogin ? (
          <TouchableOpacity
            style={[styles.claimBtn, claimBtnLayout]}
            onPress={handleToggle}
            activeOpacity={0.8}
            disabled={isProcessing}
            accessibilityRole="button"
            accessibilityLabel="Unlock free gift"
          >
            {isProcessing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="lock-closed-outline" size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.claimBtnText}>Unlock gift</Text>
              </>
            )}
          </TouchableOpacity>
        ) : isApplied ? (
          <TouchableOpacity
            style={[styles.removeBtn, styles.claimBtnFull]}
            onPress={handleToggle}
            activeOpacity={0.8}
            disabled={isProcessing}
            accessibilityRole="button"
            accessibilityLabel="Remove free gift"
          >
            {isProcessing ? (
              <ActivityIndicator size="small" color="#8C5A4C" />
            ) : (
              <>
                <Ionicons name="close-circle-outline" size={16} color="#8C5A4C" style={{ marginRight: 6 }} />
                <Text style={styles.removeBtnText}>Remove gift</Text>
              </>
            )}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.claimBtn, claimBtnLayout]}
            onPress={handleToggle}
            activeOpacity={0.8}
            disabled={isProcessing}
            accessibilityRole="button"
            accessibilityLabel="Claim free gift"
          >
            {isProcessing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="gift-outline" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.claimBtnText}>Claim gift</Text>
              </>
            )}
          </TouchableOpacity>
        );

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={["#FFFFFF", "#FFFFFF"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.gradientRow}
      >
        <View style={styles.infoRow}>
          {/* Left Coin/Gift Image */}
          <View style={styles.imageWrapper}>
            <Image
              source={{ uri: imageSource }}
              style={[styles.coinImage, isLocked && styles.coinImageLocked]}
              contentFit="contain"
            />
          </View>

          {/* Center Text: heading + message */}
          <View style={styles.textWrapper}>
            <Text style={styles.bannerHeading} numberOfLines={1}>
              {isLocked ? "Free gift" : isApplied ? "Free gift added" : "Free gift unlocked"}
            </Text>
            {renderMessage()}
          </View>

          {/* Locked tag stays on the right */}
          {!stackAction && actionButton}
        </View>

        {/* Claim / Unlock / Remove: full width under the message */}
        {stackAction && actionButton}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginTop: 0,
    marginBottom: 12,
    overflow: "hidden",
  },
  divider: {
    height: 1,
    backgroundColor: "#EFE8E4",
    marginHorizontal: 16,
  },
  gradientRow: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 12,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  imageWrapper: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#F5EEEB",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  coinImage: {
    width: 34,
    height: 34,
  },
  coinImageLocked: {
    opacity: 0.5,
  },
  textWrapper: {
    flex: 1,
    justifyContent: "center",
    gap: 2,
  },
  microLabel: {
    ...CART_TYPE.micro,
    letterSpacing: 0.6,
  },
  // One brown family for the whole block: brand heading, warm grey message,
  // #8C5A4C for the gift name + button, and a tile tinted from the same brown.
  bannerHeading: {
    ...CART_TYPE.heading,
    color: CART_INK.brand,
  },
  // Message sits under the heading, so it uses the quieter body style;
  // the gift name keeps its brand highlight.
  bannerText: {
    ...CART_TYPE.body,
  },
  bannerTextLocked: {
    ...CART_TYPE.body,
  },
  bannerHighlight: {
    fontWeight: "600",
    color: CART_INK.link,
  },
  claimBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: CART_INK.link,
    paddingHorizontal: 14,
    minHeight: 34,
    borderRadius: 10,
  },
  claimBtnWide: {
    minWidth: 112,
    minHeight: 42,
    paddingHorizontal: 16,
    borderRadius: 12,
    flexShrink: 0,
  },
  claimBtnFull: {
    alignSelf: "stretch",
    minHeight: 44,
    borderRadius: 12,
  },
  claimBtnText: {
    ...CART_TYPE.buttonCaps,
  },
  removeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#8C5A4C",
    paddingHorizontal: 12,
    minHeight: 34,
    borderRadius: 10,
  },
  removeBtnText: {
    ...CART_TYPE.buttonCaps,
    color: CART_INK.link,
  },
  lockedBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F2ECE7",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    minWidth: 78,
  },
  lockedBtnText: {
    ...CART_TYPE.buttonSmall,
    color: CART_INK.tertiary,
  },
});
