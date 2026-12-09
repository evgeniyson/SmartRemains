import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getProducts, getSuppliers } from "@/lib/queries";
import { StockBoard } from "./stock-board";

export const metadata: Metadata = { title: "Остатки" };

export default async function StockPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser();
  const sp = await searchParams;
  const [products, suppliers] = await Promise.all([getProducts(), getSuppliers()]);
  const supplier = typeof sp.supplier === "string" ? sp.supplier : null;
  const filter = sp.filter === "attention" ? "attention" : "all";

  return (
    <StockBoard
      products={products}
      suppliers={suppliers}
      initialSupplier={suppliers.find((s) => s.slug === supplier)?.id ?? null}
      initialFilter={filter}
    />
  );
}
