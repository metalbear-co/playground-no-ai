/** Raw product row fields from Postgres before API serialization. */
export type ProductImageFields = {
  image_url?: string | null;
  image_urls?: unknown;
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/** Parse a string that may be a JSON array of image IDs/URLs. */
function parseJsonArrayString(value: string): string[] | null {
  const trimmed = value.trim();
  if (!trimmed.startsWith("[")) return null;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return stringsFromArray(parsed);
    }
  } catch {
    // not JSON
  }
  return null;
}

function stringsFromArray(value: unknown[]): string[] {
  const urls: string[] = [];
  for (const entry of value) {
    if (isNonEmptyString(entry)) {
      const trimmed = entry.trim();
      const nested = parseJsonArrayString(trimmed);
      if (nested && nested.length > 0) {
        urls.push(...nested);
      } else {
        urls.push(trimmed);
      }
    }
  }
  return urls;
}

/**
 * Coerce `image_urls` / legacy `image_url` into a string array for the shop UI.
 * Handles malformed JSONB (scalar string, JSON string of an array, single-element
 * wrapper arrays, empty values).
 */
export function normalizeImageUrls(fields: ProductImageFields): string[] {
  const { image_url, image_urls } = fields;

  if (Array.isArray(image_urls)) {
    const fromArray = stringsFromArray(image_urls);
    if (fromArray.length > 0) return fromArray;
  } else if (isNonEmptyString(image_urls)) {
    const fromString = parseJsonArrayString(image_urls);
    if (fromString && fromString.length > 0) return fromString;
    return [image_urls.trim()];
  }

  if (isNonEmptyString(image_url)) {
    const fromLegacy = parseJsonArrayString(image_url);
    if (fromLegacy && fromLegacy.length > 0) return fromLegacy;
    return [image_url.trim()];
  }

  return [];
}

/** Shape product rows returned by GET /products endpoints. */
export function formatProductRow<T extends ProductImageFields>(
  row: T
): T & { image_urls: string[]; image_url: string | null } {
  const image_urls = normalizeImageUrls(row);
  const image_url = image_urls[0] ?? null;
  return { ...row, image_urls, image_url };
}
