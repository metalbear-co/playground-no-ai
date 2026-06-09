/** Product from inventory API. image_urls preferred; image_url for legacy. */
export type Product = {
  id: number;
  name: string;
  description: string | null;
  price_cents: number;
  stock: number;
  image_url?: string | null;
  /** JSONB from inventory; may arrive as a JSON string if double-encoded in the DB. */
  image_urls?: string[] | string | null;
  is_new?: boolean;
};

function parseJsonArrayString(value: string): string[] | null {
  const trimmed = value.trim();
  if (!trimmed.startsWith("[")) return null;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((item): item is string => typeof item === "string" && item.length > 0);
  } catch {
    return null;
  }
}

/** Normalize image_urls from API/DB (array, JSON string, or legacy single-element wrap). */
export function normalizeImageUrls(
  urls: string[] | string | null | undefined
): string[] {
  if (urls == null) return [];

  if (typeof urls === "string") {
    return parseJsonArrayString(urls) ?? (urls.length > 0 ? [urls] : []);
  }

  if (urls.length === 0) return [];

  if (urls.length === 1) {
    const unwrapped = parseJsonArrayString(urls[0]);
    if (unwrapped) return unwrapped;
  }

  return urls.filter((url) => typeof url === "string" && url.length > 0);
}

/** Primary image for thumbnails (first in array, or legacy image_url). */
export function getPrimaryImageUrl(product: Product): string | null {
  const urls = normalizeImageUrls(product.image_urls);
  if (urls.length > 0) return urls[0];
  return product.image_url ?? null;
}

/** All image URLs for product (front, back, etc.). */
export function getImageUrls(product: Product): string[] {
  const urls = normalizeImageUrls(product.image_urls);
  if (urls.length > 0) return urls;
  const single = product.image_url;
  return single ? [single] : [];
}
