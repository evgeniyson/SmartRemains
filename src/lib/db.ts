import "server-only";
import postgres from "postgres";
import { waitUntil } from "@vercel/functions";

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;

export const hasDatabase = Boolean(url);

/** Через сколько секунд простоя соединение с базой закрывается. */
const IDLE_TIMEOUT = 5;
/** Размер пула. Мёртвыми могут оказаться все соединения сразу, отсюда и число повторов. */
const MAX_CONNECTIONS = 5;

function createClient() {
  return postgres(url ?? "postgres://localhost/unconfigured", {
    max: MAX_CONNECTIONS,
    idle_timeout: IDLE_TIMEOUT,
    connect_timeout: 15,
    // Совместимо с пулером Supabase/Neon в transaction mode.
    prepare: false,
    ...(url?.includes("pooler.supabase.com") ? { max_pipeline: 1 } : {}),
    onnotice: () => {},
    types: {
      // numeric -> number (по умолчанию postgres.js отдаёт строку)
      numeric: {
        to: 1700,
        from: [1700],
        serialize: (x: number) => String(x),
        parse: (x: string) => Number(x),
      },
      // date -> 'YYYY-MM-DD' без сдвига часового пояса
      date: {
        to: 1082,
        from: [1082],
        serialize: (x: string) => x,
        parse: (x: string) => x,
      },
    },
  });
}

type Sql = ReturnType<typeof createClient>;

// ---------------------------------------------------------------------------
// Работа на Vercel.
//
// Vercel замораживает функцию сразу после ответа. Открытые соединения с базой
// за это время умирают, а после «разморозки» первый запрос в такое соединение
// падает (ECONNRESET / CONNECTION_CLOSED), и страница выдаёт ошибку.
//
// 1. holdUntilIdle: держим функцию живой, пока postgres.js сам не закроет
//    простаивающие соединения (так же делает attachDatabasePool из
//    @vercel/functions, который не умеет работать с postgres.js).
// 2. Если соединение всё-таки оказалось мёртвым, запрос повторяется на другом
//    (мёртвое соединение падает за миллисекунды и выбрасывается из пула).
//    Транзакция повторяется, только если она даже не успела начаться.
// ---------------------------------------------------------------------------

let pending: { timer: ReturnType<typeof setTimeout>; resolve: () => void } | null = null;

function holdUntilIdle() {
  if (!process.env.VERCEL) return;
  if (pending) {
    clearTimeout(pending.timer);
    pending.resolve();
  }
  waitUntil(
    new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        if (pending?.timer === timer) pending = null;
        resolve();
      }, IDLE_TIMEOUT * 1000 + 1500);
      pending = { timer, resolve };
    }),
  );
}

const TRANSIENT = new Set([
  "CONNECTION_CLOSED",
  "CONNECTION_DESTROYED",
  "ECONNRESET",
  "EPIPE",
  "ETIMEDOUT",
  "57P01", // admin_shutdown
  "08003", // connection_does_not_exist
  "08006", // connection_failure
]);

function isTransient(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && TRANSIENT.has(code);
}

type Thenable = { then: (onFulfilled?: unknown, onRejected?: unknown) => Promise<unknown> };

function wrap(raw: Sql): Sql {
  return new Proxy(raw, {
    apply(target, thisArg, args: unknown[]) {
      const query = Reflect.apply(target, thisArg, args) as Thenable;
      const tagged = Array.isArray(args[0]) && "raw" in (args[0] as object);
      if (!tagged) return query; // sql(array) и прочие хелперы — не запросы
      holdUntilIdle();
      // Фрагменты (sql`...` внутри другого запроса) никогда не await-ятся,
      // поэтому повтор срабатывает только для самостоятельных запросов.
      const run = query.then.bind(query);
      const retry = (error: unknown, left: number): Promise<unknown> =>
        left > 0 && isTransient(error)
          ? (Reflect.apply(target, thisArg, args) as Thenable).then(undefined, (e: unknown) => retry(e, left - 1))
          : Promise.reject(error);
      query.then = (onFulfilled, onRejected) =>
        run()
          .catch((error) => retry(error, MAX_CONNECTIONS))
          .then(onFulfilled as never, onRejected as never);
      return query;
    },
    get(target, prop, receiver) {
      if (prop !== "begin") return Reflect.get(target, prop, receiver);
      return (...args: unknown[]) => {
        const fn = args[args.length - 1] as (tx: unknown) => unknown;
        let started = false;
        const tracked = [...args.slice(0, -1), (tx: unknown) => ((started = true), fn(tx))];
        const begin = target.begin as unknown as (...a: unknown[]) => Promise<unknown>;
        const attempt = (left: number): Promise<unknown> =>
          begin(...tracked).catch((error) => {
            if (!started && left > 0 && isTransient(error)) return attempt(left - 1);
            throw error;
          });
        holdUntilIdle();
        return attempt(MAX_CONNECTIONS).finally(holdUntilIdle);
      };
    },
  });
}

const g = globalThis as unknown as { __sql?: Sql };

export const sql: Sql = g.__sql ?? wrap(createClient());
if (process.env.NODE_ENV !== "production") g.__sql = sql;
