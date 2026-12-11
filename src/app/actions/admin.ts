"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { parseQty } from "@/lib/format";
import type { FormState } from "./auth";

const USERNAME_RE = /^[a-zA-Z0-9а-яА-ЯёЁ._-]{2,32}$/;

export async function saveProduct(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const id = Number(formData.get("id") || 0) || null;
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  const supplierId = Number(formData.get("supplier_id"));
  const unit = String(formData.get("unit") ?? "").trim().slice(0, 12) || "шт";
  const min = parseQty(formData.get("min_stock")) ?? 0;

  if (name.length < 1) return { error: "Укажите название" };
  if (!supplierId) return { error: "Выберите поставщика" };
  if (Number.isNaN(min) || min < 0) return { error: "Минимум должен быть числом не меньше нуля" };

  if (id) {
    // Сменили поставщика — позиция встаёт в конец его списка.
    await sql`update products
              set name = ${name}, unit = ${unit}, min_stock = ${min},
                  sort = case when supplier_id = ${supplierId} then sort
                              else (select coalesce(max(sort), -1) + 1 from products where supplier_id = ${supplierId})
                         end,
                  supplier_id = ${supplierId}
              where id = ${id}`;
  } else {
    await sql`insert into products (supplier_id, name, unit, min_stock, sort)
              values (${supplierId}, ${name}, ${unit}, ${min},
                      (select coalesce(max(sort), -1) + 1 from products where supplier_id = ${supplierId}))`;
  }
  revalidatePath("/", "layout");
  return { ok: true, message: id ? "Позиция сохранена" : "Позиция добавлена" };
}

export type BulkResult = { ok: true; message: string } | { ok: false; error: string };

function cleanIds(ids: unknown): number[] {
  if (!Array.isArray(ids)) return [];
  return [...new Set(ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 500);
}

function namesList(names: string[]) {
  const shown = names.slice(0, 3).join(", ");
  return names.length > 3 ? `${shown} и ещё ${names.length - 3}` : shown;
}

/** Перенос позиций к другому поставщику: в конец его списка, в прежнем порядке. */
export async function moveProducts(ids: number[], supplierId: number): Promise<BulkResult> {
  await requireAdmin();
  const list = cleanIds(ids);
  const target = Number(supplierId);
  if (!list.length) return { ok: false, error: "Не выбрано ни одной позиции" };
  const [supplier] = await sql<{ name: string }[]>`select name from suppliers where id = ${target}`;
  if (!supplier) return { ok: false, error: "Поставщик не найден" };

  let moved: string[];
  try {
    moved = await sql.begin(async (tx) => {
      const rows = await tx<{ id: number; name: string }[]>`
        select p.id, p.name
        from products p join suppliers s on s.id = p.supplier_id
        where p.id in ${tx(list)} and p.supplier_id <> ${target}
        order by s.sort, p.sort, p.id
        for update of p`;
      if (!rows.length) return [];
      const [{ next }] = await tx<{ next: number }[]>`
        select coalesce(max(sort), -1) + 1 as next from products where supplier_id = ${target}`;
      for (const [i, r] of rows.entries()) {
        await tx`update products set supplier_id = ${target}, sort = ${next + i} where id = ${r.id}`;
      }
      return rows.map((r) => r.name);
    });
  } catch (err) {
    console.error(err);
    return { ok: false, error: "Не удалось перенести — пропала связь с сервером. Попробуйте ещё раз" };
  }
  if (!moved.length) return { ok: false, error: `Эти позиции уже у поставщика «${supplier.name}»` };
  revalidatePath("/", "layout");
  return { ok: true, message: `Перенесено в «${supplier.name}»: ${namesList(moved)}` };
}

/**
 * Удаление позиций. Если по позиции ещё не было ни поставок, ни пересчётов — она удаляется совсем.
 * Если история есть — позиция убирается из всех списков, а записи в журнале и прошлых поставках
 * остаются (и позицию можно вернуть).
 */
export async function deleteProducts(ids: number[]): Promise<BulkResult> {
  await requireAdmin();
  const list = cleanIds(ids);
  if (!list.length) return { ok: false, error: "Не выбрано ни одной позиции" };

  let gone: string[];
  let hidden: string[];
  try {
    ({ gone, hidden } = await sql.begin(async (tx) => {
      const del = await tx<{ name: string }[]>`
        delete from products p
        where p.id in ${tx(list)}
          and not exists (select 1 from movements m where m.product_id = p.id)
          and not exists (select 1 from delivery_items i where i.product_id = p.id)
        returning p.name`;
      const arch = await tx<{ name: string }[]>`
        update products set archived = true
        where id in ${tx(list)} and not archived
        returning name`;
      return { gone: del.map((r) => r.name), hidden: arch.map((r) => r.name) };
    }));
  } catch (err) {
    console.error(err);
    return { ok: false, error: "Не удалось удалить — пропала связь с сервером. Попробуйте ещё раз" };
  }
  const all = [...gone, ...hidden];
  if (!all.length) return { ok: false, error: "Эти позиции уже удалены" };
  revalidatePath("/", "layout");
  const tail = hidden.length ? " История по ним сохранена, вернуть можно в «Удалённых»." : "";
  return { ok: true, message: `Удалено: ${namesList(all)}.${tail}` };
}

export async function restoreProducts(ids: number[]): Promise<BulkResult> {
  await requireAdmin();
  const list = cleanIds(ids);
  if (!list.length) return { ok: false, error: "Не выбрано ни одной позиции" };
  let names: string[];
  try {
    const rows = await sql<{ name: string }[]>`
      update products set archived = false where id in ${sql(list)} and archived returning name`;
    names = rows.map((r) => r.name);
  } catch (err) {
    console.error(err);
    return { ok: false, error: "Не удалось вернуть — пропала связь с сервером. Попробуйте ещё раз" };
  }
  if (!names.length) return { ok: false, error: "Эти позиции уже на месте" };
  revalidatePath("/", "layout");
  return { ok: true, message: `Вернули: ${namesList(names)}` };
}

export async function createUser(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const name = String(formData.get("name") ?? "").trim().slice(0, 60);
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = formData.get("role") === "admin" ? "admin" : "staff";

  if (name.length < 2) return { error: "Укажите имя" };
  if (!USERNAME_RE.test(username)) return { error: "Логин: 2–32 символа, буквы, цифры, точка, дефис" };
  if (password.length < 6) return { error: "Пароль должен быть не короче 6 символов" };

  const [exists] = await sql`select 1 from users where lower(username) = ${username}`;
  if (exists) return { error: "Такой логин уже занят" };

  const hash = await bcrypt.hash(password, 10);
  await sql`insert into users (username, name, password_hash, role)
            values (${username}, ${name}, ${hash}, ${role})`;
  revalidatePath("/users");
  return { ok: true, message: `Сотрудник ${name} добавлен` };
}

export async function updateUser(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const id = Number(formData.get("id"));
  const name = String(formData.get("name") ?? "").trim().slice(0, 60);
  const role = formData.get("role") === "admin" ? "admin" : "staff";
  const active = formData.get("active") === "1";
  const password = String(formData.get("password") ?? "");

  if (!id) return { error: "Сотрудник не найден" };
  if (name.length < 2) return { error: "Укажите имя" };
  if (password && password.length < 6) return { error: "Новый пароль должен быть не короче 6 символов" };
  if (id === me.id && (role !== "admin" || !active)) {
    return { error: "Нельзя снять права администратора или отключить самого себя" };
  }

  await sql`update users set name = ${name}, role = ${role}, active = ${active} where id = ${id}`;
  if (password) {
    const hash = await bcrypt.hash(password, 10);
    await sql`update users set password_hash = ${hash} where id = ${id}`;
  }
  revalidatePath("/", "layout");
  return { ok: true, message: password ? "Сохранено, пароль изменён" : "Сохранено" };
}
