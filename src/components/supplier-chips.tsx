"use client";

type S = { id: number; name: string };

export function SupplierChips({
  suppliers,
  value,
  onChange,
  counts,
  allowAll = true,
  dots,
}: {
  suppliers: S[];
  value: number | null;
  onChange: (id: number | null) => void;
  counts?: Map<number, number>;
  allowAll?: boolean;
  /** Поставщики, отмеченные точкой (например, сегодня не пересчитаны). */
  dots?: Set<number>;
}) {
  return (
    <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
      {allowAll ? (
        <button type="button" onClick={() => onChange(null)} className={`chip ${value === null ? "chip-active" : ""}`}>
          Все
        </button>
      ) : null}
      {suppliers.map((s) => (
        <button
          type="button"
          key={s.id}
          onClick={() => onChange(s.id)}
          className={`chip ${value === s.id ? "chip-active" : ""}`}
        >
          {dots?.has(s.id) ? <span className="h-1.5 w-1.5 rounded-full bg-warn" aria-label="не пересчитан" /> : null}
          {s.name}
          {counts?.get(s.id) ? (
            <span className="rounded-md bg-panel-3 px-1.5 py-px text-[11px] tabular-nums text-muted">
              {counts.get(s.id)}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
