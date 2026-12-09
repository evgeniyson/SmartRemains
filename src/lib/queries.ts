import "server-only";
import { cache } from "react";
import { sql } from "./db";

export type Supplier = { id: number; slug: string; name: string };

export type Product = {
  id: number;
  supplier_id: number;
  name: string;
  unit: string;
  stock: number;
  min_stock: number;
  image: string | null;
  sort: number;
  archived: boolean;
};

export type DeliveryRow = {
  id: number;
  supplier_id: number;
  supplier_name: string;
  delivered_on: string;
  note: string | null;
  created_at: string;
  created_by_name: string | null;
  updated_at: string | null;
  updated_by_name: string | null;
  items_count: number;
  items: { name: string; qty: number; unit: string; image: string | null }[];
};

export type MovementRow = {
  id: number;
  kind: "delivery" | "delivery_edit" | "delivery_delete" | "count" | "adjust";
  delta: number;
  stock_after: number;
  delivery_id: number | null;
  created_at: string;
  product_id: number;
  product_name: string;
  unit: string;
  image: string | null;
  supplier_name: string;
  user_name: string | null;
};

export type UserRow = {
  id: number;
  username: string;
  name: string;
  role: "admin" | "staff";
  active: boolean;
  created_at: string;
};

const TZ = process.env.APP_TIMEZONE || "Europe/Moscow";

/** Сегодняшняя дата в часовом поясе точки, 'YYYY-MM-DD'. */
export function todayIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export async function getSuppliers(): Promise<Supplier[]> {
  return sql<Supplier[]>`select id, slug, name from suppliers order by sort, id`;
}

export async function getProducts(opts: { includeArchived?: boolean } = {}): Promise<Product[]> {
  const rows = await sql<Product[]>`
    select p.id, p.supplier_id, p.name, p.unit, p.stock, p.min_stock, p.image, p.sort, p.archived
    from products p join suppliers s on s.id = p.supplier_id
    where ${opts.includeArchived ? sql`true` : sql`not p.archived`}
    order by s.sort, p.sort, p.id`;
  return rows;
}

function deliverySelect() {
  return sql`
    select d.id, d.supplier_id, s.name as supplier_name,
           d.delivered_on, d.note,
           to_json(d.created_at) #>> '{}' as created_at,
           cu.name as created_by_name,
           to_json(d.updated_at) #>> '{}' as updated_at,
           uu.name as updated_by_name,
           (select count(*)::int from delivery_items i where i.delivery_id = d.id) as items_count,
           coalesce((
             select json_agg(json_build_object('name', p.name, 'qty', i.qty, 'unit', p.unit, 'image', p.image)
                             order by p.sort, p.id)
             from delivery_items i join products p on p.id = i.product_id
             where i.delivery_id = d.id
           ), '[]'::json) as items
    from deliveries d
    join suppliers s on s.id = d.supplier_id
    left join users cu on cu.id = d.created_by
    left join users uu on uu.id = d.updated_by`;
}

export async function getDeliveries(opts: {
  limit?: number;
  offset?: number;
  supplierId?: number | null;
}): Promise<{ rows: DeliveryRow[]; total: number }> {
  const where = opts.supplierId ? sql`where d.supplier_id = ${opts.supplierId}` : sql``;
  const rows = await sql<DeliveryRow[]>`
    ${deliverySelect()} ${where}
    order by d.delivered_on desc, d.id desc
    limit ${opts.limit ?? 30} offset ${opts.offset ?? 0}`;
  const [{ n }] = await sql<{ n: number }[]>`
    select count(*)::int as n from deliveries d ${where}`;
  return { rows, total: n };
}

export async function getDelivery(id: number) {
  const [d] = await sql<
    { id: number; supplier_id: number; delivered_on: string; note: string | null }[]
  >`select id, supplier_id, delivered_on, note from deliveries where id = ${id}`;
  if (!d) return null;
  const items = await sql<{ product_id: number; qty: number }[]>`
    select product_id, qty from delivery_items where delivery_id = ${id}`;
  return { ...d, items };
}

export async function getMovements(opts: {
  limit?: number;
  offset?: number;
  supplierId?: number | null;
  userId?: number | null;
  kind?: string | null;
}): Promise<{ rows: MovementRow[]; total: number }> {
  const conds = [sql`true`];
  if (opts.supplierId) conds.push(sql`p.supplier_id = ${opts.supplierId}`);
  if (opts.userId) conds.push(sql`m.user_id = ${opts.userId}`);
  if (opts.kind === "delivery") conds.push(sql`m.kind in ('delivery','delivery_edit','delivery_delete')`);
  else if (opts.kind === "count") conds.push(sql`m.kind in ('count','adjust')`);
  const where = conds.reduce((acc, c) => sql`${acc} and ${c}`);

  const rows = await sql<MovementRow[]>`
    select m.id, m.kind, m.delta, m.stock_after, m.delivery_id,
           to_json(m.created_at) #>> '{}' as created_at,
           p.id as product_id, p.name as product_name, p.unit, p.image,
           s.name as supplier_name, u.name as user_name
    from movements m
    join products p on p.id = m.product_id
    join suppliers s on s.id = p.supplier_id
    left join users u on u.id = m.user_id
    where ${where}
    order by m.created_at desc, m.id desc
    limit ${opts.limit ?? 50} offset ${opts.offset ?? 0}`;
  const [{ n }] = await sql<{ n: number }[]>`
    select count(*)::int as n from movements m join products p on p.id = m.product_id where ${where}`;
  return { rows, total: n };
}

export async function getUsers(): Promise<UserRow[]> {
  return sql<UserRow[]>`
    select id, username, name, role, active, to_json(created_at) #>> '{}' as created_at
    from users order by active desc, role, name`;
}

export type DayBucket = {
  day: string;
  deliveries: number;
  suppliers: string[];
};

export async function getDashboard() {
  const today = todayIso();

  const days = await sql<DayBucket[]>`
    with days as (
      select generate_series(${today}::date - 13, ${today}::date, interval '1 day')::date as day
    )
    select to_char(days.day, 'YYYY-MM-DD') as day,
           count(d.id)::int as deliveries,
           coalesce(array_agg(distinct s.name) filter (where s.name is not null), '{}') as suppliers
    from days
    left join deliveries d on d.delivered_on = days.day
    left join suppliers s on s.id = d.supplier_id
    group by days.day
    order by days.day`;

  const [week] = await sql<{ cur: number; prev: number; items: number }[]>`
    select
      count(*) filter (where delivered_on > ${today}::date - 7)::int as cur,
      count(*) filter (where delivered_on <= ${today}::date - 7 and delivered_on > ${today}::date - 14)::int as prev,
      coalesce((select count(*)::int from delivery_items i join deliveries d2 on d2.id = i.delivery_id
                where d2.delivered_on > ${today}::date - 7), 0) as items
    from deliveries`;

  const [lastCount] = await sql<{ created_at: string; user_name: string | null; supplier_name: string }[]>`
    select to_json(m.created_at) #>> '{}' as created_at, u.name as user_name, s.name as supplier_name
    from movements m
    join products p on p.id = m.product_id
    join suppliers s on s.id = p.supplier_id
    left join users u on u.id = m.user_id
    where m.kind = 'count'
    order by m.created_at desc limit 1`;

  const recent = await sql<DeliveryRow[]>`
    ${deliverySelect()}
    order by d.delivered_on desc, d.id desc limit 5`;

  return { today, days, week, lastCount: lastCount ?? null, recent };
}

// ---------- Расход ----------

/** Сколько дней истории берём для среднего расхода. */
const LOOKBACK_DAYS = 28;
/** Минимальный промежуток между пересчётами, чтобы считать расход в день. */
const MIN_SPAN_DAYS = 0.75;

export type ProductEx = Product & {
  /** Средний расход в день (null — пока мало данных). */
  rate: number | null;
  /** На сколько дней хватит остатка при текущем расходе. */
  days_left: number | null;
  /** Ушло за последние 7 дней (по пересчётам). */
  used_7d: number;
  /** За сколько дней посчитан средний расход. */
  span_days: number;
};

/**
 * Расход считается по пересчётам: при каждом пересчёте
 * delta = факт − (прошлый остаток + поставки), то есть минус расход.
 * Первый пересчёт позиции (baseline) и самый ранний в окне — точки отсчёта.
 */
export const getProductsEx = cache(async (): Promise<ProductEx[]> => {
  const [products, stats] = await Promise.all([
    getProducts(),
    sql<{ product_id: number; span_days: number; used: number; used_7d: number }[]>`
      with ev as (
        select product_id, created_at, delta, baseline,
               row_number() over (partition by product_id order by created_at, id) as rn
        from movements
        where kind in ('count', 'adjust')
          and created_at > now() - make_interval(days => ${LOOKBACK_DAYS}::int)
      )
      select product_id,
             extract(epoch from max(created_at) - min(created_at)) / 86400.0 as span_days,
             coalesce(sum(-delta) filter (where rn > 1 and not baseline), 0) as used,
             coalesce(sum(-delta) filter (where rn > 1 and not baseline
                                          and created_at > now() - interval '7 days'), 0) as used_7d
      from ev
      group by product_id`,
  ]);
  const byId = new Map(stats.map((s) => [s.product_id, s]));
  return products.map((p) => {
    const s = byId.get(p.id);
    const span = s ? Number(s.span_days) : 0;
    const rate = s && span >= MIN_SPAN_DAYS ? Math.max(0, Number(s.used)) / span : null;
    return {
      ...p,
      rate,
      days_left: rate && rate > 0 ? Math.max(0, p.stock) / rate : null,
      used_7d: s ? Math.max(0, Number(s.used_7d)) : 0,
      span_days: span,
    };
  });
});

export type SupplierCount = {
  supplier_id: number;
  last_at: string | null;
  user_name: string | null;
  /** Сколько дней назад был последний пересчёт (по часовому поясу точки). */
  days_ago: number | null;
};

/** Последний пересчёт по каждому поставщику. */
export const getSupplierCounts = cache(async (): Promise<SupplierCount[]> => {
  const today = todayIso();
  return sql<SupplierCount[]>`
    select s.id as supplier_id,
           to_json(lc.created_at) #>> '{}' as last_at,
           lc.user_name,
           (${today}::date - (lc.created_at at time zone ${TZ})::date)::int as days_ago
    from suppliers s
    left join lateral (
      select m.created_at, u.name as user_name
      from movements m
      join products p on p.id = m.product_id
      left join users u on u.id = m.user_id
      where p.supplier_id = s.id and m.kind = 'count'
      order by m.created_at desc
      limit 1
    ) lc on true
    order by s.sort, s.id`;
});

/** Обычный промежуток между поставками от поставщика, в днях (медиана за 60 дней). */
export async function getDeliveryIntervals(): Promise<Map<number, number>> {
  const today = todayIso();
  const rows = await sql<{ supplier_id: number; days: number }[]>`
    select supplier_id, percentile_cont(0.5) within group (order by gap) as days
    from (
      select supplier_id, delivered_on - lag(delivered_on) over (partition by supplier_id order by delivered_on) as gap
      from (select distinct supplier_id, delivered_on from deliveries
            where delivered_on > ${today}::date - 60) x
    ) y
    where gap is not null
    group by supplier_id`;
  return new Map(rows.map((r) => [r.supplier_id, Number(r.days)]));
}

export type ConsumptionDay = { product_id: number; day: string; used: number };

/**
 * Расход по дням за период (по дню пересчёта, в часовом поясе точки).
 * Точки отсчёта (baseline) не учитываются.
 */
export async function getConsumptionDays(days: number): Promise<{ from: string; rows: ConsumptionDay[]; counts: number }> {
  const today = todayIso();
  const rows = await sql<ConsumptionDay[]>`
    select product_id,
           to_char((created_at at time zone ${TZ})::date, 'YYYY-MM-DD') as day,
           sum(-delta) as used
    from movements
    where kind in ('count', 'adjust') and not baseline
      and (created_at at time zone ${TZ})::date > ${today}::date - ${days}::int
    group by 1, 2`;
  const [{ from, counts }] = await sql<{ from: string; counts: number }[]>`
    select to_char(${today}::date - ${days - 1}::int, 'YYYY-MM-DD') as from,
           (select count(distinct ((m.created_at at time zone ${TZ})::date, p.supplier_id))::int
            from movements m join products p on p.id = m.product_id
            where m.kind = 'count'
              and (m.created_at at time zone ${TZ})::date > ${today}::date - ${days}::int) as counts`;
  return { from, rows: rows.map((r) => ({ ...r, used: Number(r.used) })), counts };
}
