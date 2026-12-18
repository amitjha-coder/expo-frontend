// Small pieces (rings, earrings, nosepins…) sit tiny in the middle of their square studio
// photos, so product cards zoom those photos in. Same rule as the website's ProductCard on
// mobile: zoom when a word of the product handle is one of these keywords.
const ZOOM_KEYWORDS = new Set(["rings", "ring", "earrings", "earring", "nosepin", "nose", "band", "bali", "stud"]);

export const PRODUCT_IMAGE_ZOOM = 1.3;

// Product tiles are white with this layer on top of the photo. 5/255 black turns white
// (255) into exactly #FAFAFA (250), which is what the website's multiply blend onto a
// #FAFAFA tile does to every pixel. Unlike mixBlendMode it is a plain view, so it renders
// the same on iOS, Android and web.
export const PRODUCT_TILE_TONE = "rgba(0, 0, 0, 0.0196)";

export function shouldZoomProductImage(handle) {
  if (!handle) return false;
  return String(handle).toLowerCase().split("-").some((word) => ZOOM_KEYWORDS.has(word));
}

// Style to spread onto the product <Image>: scales it inside its (overflow: hidden) tile.
export function productImageZoomStyle(handle) {
  return shouldZoomProductImage(handle) ? { transform: [{ scale: PRODUCT_IMAGE_ZOOM }] } : null;
}
