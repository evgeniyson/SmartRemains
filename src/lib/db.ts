import "server-only";
import postgres from "postgres";

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;

export const hasDatabase = Boolean(url);

function createClient() {
  return postgres(url ?? "postgres://localhost/unconfigured", {
    max: 5,
    idle_timeout: 20,
    connect_timeout: 15,
    query_timeout: 25,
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
const g = globalThis as unknown as { __sql?: Sql };

export const sql: Sql = g.__sql ?? createClient();
if (process.env.NODE_ENV !== "production") g.__sql = sql;
