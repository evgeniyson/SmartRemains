export const UNITS = ["шт", "кг", "л", "уп", "кор", "бут", "бан", "рул", "вед", "кан", "бал"];

const qtyFmt = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 3 });

export function fmtQty(n: number): string {
  return qtyFmt.format(n);
}

export type StockStatus = "out" | "low" | "ok";

export function stockStatus(stock: number, min: number): StockStatus {
  if (stock <= 0) return "out";
  if (min > 0 && stock < min) return "low";
  return "ok";
}

export const STATUS_LABEL: Record<StockStatus, string> = {
  out: "Нет",
  low: "Мало",
  ok: "В норме",
};

/** Разбор числа из поля ввода: «1,5» и «1.5» одинаково. Пусто → null. */
export function parseQty(raw: FormDataEntryValue | null): number | null {
  if (raw == null) return null;
  const s = String(raw).trim().replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return NaN;
  return Math.round(n * 1000) / 1000;
}

export function plural(n: number, one: string, few: string, many: string) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

const MONTHS = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

/** 'YYYY-MM-DD' → '9 дек' */
export function fmtDay(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

export function fmtDayLong(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("ru-RU", {
    weekday: "short",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(dt).replace(/^./, (c) => c.toUpperCase());
}
