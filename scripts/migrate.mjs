// Создаёт таблицы и загружает стартовый каталог.
// Запускается автоматически перед `next build` (в том числе на Vercel).
import { readFile } from "node:fs/promises";
import postgres from "postgres";
import { catalog } from "../db/catalog.mjs";

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) {
  console.warn("[migrate] DATABASE_URL не задан — пропускаю миграцию.");
  process.exit(0);
}

const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });

try {
  const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
  await sql.unsafe(schema);

  const [{ count }] = await sql`select count(*)::int as count from suppliers`;
  if (count === 0) {
    await sql.begin(async (tx) => {
      for (const [i, s] of catalog.entries()) {
        const [{ id }] = await tx`
          insert into suppliers (slug, name, sort) values (${s.slug}, ${s.name}, ${i})
          returning id`;
        for (const [j, [name, unit, img]] of s.items.entries()) {
          await tx`
            insert into products (supplier_id, name, unit, image, sort)
            values (${id}, ${name}, ${unit}, ${`/products/${s.slug}/${img}.webp`}, ${j})`;
        }
      }
    });
    console.log(`[migrate] Каталог загружен: ${catalog.length} поставщиков.`);
  } else {
    console.log("[migrate] Схема актуальна, каталог уже есть.");
  }
} catch (err) {
  console.error("[migrate] Ошибка:", err.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
