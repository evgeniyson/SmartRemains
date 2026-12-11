"use client";

import { useState } from "react";
import { fmtDay, fmtDayLong, plural } from "@/lib/format";

type Day = { day: string; deliveries: number; suppliers: string[] };

/** Столбики: количество поставок по дням за 14 дней. Одна серия, без легенды. */
export function DeliveriesChart({ days, today }: { days: Day[]; today: string }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.deliveries));
  const top = max <= 4 ? max : Math.ceil(max / 2) * 2;
  const ticks = top <= 4 ? Array.from({ length: top + 1 }, (_, i) => i) : [0, top / 2, top];
  const total = days.reduce((a, d) => a + d.deliveries, 0);

  return (
    <div className="flex h-full flex-col">
      <div className="relative flex min-h-[190px] flex-1 gap-2 pl-7">
        {/* сетка и ось Y */}
        <div className="pointer-events-none absolute inset-0 left-0">
          {ticks.map((t) => (
            <div
              key={t}
              className="absolute right-0 left-0 flex items-center"
              style={{ bottom: `${(t / top) * 100}%`, transform: "translateY(50%)" }}
            >
              <span className="w-6 pr-2 text-right text-[11px] text-faint tabular-nums">{t}</span>
              <div className={`h-px flex-1 ${t === 0 ? "bg-line-2" : "border-t border-dashed border-line"}`} />
            </div>
          ))}
        </div>

        {days.map((d, i) => {
          const h = (d.deliveries / top) * 100;
          const isActive = active === i;
          return (
            <button
              key={d.day}
              type="button"
              className="group relative flex h-full flex-1 items-end justify-center outline-none"
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(isActive ? null : i)}
              aria-label={`${fmtDayLong(d.day)}: ${d.deliveries} ${plural(d.deliveries, "поставка", "поставки", "поставок")}`}
            >
              {isActive ? <div className="absolute inset-y-0 w-full rounded-md bg-panel-3/50" /> : null}
              <div className="relative w-full max-w-[26px]" style={{ height: d.deliveries ? `${h}%` : 0 }}>
                <div
                  className={`absolute inset-0 rounded-t-[4px] transition-colors ${isActive ? "bg-accent-light" : "bg-accent"}`}
                />
                {isActive ? (
                  <div
                    className={`absolute bottom-full z-10 mb-2 w-max max-w-[220px] rounded-xl border border-line-2 bg-panel-2 px-3 py-2 text-left shadow-xl shadow-black/40 ${
                      i < 3 ? "left-0" : i > days.length - 4 ? "right-0" : "left-1/2 -translate-x-1/2"
                    }`}
                  >
                    <p className="text-[12px] text-muted">{fmtDayLong(d.day)}</p>
                    <p className="text-[14px] font-medium">
                      {d.deliveries} {plural(d.deliveries, "поставка", "поставки", "поставок")}
                    </p>
                    {d.suppliers.length ? (
                      <p className="mt-0.5 text-[12px] text-muted">{d.suppliers.join(", ")}</p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2 pl-7">
        {days.map((d, i) => (
          <div
            key={d.day}
            className={`flex-1 text-center text-[11px] tabular-nums ${
              d.day === today ? "font-semibold text-ink" : "text-faint"
            } ${i % 2 === 1 && d.day !== today ? "max-sm:invisible" : ""}`}
          >
            {d.day === today ? "сег." : fmtDay(d.day).split(" ")[0]}
          </div>
        ))}
      </div>
      <p className="sr-only">Всего за 14 дней: {total}</p>
    </div>
  );
}
