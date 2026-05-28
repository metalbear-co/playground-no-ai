import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatProductRow, normalizeImageUrls } from "./normalizeImageUrls.js";

describe("normalizeImageUrls", () => {
  it("returns a valid string array unchanged", () => {
    assert.deepEqual(
      normalizeImageUrls({
        image_urls: ["front_id", "back_id"],
      }),
      ["front_id", "back_id"]
    );
  });

  it("wraps a scalar JSON string public ID in an array", () => {
    assert.deepEqual(
      normalizeImageUrls({
        image_urls: "team_work_makes_the_Dream_work_ljp4we",
      }),
      ["team_work_makes_the_Dream_work_ljp4we"]
    );
  });

  it("parses a JSON array stored as a string", () => {
    assert.deepEqual(
      normalizeImageUrls({
        image_urls: '["front_w5qdnb", "back_onanux"]',
      }),
      ["front_w5qdnb", "back_onanux"]
    );
  });

  it("falls back to legacy image_url when image_urls is empty", () => {
    assert.deepEqual(
      normalizeImageUrls({
        image_url: "legacy_cloudinary_id",
        image_urls: [],
      }),
      ["legacy_cloudinary_id"]
    );
  });

  it("falls back to image_url when image_urls is null", () => {
    assert.deepEqual(
      normalizeImageUrls({
        image_url: "https://example.com/photo.jpg",
        image_urls: null,
      }),
      ["https://example.com/photo.jpg"]
    );
  });

  it("returns empty array when no images are present", () => {
    assert.deepEqual(normalizeImageUrls({ image_urls: [], image_url: null }), []);
  });

  it("skips non-string array entries", () => {
    assert.deepEqual(
      normalizeImageUrls({
        image_urls: [null, 42, "valid_id", ""],
      }),
      ["valid_id"]
    );
  });
});

describe("formatProductRow", () => {
  it("sets image_url to the first normalized URL", () => {
    const row = formatProductRow({
      id: 1,
      name: "Sticker",
      image_urls: "single_public_id",
      image_url: "stale_legacy",
    });
    assert.deepEqual(row.image_urls, ["single_public_id"]);
    assert.equal(row.image_url, "single_public_id");
  });
});
