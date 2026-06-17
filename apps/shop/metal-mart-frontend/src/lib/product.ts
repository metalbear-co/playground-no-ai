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

/** Coerce API image_urls (array, JSON string, or legacy) into a string[]. */
export function normalizeImageUrls(image_urls: unknown): string[] {
  if (Array.isArray(image_urls)) {
    return image_urls.filter(
      (url): url is string =>
        typeof url === "string" &&
        url.length > 0 &&
        url !== "[" &&
        url !== "[]"
    );
  }

  if (typeof image_urls === "string") {
    const trimmed = image_urls.trim();
    if (!trimmed || trimmed === "[]") return [];
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (url): url is string => typeof url === "string" && url.length > 0
        );
      }
    } catch {
      return [trimmed];
    }
  }

  return [];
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
