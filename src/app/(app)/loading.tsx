export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Загружаем…</span>
      <div className="mb-6">
        <div className="skeleton mb-3 h-3 w-24 rounded-full" />
        <div className="skeleton h-9 w-56 rounded-xl md:h-11 md:w-72" />
        <div className="skeleton mt-3 h-3.5 w-80 max-w-full rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="skeleton h-[104px] rounded-[16px]" />
        ))}
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton h-[132px] rounded-[16px]" />
        ))}
      </div>
    </div>
  );
}
