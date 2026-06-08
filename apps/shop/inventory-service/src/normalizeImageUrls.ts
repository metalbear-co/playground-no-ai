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

/**
 * Coerce image_urls / legacy image_url into a string array for the shop UI.
 * Handles malformed JSONB values such as JSON array text and wrapper arrays.
 */
export function normalizeImageUrls(fields: ProductImageFields): string[] {
  const { image_url, image_urls } = fields;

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

/** Shape product rows returned by GET /products endpoints. */
export function formatProductRow<T extends ProductImageFields>(
  row: T
): T & { image_urls: string[]; image_url: string | null } {
  const image_urls = normalizeImageUrls(row);
  const image_url = image_urls[0] ?? null;

  return { ...row, image_urls, image_url };
}
