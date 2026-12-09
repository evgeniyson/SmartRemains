"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Eraser, MessageCircle, Share2, Wand2, Warehouse } from "lucide-react";
import type { Product, Supplier } from "@/lib/queries";
import { fmtQty, stockStatus } from "@/lib/format";
import { SupplierChips } from "@/components/supplier-chips";
import { ProductThumb, StatusBadge } from "@/components/ui";

function toInput(n: number) {
  return String(Math.round(n * 1000) / 1000).replace(".", ",");
}
function toNum(s: string | undefined) {
  if (!s) return 0;
  const n = Number(s.replace(",", ".").trim());
  return Number.isFinite(n) ? n : 0;
}

export function OrderBuilder({
  suppliers,
  products,
  initialSupplier,
}: {
  suppliers: Supplier[];
  products: Product[];
  initialSupplier: number | null;
}) {
  const [supplier, setSupplier] = useState<number | null>(initialSupplier);
  const [vals, setVals] = useState<Record<number, string>>({});
  const [withEmpty, setWithEmpty] = useState(false);
  const [copied, setCopied] = useState(false);

  const list = useMemo(() => products.filter((p) => p.supplier_id === supplier), [products, supplier]);
  const supplierName = suppliers.find((s) => s.id === supplier)?.name ?? "";

  const text = useMemo(() => {
    const lines = list
      .filter((p) => withEmpty || toNum(vals[p.id]) > 0)
      .map((p) => {
        const n = toNum(vals[p.id]);
        return n > 0 ? `${p.name} - ${fmtQty(n)}` : `${p.name} -`;
      });
    return [supplierName, ...lines].join("\n");
  }, [list, vals, withEmpty, supplierName]);

  const filled = list.filter((p) => toNum(vals[p.id]) > 0).length;
  const lowCount = list.filter((p) => p.min_stock > 0 && p.stock < p.min_stock).length;

  const fillByMin = () =>
    setVals(
      Object.fromEntries(
        list
          .filter((p) => p.min_stock > 0 && p.stock < p.min_stock)
          .map((p) => [p.id, toInput(Math.ceil(p.min_stock - p.stock))]),
      ),
    );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ text });
      } catch {
        /* отменено */
      }
    } else {
      copy();
    }
  };

  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0">
        <div className="mb-3 flex flex-col gap-3">
          <SupplierChips
            suppliers={suppliers}
            value={supplier}
            onChange={(id) => {
              setSupplier(id);
              setVals({});
            }}
            allowAll={false}
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-ghost h-9 text-[13px]" onClick={fillByMin} disabled={!lowCount}>
              <Wand2 size={15} /> До минимума{lowCount ? ` (${lowCount})` : ""}
            </button>
            <button
              type="button"
              className="btn-ghost h-9 text-[13px]"
              onClick={() => setVals(Object.fromEntries(list.map((p) => [p.id, p.stock > 0 ? toInput(p.stock) : ""])))}
              title="Подставить текущие остатки, чтобы отправить отчёт об остатках"
            >
              <Warehouse size={15} /> Подставить остатки
            </button>
            <button type="button" className="btn-ghost h-9 text-[13px]" onClick={() => setVals({})}>
              <Eraser size={15} /> Очистить
            </button>
          </div>
        </div>

        <div className="card overflow-hidden">
          <ul className="divide-y divide-line">
            {list.map((p) => {
              const v = vals[p.id] ?? "";
              const st = stockStatus(p.stock, p.min_stock);
              return (
                <li key={p.id} className={`flex items-center gap-3 px-3 py-2.5 md:px-5 ${toNum(v) > 0 ? "bg-accent/[0.06]" : ""}`}>
                  <ProductThumb src={p.image} alt={p.name} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px]">{p.name}</p>
                    <p className="text-[12px] text-faint tabular-nums">
                      на складе {fmtQty(p.stock)} {p.unit}
                      {p.min_stock > 0 ? ` · мин. ${fmtQty(p.min_stock)}` : ""}
                    </p>
                  </div>
                  <div className="max-sm:hidden">{st !== "ok" ? <StatusBadge status={st} /> : null}</div>
                  <div className="relative w-[104px]">
                    <input
                      value={v}
                      onChange={(e) => setVals((s) => ({ ...s, [p.id]: e.target.value }))}
                      inputMode="decimal"
                      placeholder="0"
                      aria-label={`Заказать: ${p.name}`}
                      className={`h-10 w-full rounded-xl border bg-panel-2 pr-9 pl-3 text-right text-[16px] font-medium tabular-nums outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 ${
                        toNum(v) > 0 ? "border-accent/50" : "border-line"
                      }`}
                    />
                    <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[12px] text-faint">
                      {p.unit}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-16 z-20 flex items-center gap-2 border-t border-line bg-panel/95 px-4 py-3 backdrop-blur xl:hidden">
        <p className="flex-1 text-[14px] text-muted">
          В заявке: <span className="text-ink tabular-nums">{filled}</span>
        </p>
        <button type="button" onClick={copy} className="btn-ghost h-10" disabled={!filled && !withEmpty} aria-label="Копировать">
          {copied ? <Check size={16} className="text-good" /> : <Copy size={16} />}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noreferrer"
          className={`btn h-10 bg-[#1faa53] text-white hover:bg-[#1a9549] ${!filled && !withEmpty ? "pointer-events-none opacity-50" : ""}`}
        >
          <MessageCircle size={16} /> WhatsApp
        </a>
      </div>

      <aside className="min-w-0 pb-24 xl:sticky xl:top-7 xl:self-start xl:pb-0">
        <div className="card p-4 md:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[16px] font-medium">Текст заявки</h2>
            <span className="text-[12px] text-faint tabular-nums">{filled} поз.</span>
          </div>
          <pre className="max-h-[50vh] min-h-[120px] overflow-auto rounded-xl border border-line bg-bg p-3.5 font-sans text-[14px] leading-relaxed whitespace-pre-wrap text-ink">
            {text}
          </pre>
          <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-[13px] text-muted select-none">
            <input
              type="checkbox"
              checked={withEmpty}
              onChange={(e) => setWithEmpty(e.target.checked)}
              className="h-4 w-4 accent-[#3b82f6]"
            />
            Показывать пустые позиции (весь список, как раньше)
          </label>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" onClick={copy} className="btn-ghost" disabled={!filled && !withEmpty}>
              {copied ? <Check size={16} className="text-good" /> : <Copy size={16} />}
              {copied ? "Скопировано" : "Копировать"}
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(text)}`}
              target="_blank"
              rel="noreferrer"
              className={`btn bg-[#1faa53] text-white hover:bg-[#1a9549] ${!filled && !withEmpty ? "pointer-events-none opacity-50" : ""}`}
            >
              <MessageCircle size={16} /> WhatsApp
            </a>
            <button type="button" onClick={share} className="btn-ghost col-span-2 sm:hidden" disabled={!filled && !withEmpty}>
              <Share2 size={16} /> Поделиться
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
