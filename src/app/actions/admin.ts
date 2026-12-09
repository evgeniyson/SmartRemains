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
    await sql`update products
              set name = ${name}, supplier_id = ${supplierId}, unit = ${unit}, min_stock = ${min}
              where id = ${id}`;
  } else {
    await sql`insert into products (supplier_id, name, unit, min_stock, sort)
              values (${supplierId}, ${name}, ${unit}, ${min},
                      (select coalesce(max(sort), -1) + 1 from products where supplier_id = ${supplierId}))`;
  }
  revalidatePath("/", "layout");
  return { ok: true, message: id ? "Позиция сохранена" : "Позиция добавлена" };
}

export async function setProductArchived(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const archived = formData.get("archived") === "1";
  if (!id) return;
  await sql`update products set archived = ${archived} where id = ${id}`;
  revalidatePath("/", "layout");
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
