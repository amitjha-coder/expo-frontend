/*
 * Hero-banner text resolution:
 * 1. Prefer fields entered in db.lucirajewelry.com -> App Homepage -> Hero Slider:
 *    - `title` (if present) + `subtitle` / `description`
 *    - `subtitle` + `description` -> heading = `subtitle`, subheading = `description`
 *      (keeps `name` available as an internal label like "diamond-jewelry")
 *    - single `subtitle` or `description` -> heading = `name`, subheading = `subtitle`/`description`
 * 2. Fallback to website hero banners (Dashboard -> Hero Banners) for video slides
 *    when the app CMS slide has no `title`, `subtitle`, or `description`.
 */
const HERO_BANNERS_URL = "https://webuat.lucirajewelry.com/api/settings/hero-banners";

let cache = null;

/** Website hero banners (cached for the app session; [] on failure, never cached). */
export async function fetchWebsiteHeroBanners() {
  if (cache) return cache;
  try {
    const res = await fetch(HERO_BANNERS_URL);
    if (!res.ok) return [];
    const data = await res.json();
    const list = Array.isArray(data?.banners) ? data.banners : [];
    cache = list;
    return list;
  } catch (_e) {
    return [];
  }
}

const clean = (v) => (typeof v === "string" ? v.trim() : "");

/** Media file name without query string, e.g. "engagement-rings-mobile.jpg". */
const mediaKey = (url) => {
  const path = clean(url).split(/[?#]/)[0];
  return path ? path.slice(path.lastIndexOf("/") + 1).toLowerCase() : "";
};

/** Link handle: "/collections/diamond-jewelry" and "category/diamond-jewelry" -> "diamond-jewelry". */
const linkKey = (url) =>
  clean(url)
    .split(/[?#]/)[0]
    .replace(/^https?:\/\/[^/]+/i, "")
    .replace(/^\/+|\/+$/g, "")
    .replace(/^(collections|category)\//i, "")
    .toLowerCase();

/** Same check HeroSlider.jsx uses to decide an app slide is a video. */
const isAppVideoSlide = (s) => {
  const video = clean(s?.video);
  const image = clean(s?.image);
  return (
    Boolean(video) ||
    /\.(mp4|webm|mov|m4v|m3u8)(\?.*)?$/i.test(image) ||
    image.includes("/videos/")
  );
};

/** Same check the website uses to decide a banner is a video. */
const isWebsiteVideo = (b) =>
  b?.type === "video" ||
  Boolean(b?.desktopVideo && !b?.desktopImage) ||
  (typeof b?.desktopImage === "string" &&
    (b.desktopImage.endsWith(".mp4") ||
      b.desktopImage.endsWith(".webm") ||
      b.desktopImage.includes("/video/")));

const textOf = (b) => ({ title: clean(b?.title), subtitle: clean(b?.subtitle) });
const hasText = (t) => Boolean(t.title || t.subtitle);

/** Resolve title/subtitle configured directly on the app CMS slide from db.lucirajewelry.com. */
function dashboardTextOf(slide) {
  const title = clean(slide?.title);
  const name = clean(slide?.name);
  const subtitle = clean(slide?.subtitle);
  const description = clean(slide?.description);

  if (title) {
    return { title, subtitle: subtitle || description };
  }
  if (subtitle && description) {
    return { title: subtitle, subtitle: description };
  }
  if (subtitle || description) {
    const sub = subtitle || description;
    return name ? { title: name, subtitle: sub } : { title: sub, subtitle: "" };
  }
  return { title: "", subtitle: "" };
}

/**
 * Heading and subtitle for an app hero slide.
 * Dashboard CMS fields (`title`/`subtitle`/`description`) take precedence; otherwise
 * falls back to the matching website video banner.
 * @returns {{title: string, subtitle: string} | null}
 */
export function heroSlideText(slide, banners) {
  const own = dashboardTextOf(slide);
  if (hasText(own)) return own;
  if (!Array.isArray(banners) || banners.length === 0) return null;

  const slideMedia = [slide?.video, slide?.image].map(mediaKey).filter(Boolean);
  const byMedia = banners.find((b) =>
    [b.mobileVideo, b.mobileImage, b.desktopVideo, b.desktopImage]
      .map(mediaKey)
      .some((k) => k && slideMedia.includes(k))
  );

  const slideLink = linkKey(slide?.href || slide?.link || slide?.url);
  const byLink = slideLink
    ? banners.filter((b) => linkKey(b.url) === slideLink)
    : [];

  const match =
    byMedia ||
    byLink.find((b) => isWebsiteVideo(b) && hasText(textOf(b))) ||
    byLink[0] ||
    (isAppVideoSlide(slide)
      ? banners.find((b) => isWebsiteVideo(b) && hasText(textOf(b)))
      : null);
  if (!match || !isWebsiteVideo(match)) return null;

  const text = textOf(match);
  return hasText(text) ? text : null;
}
