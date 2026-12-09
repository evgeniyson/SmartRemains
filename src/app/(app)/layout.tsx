import { connection } from "next/server";
import { redirect } from "next/navigation";
import { hasDatabase } from "@/lib/db";
import { getUser, hasAnyUser } from "@/lib/auth";
import { MobileNav, Sidebar } from "@/components/nav";
import { NoDatabase } from "@/components/no-database";
import { getProductsEx, getSupplierCounts } from "@/lib/queries";
import { stockStatus } from "@/lib/format";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await connection();
  if (!hasDatabase) return <NoDatabase />;

  const user = await getUser();
  if (!user) {
    redirect((await hasAnyUser()) ? "/login" : "/setup");
  }

  const [products, counts] = await Promise.all([getProductsEx(), getSupplierCounts()]);
  const alerts = products.filter((p) => stockStatus(p.stock, p.min_stock, p.days_left) !== "ok").length;
  const countDue = counts.filter((c) => c.days_ago === null || c.days_ago > 0).length;

  const navUser = { name: user.name, username: user.username, role: user.role };

  return (
    <div className="flex min-h-dvh">
      <Sidebar user={navUser} alerts={alerts} countDue={countDue} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileNav user={navUser} alerts={alerts} countDue={countDue} />
        <main className="w-full max-w-[1400px] flex-1 px-4 pt-5 pb-28 md:px-6 lg:px-6 lg:pt-7 lg:pb-10">
          {children}
        </main>
      </div>
    </div>
  );
}
