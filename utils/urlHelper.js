/**
 * Normalizes notification and deep link URLs to match internal Expo Router route conventions.
 * 
 * Examples:
 * - "/products/ring-123" -> "/products/ring-123"
 * - "products/ring-123"  -> "/products/ring-123"
 * - "/product/ring-123"   -> "/products/ring-123"
 * - "https://lucirajewelry.com/products/ring-123" -> "/products/ring-123"
 * - "category/rings"     -> "/category/rings"
 * - "lucira://products/ring-123" -> "/products/ring-123" (app scheme)
 * - "https://lucirajewelry.com/collections/rings" -> "/category/rings"
 * - "/collections/rings/products/ring-123" -> "/products/ring-123"
 * - "https://google.com"  -> "https://google.com" (External web link)
 */
export function normalizeAppUrl(url) {
  if (!url || typeof url !== 'string') return null;
  let cleanUrl = url.trim();
  if (!cleanUrl) return null;

  // 0. App scheme links (lucira://products/x, lucira:///products/x) -> route path
  if (/^lucira:/i.test(cleanUrl)) {
    cleanUrl = cleanUrl.replace(/^lucira:\/*/i, "");
    if (!cleanUrl) return "/";
  }

  // 1. Handle absolute web URLs
  if (cleanUrl.startsWith("http://") || cleanUrl.startsWith("https://")) {
    try {
      const parsed = new URL(cleanUrl);
      if (parsed.hostname.includes("lucira")) {
        cleanUrl = parsed.pathname + (parsed.search || "");
      } else {
        return cleanUrl; // External web link, opened in browser
      }
    } catch (e) {
      return cleanUrl;
    }
  }

  // 2. Ensure leading slash for internal Expo Router paths
  if (!cleanUrl.startsWith("/")) {
    cleanUrl = "/" + cleanUrl;
  }

  // 3. Auto-correct singular /product/ to plural /products/
  if (cleanUrl.startsWith("/product/")) {
    cleanUrl = cleanUrl.replace("/product/", "/products/");
  }

  // 4. Auto-correct plural /categories/ to singular /category/
  if (cleanUrl.startsWith("/categories/")) {
    cleanUrl = cleanUrl.replace("/categories/", "/category/");
  }

  // 5. Website collection links. The app's category screen loads by the same
  //    collection handle, so /collections/<handle> -> /category/<handle>.
  //    Shopify-style /collections/<handle>/products/<product> -> /products/<product>.
  if (cleanUrl.startsWith("/collections/")) {
    const nested = cleanUrl.match(/^\/collections\/[^/?#]+\/products\/(.+)$/);
    cleanUrl = nested
      ? "/products/" + nested[1]
      : cleanUrl.replace("/collections/", "/category/");
  }

  return cleanUrl;
}
