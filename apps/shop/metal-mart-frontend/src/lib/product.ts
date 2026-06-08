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

function parseJsonArrayString(value: string): string[] | null {
  const trimmed = value.trim();
  if (!trimmed.startsWith("[")) return null;

  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return stringsFromArray(parsed);
    }
  } catch {
    // Not JSON; treat it as a normal image ID/URL below.
  }

  return null;
}

function stringsFromArray(value: unknown[]): string[] {
  const urls: string[] = [];

  for (const entry of value) {
    if (!isNonEmptyString(entry)) continue;

    const trimmed = entry.trim();
    const nested = parseJsonArrayString(trimmed);
    if (nested && nested.length > 0) {
      urls.push(...nested);
    } else {
      urls.push(trimmed);
    }
  }

  return urls;
}

/** Coerce API image fields into a string array (handles legacy malformed shapes). */
export function normalizeImageUrls(product: Pick<Product, "image_url" | "image_urls">): string[] {
  const { image_url, image_urls } = product;

  if (Array.isArray(image_urls)) {
    const urls = stringsFromArray(image_urls);
    if (urls.length > 0) return urls;
  } else if (isNonEmptyString(image_urls)) {
    const parsed = parseJsonArrayString(image_urls);
    if (parsed && parsed.length > 0) return parsed;
    return [image_urls.trim()];
  }

  if (isNonEmptyString(image_url)) {
    const parsed = parseJsonArrayString(image_url);
    if (parsed && parsed.length > 0) return parsed;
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
