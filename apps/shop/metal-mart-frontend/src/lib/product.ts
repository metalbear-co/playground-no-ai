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

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/** Normalize image_urls from API (array, JSON string, or legacy image_url). */
export function getImageUrls(product: Product): string[] {
  const raw = product.image_urls;

  if (Array.isArray(raw)) {
    const urls = raw.filter(isNonEmptyString).map((url) => url.trim());
    if (urls.length > 0) return urls;
  } else if (isNonEmptyString(raw)) {
    const trimmed = raw.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          const urls = parsed.filter(isNonEmptyString).map((url) => url.trim());
          if (urls.length > 0) return urls;
        }
      } catch {
        // fall through to single URL
      }
    }
    return [trimmed];
  }

  const single = product.image_url?.trim();
  return single ? [single] : [];
}

/** Primary image for thumbnails (first in array, or legacy image_url). */
export function getPrimaryImageUrl(product: Product): string | null {
  const urls = getImageUrls(product);
  return urls[0] ?? null;
}
