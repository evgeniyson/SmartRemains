"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { parseQty } from "@/lib/format";
import type { FormState } from "./auth";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function readItems(formData: FormData): Map<number, number> | string {
  const items = new Map<number, number>();
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("qty_")) continue;
    const productId = Number(key.slice(4));
    const qty = parseQty(value);
    if (qty === null || qty === 0) continue;
    if (Number.isNaN(qty) || qty < 0) return "Количество должно быть положительным числом";
    if (qty > 1_000_000) return "Слишком большое количество";
    items.set(productId, qty);
  }
  return items;
}

export async function saveDelivery(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const id = Number(formData.get("id") || 0) || null;
  const supplierId = Number(formData.get("supplier_id"));
  const deliveredOn = String(formData.get("delivered_on") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 500) || null;

  if (!supplierId) return { error: "Выберите поставщика" };
  if (!DATE_RE.test(deliveredOn)) return { error: "Укажите дату поставки" };
  const items = readItems(formData);
  if (typeof items === "string") return { error: items };
  if (items.size === 0) return { error: "Укажите количество хотя бы для одной позиции" };

  // Все позиции должны принадлежать выбранному поставщику. Исключение — позиции, которые уже
  // были в этой поставке, а потом их перенесли к другому поставщику: их можно оставить и поправить.
  const ids = [...items.keys()];
  const alreadyIn = id ? sql`or id in (select product_id from delivery_items where delivery_id = ${id})` : sql``;
  const valid = await sql<{ id: number }[]>`
    select id from products where id in ${sql(ids)} and (supplier_id = ${supplierId} ${alreadyIn})`;
  if (valid.length !== ids.length) return { error: "Позиции не относятся к выбранному поставщику" };

  let deliveryId = id;
  try {
    await sql.begin(async (tx) => {
      if (!id) {
        const [d] = await tx<{ id: number }[]>`
          insert into deliveries (supplier_id, delivered_on, note, created_by)
          values (${supplierId}, ${deliveredOn}, ${note}, ${user.id})
          returning id`;
        deliveryId = d.id;
        for (const [productId, qty] of items) {
          await tx`insert into delivery_items (delivery_id, product_id, qty)
                   values (${d.id}, ${productId}, ${qty})`;
          const [p] = await tx<{ stock: number }[]>`
            update products set stock = stock + ${qty} where id = ${productId} returning stock`;
          await tx`insert into movements (product_id, kind, delta, stock_after, delivery_id, user_id)
                   values (${productId}, 'delivery', ${qty}, ${p.stock}, ${d.id}, ${user.id})`;
        }
        return;
      }

      const [existing] = await tx<{ supplier_id: number }[]>`
        select supplier_id from deliveries where id = ${id} for update`;
      if (!existing) throw new Error("NOT_FOUND");
      if (existing.supplier_id !== supplierId) throw new Error("SUPPLIER_CHANGED");

      const old = await tx<{ product_id: number; qty: number }[]>`
        select product_id, qty from delivery_items where delivery_id = ${id}`;
      const oldMap = new Map(old.map((r) => [r.product_id, r.qty]));

      await tx`update deliveries
               set delivered_on = ${deliveredOn}, note = ${note},
                   updated_by = ${user.id}, updated_at = now()
               where id = ${id}`;
      await tx`delete from delivery_items where delivery_id = ${id}`;
      for (const [productId, qty] of items) {
        await tx`insert into delivery_items (delivery_id, product_id, qty)
                 values (${id}, ${productId}, ${qty})`;
      }

      const touched = new Set([...oldMap.keys(), ...items.keys()]);
      for (const productId of touched) {
        const diff = Math.round(((items.get(productId) ?? 0) - (oldMap.get(productId) ?? 0)) * 1000) / 1000;
        if (diff === 0) continue;
        const [p] = await tx<{ stock: number }[]>`
          update products set stock = stock + ${diff} where id = ${productId} returning stock`;
        await tx`insert into movements (product_id, kind, delta, stock_after, delivery_id, user_id)
                 values (${productId}, 'delivery_edit', ${diff}, ${p.stock}, ${id}, ${user.id})`;
      }
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "NOT_FOUND") return { error: "Поставка не найдена — возможно, её уже удалили" };
    if (msg === "SUPPLIER_CHANGED") return { error: "Поставщика у существующей поставки менять нельзя" };
    console.error(err);
    return { error: "Не удалось сохранить поставку. Попробуйте ещё раз" };
  }

  revalidatePath("/", "layout");
  redirect(`/deliveries?saved=${deliveryId}`);
}

export async function deleteDelivery(formData: FormData) {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  if (!id) return;

  await sql.begin(async (tx) => {
    const [d] = await tx`select id from deliveries where id = ${id} for update`;
    if (!d) return;
    const items = await tx<{ product_id: number; qty: number }[]>`
      select product_id, qty from delivery_items where delivery_id = ${id}`;
    for (const it of items) {
      const [p] = await tx<{ stock: number }[]>`
        update products set stock = stock - ${it.qty} where id = ${it.product_id} returning stock`;
      await tx`insert into movements (product_id, kind, delta, stock_after, delivery_id, user_id)
               values (${it.product_id}, 'delivery_delete', ${-it.qty}, ${p.stock}, ${id}, ${user.id})`;
    }
    await tx`delete from deliveries where id = ${id}`;
  });

  revalidatePath("/", "layout");
  redirect("/deliveries?deleted=1");
}
