import assert from "node:assert/strict";
import test from "node:test";
import {
  getImageUrls,
  getPrimaryImageUrl,
  normalizeImageUrls,
  TEAM_WORK_TEE_IMAGE_URLS,
} from "./product.ts";

test("normalizeImageUrls handles arrays", () => {
  assert.deepEqual(normalizeImageUrls(["a", "b"]), ["a", "b"]);
});

test("normalizeImageUrls handles JSON strings (legacy bad DB rows)", () => {
  const raw = JSON.stringify([...TEAM_WORK_TEE_IMAGE_URLS]);
  assert.deepEqual(normalizeImageUrls(raw), [...TEAM_WORK_TEE_IMAGE_URLS]);
});

test("getPrimaryImageUrl uses legacy image_url when image_urls is empty", () => {
  const url = getPrimaryImageUrl({
    id: 1,
    name: "Sticker",
    description: null,
    price_cents: 499,
    stock: 1,
    image_url: "team_work_makes_the_Dream_work_ljp4we",
    image_urls: [],
  });
  assert.equal(url, "team_work_makes_the_Dream_work_ljp4we");
});

test("getPrimaryImageUrl does not return '[' for stringified image_urls", () => {
  const url = getPrimaryImageUrl({
    id: 2,
    name: "Tee",
    description: null,
    price_cents: 2499,
    stock: 1,
    image_urls: JSON.stringify([...TEAM_WORK_TEE_IMAGE_URLS]),
  });
  assert.equal(url, TEAM_WORK_TEE_IMAGE_URLS[0]);
});

test("getImageUrls returns front and back for product 2", () => {
  assert.deepEqual(
    getImageUrls({
      id: 2,
      name: "Tee",
      description: null,
      price_cents: 2499,
      stock: 1,
      image_urls: [...TEAM_WORK_TEE_IMAGE_URLS],
    }),
    [...TEAM_WORK_TEE_IMAGE_URLS]
  );
});
