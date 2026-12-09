"use client";

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;
  return (
    <html lang="ru">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0e0e10",
          color: "#ededef",
          fontFamily: "system-ui, -apple-system, sans-serif",
          textAlign: "center",
          padding: 24,
        }}
      >
        <title>Ошибка — SmartRemains</title>
        <div style={{ maxWidth: 380 }}>
          <p style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Не удалось загрузить страницу</p>
          <p style={{ fontSize: 14, color: "#9a9aa3", margin: "8px 0 20px" }}>
            Скорее всего, на секунду пропала связь с сервером. Нажмите «Обновить».
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              background: "#3b82f6",
              color: "#fff",
              border: 0,
              borderRadius: 12,
              padding: "12px 22px",
              fontSize: 15,
              fontWeight: 500,
            }}
          >
            Обновить
          </button>
          {digest ? (
            <p style={{ fontSize: 11, color: "#6b6b74", marginTop: 20, fontFamily: "monospace" }}>Код ошибки: {digest}</p>
          ) : null}
        </div>
      </body>
    </html>
  );
}
