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

/** Team Work tee — canonical Cloudinary public IDs (front, back). */
export const TEAM_WORK_TEE_IMAGE_URLS = [
  "team_work_makes_the_Dream_Work_-_Front_w5qdnb",
  "team_work_makes_the_Dream_Work_-_Back_onanux",
] as const;

/** Normalize image_urls from API (array, JSON string, or legacy shapes). */
export function normalizeImageUrls(imageUrls: Product["image_urls"]): string[] {
  if (!imageUrls) return [];

  if (Array.isArray(imageUrls)) {
    return imageUrls.filter((url): url is string => typeof url === "string" && url.length > 0);
  }

  if (typeof imageUrls === "string") {
    const trimmed = imageUrls.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.filter((url): url is string => typeof url === "string" && url.length > 0);
        }
      } catch {
        return [];
      }
    }
    return [trimmed];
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
