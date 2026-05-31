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

/** Coerce API image fields into a string array (handles legacy malformed shapes). */
export function normalizeImageUrls(product: Pick<Product, "image_url" | "image_urls">): string[] {
  const { image_url, image_urls } = product;

  if (Array.isArray(image_urls)) {
    const urls: string[] = [];
    for (const entry of image_urls) {
      if (!isNonEmptyString(entry)) continue;
      const trimmed = entry.trim();
      if (trimmed.startsWith("[")) {
        try {
          const parsed: unknown = JSON.parse(trimmed);
          if (Array.isArray(parsed)) {
            for (const nested of parsed) {
              if (isNonEmptyString(nested)) urls.push(nested.trim());
            }
            continue;
          }
        } catch {
          // fall through
        }
      }
      urls.push(trimmed);
    }
    if (urls.length > 0) return urls;
  } else if (isNonEmptyString(image_urls)) {
    const trimmed = image_urls.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          const urls = parsed.filter(isNonEmptyString).map((s) => s.trim());
          if (urls.length > 0) return urls;
        }
      } catch {
        // fall through
      }
    }
    return [trimmed];
  }

  if (isNonEmptyString(image_url)) {
    return [image_url.trim()];
  }

  return [];
}

/** Primary image for thumbnails (first in array, or legacy image_url). */
export function getPrimaryImageUrl(product: Product): string | null {
  const urls = normalizeImageUrls(product);
  return urls[0] ?? null;
}

/** All image URLs for product (front, back, etc.). */
export function getImageUrls(product: Product): string[] {
  return normalizeImageUrls(product);
}
