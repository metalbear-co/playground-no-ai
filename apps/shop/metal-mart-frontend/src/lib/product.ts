/** Product from inventory API. image_urls preferred; image_url for legacy. */
export type Product = {
  id: number;
  name: string;
  description: string | null;
  price_cents: number;
  stock: number;
  image_url?: string | null;
  image_urls?: string[] | string | null;
  is_new?: boolean;
};

/** Normalize image_urls from API (array, JSON string, or legacy image_url). */
export function normalizeImageUrls(
  imageUrls: string[] | string | null | undefined,
  legacyImageUrl?: string | null
): string[] {
  if (Array.isArray(imageUrls)) {
    return imageUrls.map((url) => url.trim()).filter(Boolean);
  }
  if (typeof imageUrls === "string") {
    const trimmed = imageUrls.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((url) => String(url).trim()).filter(Boolean);
        }
      } catch {
        // fall through to single-value handling
      }
    }
    if (trimmed) return [trimmed];
  }
  const legacy = legacyImageUrl?.trim();
  return legacy ? [legacy] : [];
}

/** Primary image for thumbnails (first in array, or legacy image_url). */
export function getPrimaryImageUrl(product: Product): string | null {
  const urls = normalizeImageUrls(product.image_urls, product.image_url);
  return urls[0] ?? null;
}

/** All image URLs for product (front, back, etc.). */
export function getImageUrls(product: Product): string[] {
  return normalizeImageUrls(product.image_urls, product.image_url);
}
