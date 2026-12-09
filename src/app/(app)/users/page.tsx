import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { getUsers } from "@/lib/queries";
import { UsersAdmin } from "./users-admin";

export const metadata: Metadata = { title: "Сотрудники" };

export default async function UsersPage() {
  const me = await requireAdmin();
  const users = await getUsers();
  return <UsersAdmin users={users} meId={me.id} />;
}
