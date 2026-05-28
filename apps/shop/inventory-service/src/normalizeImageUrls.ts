/** Raw product row fields from Postgres before API serialization. */
export type ProductImageFields = {
  image_url?: string | null;
  image_urls?: unknown;
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function stringsFromArray(value: unknown[]): string[] {
  const urls: string[] = [];
  for (const entry of value) {
    if (isNonEmptyString(entry)) {
      urls.push(entry.trim());
    }
  }
  return urls;
}

/**
 * Coerce `image_urls` / legacy `image_url` into a string array for the shop UI.
 * Handles malformed JSONB (scalar string, JSON string of an array, empty values).
 */
export function normalizeImageUrls(fields: ProductImageFields): string[] {
  const { image_url, image_urls } = fields;

  if (Array.isArray(image_urls)) {
    const fromArray = stringsFromArray(image_urls);
    if (fromArray.length > 0) return fromArray;
  } else if (isNonEmptyString(image_urls)) {
    const trimmed = image_urls.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          const fromParsed = stringsFromArray(parsed);
          if (fromParsed.length > 0) return fromParsed;
        }
      } catch {
        // fall through to treat as a single public ID / URL
      }
    }
    return [trimmed];
  }

  if (isNonEmptyString(image_url)) {
    return [image_url.trim()];
  }

  return [];
}

/** Shape product rows returned by GET /products endpoints. */
export function formatProductRow<T extends ProductImageFields>(row: T): T & { image_urls: string[]; image_url: string | null } {
  const image_urls = normalizeImageUrls(row);
  const image_url = image_urls[0] ?? null;
  return { ...row, image_urls, image_url };
}
