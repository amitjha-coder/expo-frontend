import { Platform } from "react-native";
import * as Sharing from "expo-sharing";
import { API_BASE_URL } from "./api";

const sanitizeFilename = (name) =>
  String(name || "invoice")
    .replace(/[^A-Za-z0-9._-]/g, "_")
    .replace(/_+/g, "_");

/**
 * Downloads the OrnaVerse invoice PDF ("New Invoice Format") for a customer order.
 * - On Web: triggers a direct browser file download.
 * - On Android/iOS: downloads to cache and opens the native share/save/PDF viewer sheet.
 */
export async function downloadOrderInvoicePdf({ orderId, orderNumber, documentNo, token }) {
  const numericId = String(orderId || "").split("/").pop().trim();
  if (!numericId) throw new Error("Invalid order ID");
  if (!token) throw new Error("Please sign in to download your invoice.");

  const url = `${API_BASE_URL}/api/customer/orders/${encodeURIComponent(numericId)}/invoice`;
  const fallbackName = `Lucira-Invoice-${sanitizeFilename(documentNo || orderNumber || numericId)}.pdf`;

  if (Platform.OS === "web") {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody?.error || `Could not download the invoice (HTTP ${res.status})`);
    }
    const disposition = res.headers.get("Content-Disposition") || "";
    const filename =
      disposition.match(/filename="?([^";]+)"?/i)?.[1] || fallbackName;
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    return { filename };
  }

  // Native iOS & Android
  const FileSystem = require("expo-file-system/legacy");
  const baseDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
  if (!baseDir) {
    throw new Error("Local storage is unavailable on this device.");
  }

  const destUri = `${baseDir}${fallbackName}`;
  const result = await FileSystem.downloadAsync(url, destUri, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (result.status !== 200) {
    let message = `Could not download the invoice (HTTP ${result.status})`;
    try {
      const raw = await FileSystem.readAsStringAsync(result.uri);
      const parsed = JSON.parse(raw);
      if (parsed?.error) message = parsed.error;
    } catch (_e) {
      // non-JSON error body
    }
    try {
      await FileSystem.deleteAsync(result.uri, { idempotent: true });
    } catch (_e) {}
    throw new Error(message);
  }

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error("Sharing/opening PDF files is not available on this device.");
  }

  await Sharing.shareAsync(result.uri, {
    mimeType: "application/pdf",
    dialogTitle: fallbackName,
    UTI: "com.adobe.pdf",
  });

  return { uri: result.uri, filename: fallbackName };
}
