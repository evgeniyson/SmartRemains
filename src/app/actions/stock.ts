"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { fmtQty, parseQty, plural } from "@/lib/format";
import type { FormState } from "./auth";

/** Пересчёт: фактические остатки по позициям. Пустые поля не трогаем. */
export async function saveCount(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const values = new Map<number, number>();
  for (const [key, raw] of formData.entries()) {
    if (!key.startsWith("qty_")) continue;
    const qty = parseQty(raw);
    if (qty === null) continue;
    if (Number.isNaN(qty) || qty < 0) return { error: "Остаток должен быть числом не меньше нуля" };
    values.set(Number(key.slice(4)), qty);
  }
  if (values.size === 0) return { error: "Заполните остаток хотя бы для одной позиции" };

  let changed = 0;
  await sql.begin(async (tx) => {
    for (const [productId, qty] of values) {
      const [p] = await tx<{ stock: number }[]>`
        select stock from products where id = ${productId} for update`;
      if (!p) continue;
      const delta = Math.round((qty - p.stock) * 1000) / 1000;
      if (delta !== 0) {
        changed++;
        await tx`update products set stock = ${qty} where id = ${productId}`;
      }
      await tx`insert into movements (product_id, kind, delta, stock_after, user_id)
               values (${productId}, 'count', ${delta}, ${qty}, ${user.id})`;
    }
  });

  revalidatePath("/", "layout");
  return {
    ok: true,
    message: `Сохранено ${values.size} ${plural(values.size, "позиция", "позиции", "позиций")}, изменилось ${changed}`,
  };
}

/** Быстрая правка одной позиции со страницы «Остатки». */
export async function quickUpdate(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const productId = Number(formData.get("product_id"));
  const stock = parseQty(formData.get("stock"));
  const min = parseQty(formData.get("min_stock"));

  if (!productId) return { error: "Позиция не найдена" };
  if (stock === null || Number.isNaN(stock) || stock < 0) return { error: "Укажите остаток числом" };
  if (min !== null && (Number.isNaN(min) || min < 0)) return { error: "Минимум должен быть числом" };

  await sql.begin(async (tx) => {
    const [p] = await tx<{ stock: number; unit: string }[]>`
      select stock, unit from products where id = ${productId} for update`;
    if (!p) return;
    const delta = Math.round((stock - p.stock) * 1000) / 1000;
    if (delta !== 0) {
      await tx`update products set stock = ${stock} where id = ${productId}`;
      await tx`insert into movements (product_id, kind, delta, stock_after, user_id)
               values (${productId}, 'adjust', ${delta}, ${stock}, ${user.id})`;
    }
    if (min !== null) await tx`update products set min_stock = ${min} where id = ${productId}`;
  });

  revalidatePath("/", "layout");
  return { ok: true, message: `Сохранено: ${fmtQty(stock)}` };
}
