import express from "express";
import rateLimit from "express-rate-limit";
import { Pool } from "pg";

const app = express();
const port = parseInt(process.env.PORT || "80", 10);

let dbUrl = process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/inventory";
// mirrord branch DB URLs may omit the database name — ensure we connect to "inventory"
if (dbUrl && !/:\d+\/.+$/.test(dbUrl)) {
  dbUrl += "/inventory";
}

const pool = new Pool({ connectionString: dbUrl });

/** Canonical Cloudinary public IDs for the swag catalog (id -> image_urls). */
const CATALOG_IMAGE_URLS: Record<number, string[]> = {
  1: ["team_work_makes_the_Dream_work_ljp4we"],
  2: [
    "team_work_makes_the_dream_work_-_front_w5qdnb",
    "team_work_makes_the_dream_work_-_back_onanux",
  ],
  3: ["Mind_the_Gap_pkyuc6"],
  4: ["Mind_the_gap_-_Front_anazkh", "Mind_the_gap_-_Back_oh9jyf"],
  5: ["Increase_velocity_mfsov2"],
  6: ["Increase_Velocity_-_Front_c2dgw6", "Increase_Velocity_-_Back_ywhxi6"],
  7: ["Cloudboat_Willie_-_Front_wpgqi2", "Cloudboat_Willie_-_Back_z05dna"],
  8: ["A_mirrord_is_born_-_Front_xy8l8p", "A_mirrord_is_born_-_Back_bytwh2"],
};

function normalizeImageUrls(
  imageUrls: unknown,
  legacyImageUrl?: string | null
): string[] {
  if (Array.isArray(imageUrls)) {
    return imageUrls.map((url) => String(url).trim()).filter(Boolean);
  }
  if (typeof imageUrls === "string") {
    const trimmed = imageUrls.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((url) => String(url).trim()).filter(Boolean);
        }
      } catch {
        // fall through
      }
    }
    if (trimmed) return [trimmed];
  }
  const legacy = legacyImageUrl?.trim();
  return legacy ? [legacy] : [];
}

function formatProduct(row: Record<string, unknown>) {
  const image_urls = normalizeImageUrls(row.image_urls, row.image_url as string | null);
  return { ...row, image_urls };
}

async function initDb() {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS products (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        price_cents INTEGER NOT NULL,
        stock INTEGER NOT NULL DEFAULT 0,
        image_url VARCHAR(512),
        image_urls JSONB DEFAULT '[]'::jsonb,
        is_new BOOLEAN DEFAULT false,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    try {
      await client.query("ALTER TABLE products ADD COLUMN image_url VARCHAR(512)");
    } catch (err: unknown) {
      if ((err as { code?: string }).code !== "42701") throw err;
    }
    try {
      await client.query("ALTER TABLE products ADD COLUMN image_urls JSONB DEFAULT '[]'::jsonb");
    } catch (err: unknown) {
      if ((err as { code?: string }).code !== "42701") throw err;
    }
    try {
      await client.query("ALTER TABLE products ADD COLUMN is_new BOOLEAN DEFAULT false");
    } catch (err: unknown) {
      if ((err as { code?: string }).code !== "42701") throw err;
    }
    // Mark first two products as "new" for existing DBs
    await client.query("UPDATE products SET is_new = true WHERE id IN (1, 2)");
    // Migrate image_url to image_urls for existing rows
    await client.query(`
      UPDATE products SET image_urls = jsonb_build_array(image_url)
      WHERE (image_urls IS NULL OR image_urls = '[]'::jsonb) AND image_url IS NOT NULL
    `);
    // Repair catalog rows that are missing images (e.g. legacy id=2 "MetalBear Hoodie" rows).
    for (const [id, urls] of Object.entries(CATALOG_IMAGE_URLS)) {
      await client.query(
        `UPDATE products
         SET image_urls = $1::jsonb
         WHERE id = $2
           AND (
             image_urls IS NULL
             OR image_urls = '[]'::jsonb
             OR jsonb_typeof(image_urls) = 'string'
             OR NOT EXISTS (
               SELECT 1
               FROM jsonb_array_elements_text(image_urls) AS url(value)
               WHERE btrim(url.value) <> ''
             )
           )`,
        [JSON.stringify(urls), Number(id)]
      );
    }
    // Product 2: fix inconsistent front-image public ID casing from early seeds.
    await client.query(
      `UPDATE products
       SET image_urls = $1::jsonb
       WHERE id = 2
         AND image_urls @> '["team_Work_makes_the_Dream_Work_-_front_w5qdnb"]'::jsonb`,
      [JSON.stringify(CATALOG_IMAGE_URLS[2])]
    );
  } finally {
    client.release();
  }
}

app.use(express.json());

app.use((req, _res, next) => {
  if (req.path !== "/health") {
    console.log("[Inventory] %s %s headers: %s", req.method, req.path, JSON.stringify(req.headers, null, 2));
  }
  next();
});

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.get("/products", async (_req, res) => {
  // Set a breakpoint here; trigger with: curl http://localhost:28080/products -H "X-PG-Tenant: dev" (while port-forward + mirrord are running)
  try {
    const { rows } = await pool.query("SELECT id, name, description, price_cents, stock, image_url, image_urls, is_new FROM products ORDER BY id");
    res.json(rows.map(formatProduct));
  } catch (err) {
    console.error("Error fetching products:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get("/products/:id", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    return res.status(400).json({ error: "Invalid product ID" });
  }
  try {
    const { rows } = await pool.query(
      "SELECT id, name, description, price_cents, stock, image_url, image_urls, is_new FROM products WHERE id = $1",
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Product not found" });
    }
    res.json(formatProduct(rows[0]));
  } catch (err) {
    console.error("Error fetching product:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

app.patch("/products/:id/stock", writeLimiter, async (req, res) => {
  const id = parseInt(req.params.id as string, 10);
  const { stock } = req.body;
  if (isNaN(id) || typeof stock !== "number" || stock < 0) {
    return res.status(400).json({ error: "Invalid request" });
  }
  try {
    const { rows } = await pool.query(
      "UPDATE products SET stock = $1 WHERE id = $2 RETURNING stock",
      [stock, id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Product not found" });
    }
    res.json({ stock: rows[0].stock });
  } catch (err) {
    console.error("Error updating stock:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.post("/products/:id/reserve", writeLimiter, async (req, res) => {
  console.log("Reserve request headers:", JSON.stringify(req.headers, null, 2));
  console.log("Reserve request body:", JSON.stringify(req.body, null, 2));
  const id = parseInt(req.params.id as string, 10);
  const { quantity = 1 } = req.body;
  if (isNaN(id) || typeof quantity !== "number" || quantity < 1) {
    return res.status(400).json({ error: "Invalid request" });
  }
  try {
    const before = await pool.query("SELECT stock FROM products WHERE id = $1", [id]);
    const stockBefore = before.rows.length > 0 ? before.rows[0].stock : "N/A";
    console.log(`[Inventory] Product ${id} stock BEFORE reserve: ${stockBefore}`);

    const { rows } = await pool.query(
      "UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING stock",
      [quantity, id]
    );
    if (rows.length === 0) {
      return res.status(409).json({ error: "Insufficient stock or product not found" });
    }
    console.log(`[Inventory] Product ${id} stock AFTER reserve: ${rows[0].stock} (reserved ${quantity})`);
    res.json({ reserved: true, remaining: rows[0].stock });
  } catch (err) {
    console.error("Error reserving stock:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.post("/products/:id/check-stock", async (req, res) => {
  console.log("Check-stock request headers:", JSON.stringify(req.headers, null, 2));
  console.log("Check-stock request body:", JSON.stringify(req.body, null, 2));
  const id = parseInt(req.params.id, 10);
  const { quantity = 1 } = req.body;
  if (isNaN(id) || typeof quantity !== "number" || quantity < 1) {
    return res.status(400).json({ error: "Invalid request" });
  }
  try {
    const { rows } = await pool.query("SELECT stock FROM products WHERE id = $1", [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: "Product not found" });
    }
    const inStock = rows[0].stock >= quantity;
    res.json({ inStock, available: rows[0].stock });
  } catch (err) {
    console.error("Error checking stock:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

async function main() {
  await initDb();
  console.log(`[Inventory] DATABASE_URL: ${process.env.DATABASE_URL || "not set (using default)"}`);
  app.listen(port, "0.0.0.0", () => {
    console.log(`Inventory service listening on port ${port}`);
  });
}

main().catch((err) => {
  console.error("Failed to start:", err);
  process.exit(1);
});
