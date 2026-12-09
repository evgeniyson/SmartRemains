"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { endSession, hasAnyUser, startSession } from "@/lib/auth";

export type FormState = { error?: string; ok?: boolean; message?: string } | null;

const USERNAME_RE = /^[a-zA-Z0-9а-яА-ЯёЁ._-]{2,32}$/;

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!username || !password) return { error: "Введите логин и пароль" };

  const [user] = await sql<{ id: number; password_hash: string; active: boolean }[]>`
    select id, password_hash, active from users where lower(username) = ${username}`;
  const ok = user ? await bcrypt.compare(password, user.password_hash) : false;
  if (!user || !ok) return { error: "Неверный логин или пароль" };
  if (!user.active) return { error: "Учётная запись отключена. Обратитесь к администратору" };

  await startSession(user.id);
  redirect("/");
}

/** Первый запуск: создание администратора, пока в базе нет ни одного пользователя. */
export async function setupAdmin(_prev: FormState, formData: FormData): Promise<FormState> {
  if (await hasAnyUser()) redirect("/login");

  const name = String(formData.get("name") ?? "").trim();
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (name.length < 2) return { error: "Укажите имя" };
  if (!USERNAME_RE.test(username)) return { error: "Логин: 2–32 символа, буквы, цифры, точка, дефис" };
  if (password.length < 6) return { error: "Пароль должен быть не короче 6 символов" };

  const hash = await bcrypt.hash(password, 10);
  const [user] = await sql<{ id: number }[]>`
    insert into users (username, name, password_hash, role)
    select ${username}, ${name}, ${hash}, 'admin'
    where not exists (select 1 from users)
    returning id`;
  if (!user) redirect("/login");

  await startSession(user.id);
  redirect("/");
}

export async function logout() {
  await endSession();
  redirect("/login");
}
