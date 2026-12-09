import "server-only";
import { createHash } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { sql } from "./db";

export type User = {
  id: number;
  username: string;
  name: string;
  role: "admin" | "staff";
};

const COOKIE = "sr_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 дней

function secretKey() {
  const raw =
    process.env.AUTH_SECRET ||
    createHash("sha256")
      .update("smartremains:" + (process.env.DATABASE_URL || process.env.POSTGRES_URL || ""))
      .digest("hex");
  return new TextEncoder().encode(raw);
}

export async function startSession(userId: number) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secretKey());
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export const getUser = cache(async (): Promise<User | null> => {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  let id: number;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    id = Number(payload.sub);
  } catch {
    return null;
  }
  if (!Number.isInteger(id)) return null;
  const rows = await sql<User[]>`
    select id, username, name, role from users where id = ${id} and active`;
  return rows[0] ?? null;
});

export async function requireUser(): Promise<User> {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/");
  return user;
}

export async function hasAnyUser(): Promise<boolean> {
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from users`;
  return n > 0;
}
