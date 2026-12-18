import { Linking, Platform } from "react-native";
import Toast from "react-native-toast-message";

export const WHATSAPP_PHONE = "+917304464910";
export const WEBSITE_BASE_URL = "https://www.lucirajewelry.com";

export const DEFAULT_WHATSAPP_MESSAGE = "Hi, I want to get more information about Lucira";

let pageContext = null;

/** Stores active route context (product or collection) for global WhatsApp CTAs. */
export function setWhatsAppPageContext(nextContext) {
  pageContext = nextContext || null;
}

export function clearWhatsAppPageContext() {
  pageContext = null;
}

export function getWhatsAppPageContext() {
  return pageContext;
}

export function buildProductWebUrl(handleOrSlug) {
  if (!handleOrSlug) return "";
  return `${WEBSITE_BASE_URL}/products/${handleOrSlug}`;
}

export function getWhatsAppUrl(message = DEFAULT_WHATSAPP_MESSAGE) {
  return `https://api.whatsapp.com/send/?phone=${WHATSAPP_PHONE}&text=${encodeURIComponent(message)}&type=phone_number&app_absent=0`;
}

export function getNativeWhatsAppUrl(message = DEFAULT_WHATSAPP_MESSAGE) {
  return `whatsapp://send?phone=${WHATSAPP_PHONE}&text=${encodeURIComponent(message)}`;
}

/**
 * Opens WhatsApp with the official concierge number (+917304464910) and message,
 * falling back to the HTTPS WhatsApp link when the native app scheme is unavailable.
 */
export async function openWhatsApp(message = DEFAULT_WHATSAPP_MESSAGE) {
  const webUrl = getWhatsAppUrl(message);
  if (Platform.OS === "web") {
    try {
      await Linking.openURL(webUrl);
      return true;
    } catch (_err) {
      return false;
    }
  }

  const nativeUrl = getNativeWhatsAppUrl(message);
  try {
    const canOpenNative = await Linking.canOpenURL(nativeUrl).catch(() => false);
    if (canOpenNative) {
      await Linking.openURL(nativeUrl);
      return true;
    }
    await Linking.openURL(webUrl);
    return true;
  } catch (_err) {
    try {
      await Linking.openURL(webUrl);
      return true;
    } catch (_fallbackErr) {
      Toast.show({
        type: "error",
        text1: "Could not open WhatsApp",
        text2: "Please make sure you have a browser or WhatsApp installed.",
      });
      return false;
    }
  }
}

