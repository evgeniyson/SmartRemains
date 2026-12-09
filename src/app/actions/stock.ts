"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { fmtQty, parseQty, plural } from "@/lib/format";
import type { FormState } from "./auth";

type Tx = import("postgres").TransactionSql<{ numeric: number; date: string }>;

const SAVE_FAILED = "Не удалось сохранить — пропала связь с сервером. Введённые цифры на месте, нажмите «Сохранить» ещё раз.";

/**
 * Записывает фактический остаток позиции. Первый пересчёт позиции помечается
 * как точка отсчёта (baseline): он задаёт начальный остаток и в расход не идёт.
 * Возвращает, сколько ушло с прошлого пересчёта (null — если это точка отсчёта).
 */
async function recordCount(
  tx: Tx,
  productId: number,
  qty: number,
  userId: number,
  kind: "count" | "adjust",
): Promise<{ name: string; unit: string; used: number | null } | null> {
  const [p] = await tx<{ stock: number; name: string; unit: string }[]>`
    select stock, name, unit from products where id = ${productId} for update`;
  if (!p) return null;
  const [{ has }] = await tx<{ has: boolean }[]>`
    select exists(select 1 from movements
                  where product_id = ${productId} and kind in ('count', 'adjust')) as has`;
  const baseline = !has;
  const delta = Math.round((qty - p.stock) * 1000) / 1000;

  if (kind === "adjust" && delta === 0) return { name: p.name, unit: p.unit, used: null };
  if (delta !== 0) await tx`update products set stock = ${qty} where id = ${productId}`;
  await tx`insert into movements (product_id, kind, delta, stock_after, user_id, baseline)
           values (${productId}, ${kind}, ${delta}, ${qty}, ${userId}, ${baseline})`;
  return { name: p.name, unit: p.unit, used: baseline ? null : -delta };
}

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

  const results: { name: string; unit: string; used: number | null }[] = [];
  try {
    await sql.begin(async (tx) => {
      for (const [productId, qty] of values) {
        const r = await recordCount(tx, productId, qty, user.id, "count");
        if (r) results.push(r);
      }
    });
  } catch (err) {
    console.error("saveCount", err);
    return { error: SAVE_FAILED };
  }

  revalidatePath("/", "layout");

  const n = values.size;
  const saved = `Сохранено ${n} ${plural(n, "позиция", "позиции", "позиций")}.`;
  if (results.every((r) => r.used === null)) {
    return {
      ok: true,
      message: `${saved} Это первый пересчёт, он стал точкой отсчёта. Расход начнёт считаться со следующего.`,
    };
  }
  const used = results
    .filter((r): r is { name: string; unit: string; used: number } => r.used !== null && r.used > 0)
    .sort((a, b) => b.used - a.used);
  if (used.length === 0) return { ok: true, message: `${saved} С прошлого пересчёта ничего не ушло.` };
  const top = used.slice(0, 5).map((r) => `${r.name} ${fmtQty(r.used)} ${r.unit}`);
  const more = used.length > 5 ? ` и ещё ${used.length - 5}` : "";
  return { ok: true, message: `${saved} С прошлого пересчёта ушло: ${top.join(", ")}${more}.` };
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

  try {
    await sql.begin(async (tx) => {
      await recordCount(tx, productId, stock, user.id, "adjust");
      if (min !== null) await tx`update products set min_stock = ${min} where id = ${productId}`;
    });
  } catch (err) {
    console.error("quickUpdate", err);
    return { error: SAVE_FAILED };
  }

  revalidatePath("/", "layout");
  return { ok: true, message: `Сохранено: ${fmtQty(stock)}` };
}
