import { connection } from "next/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { hasDatabase } from "@/lib/db";
import { hasAnyUser } from "@/lib/auth";
import { NoDatabase } from "@/components/no-database";
import { AuthCard } from "@/components/auth-card";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "Первый запуск" };

export default async function SetupPage() {
  await connection();
  if (!hasDatabase) return <NoDatabase />;
  if (await hasAnyUser()) redirect("/login");

  return (
    <AuthCard
      title="Первый запуск"
      subtitle="Создайте учётную запись администратора. Остальных сотрудников добавите потом в разделе «Сотрудники»."
    >
      <SetupForm />
    </AuthCard>
  );
}
