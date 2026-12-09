import { connection } from "next/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { hasDatabase } from "@/lib/db";
import { getUser, hasAnyUser } from "@/lib/auth";
import { NoDatabase } from "@/components/no-database";
import { AuthCard } from "@/components/auth-card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Вход" };

export default async function LoginPage() {
  await connection();
  if (!hasDatabase) return <NoDatabase />;
  if (await getUser()) redirect("/");
  if (!(await hasAnyUser())) redirect("/setup");

  return (
    <AuthCard title="Вход" subtitle="Учёт остатков, поставок и заявок">
      <LoginForm />
    </AuthCard>
  );
}
