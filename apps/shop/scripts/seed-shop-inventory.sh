#!/usr/bin/env bash
# Upsert inventory catalog (Cloudinary public IDs). Does not reset stock on conflict.
# Run from repo root: ./apps/shop/scripts/seed-shop-inventory.sh
#
# Targets (first match wins):
#   1) DATABASE_URL — e.g. postgresql://postgres:postgres@localhost:5432/inventory
#   2) docker: container shop-postgres (apps/shop/scripts/start-all-docker.sh)
#
# Ensure inventory-service has started at least once so the `products` table exists.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
cd "${REPO_ROOT}"

SQL=$(cat <<'EOSQL'
INSERT INTO products (id, name, description, price_cents, stock, image_urls, is_new) VALUES
  (1, 'Team Work Makes The Dream Work Sticker', 'MetalBear teamwork sticker', 499, 200, '["team_work_makes_the_Dream_work_ljp4we"]'::jsonb, true),
  (2, 'Team Work Makes The Dream Work T-Shirt', 'MetalBear teamwork tee — front and back designs', 2499, 50, '["team_work_makes_the_Dream_Work_-_Front_w5qdnb","team_work_makes_the_Dream_Work_-_Back_onanux"]'::jsonb, true),
  (3, 'Mind The Gap Sticker', 'MetalBear Mind The Gap sticker', 499, 200, '["Mind_the_Gap_pkyuc6"]'::jsonb, false),
  (4, 'Mind The Gap T-Shirt', 'MetalBear Mind The Gap tee — front and back designs', 2499, 50, '["Mind_the_gap_-_Front_anazkh","Mind_the_gap_-_Back_oh9jyf"]'::jsonb, false),
  (5, 'Increase Velocity Sticker', 'MetalBear Increase Velocity sticker', 499, 200, '["Increase_velocity_mfsov2"]'::jsonb, false),
  (6, 'Increase Velocity T-Shirt', 'MetalBear Increase Velocity tee — front and back designs', 2499, 50, '["Increase_Velocity_-_Front_c2dgw6","Increase_Velocity_-_Back_ywhxi6"]'::jsonb, false),
  (7, 'Cloudboat Willie T-Shirt', 'MetalBear Cloudboat Willie tee — front and back designs', 2499, 50, '["Cloudboat_Willie_-_Front_wpgqi2","Cloudboat_Willie_-_Back_z05dna"]'::jsonb, false),
  (8, 'A mirrord Is Born T-Shirt', 'MetalBear A mirrord Is Born tee — front and back designs', 2499, 50, '["A_mirrord_is_born_-_Front_xy8l8p","A_mirrord_is_born_-_Back_bytwh2"]'::jsonb, false)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  image_urls = EXCLUDED.image_urls,
  is_new = EXCLUDED.is_new;

SELECT setval(pg_get_serial_sequence('products', 'id'), (SELECT MAX(id) FROM products));
EOSQL
)

run_sql() {
  if [[ -n "${DATABASE_URL:-}" ]] && command -v psql >/dev/null 2>&1; then
    echo "using DATABASE_URL + local psql"
    psql "${DATABASE_URL}" -v ON_ERROR_STOP=1 <<< "${SQL}"
    return
  fi
  if command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' 2>/dev/null | grep -qx 'shop-postgres'; then
    echo "using docker exec shop-postgres"
    docker exec -i shop-postgres psql -U postgres -d inventory -v ON_ERROR_STOP=1 <<< "${SQL}"
    return
  fi
  echo "error: could not reach Postgres. Set DATABASE_URL or start shop-postgres (Docker)." >&2
  exit 1
}

run_sql
echo "Seeded shop catalog (8 products)."
