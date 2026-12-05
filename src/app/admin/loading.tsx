export default function AdminLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat halaman admin"
      className="space-y-5 animate-pulse select-none"
    >
      {/* Skeleton Header Banner */}
      <div className="glass-card rounded-2xl sm:rounded-3xl p-5 sm:p-7 border border-slate-200/70 dark:border-white/[0.08] space-y-3">
        <div className="h-5 w-32 rounded-full bg-slate-200/80 dark:bg-slate-800/80" />
        <div className="h-8 w-64 max-w-full rounded-xl bg-slate-200/90 dark:bg-slate-800/90" />
        <div className="h-4 w-96 max-w-full rounded-lg bg-slate-200/60 dark:bg-slate-800/60" />
      </div>

      {/* Skeleton KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="glass-card rounded-2xl p-4 sm:p-5 border border-slate-200/70 dark:border-white/[0.08] space-y-2.5"
          >
            <div className="h-3.5 w-20 rounded bg-slate-200/70 dark:bg-slate-800/70" />
            <div className="h-7 w-16 rounded-lg bg-slate-200/90 dark:bg-slate-800/90" />
          </div>
        ))}
      </div>

      {/* Skeleton Main Content Area */}
      <div className="glass-card rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-slate-200/70 dark:border-white/[0.08] space-y-3.5">
        <div className="h-5 w-44 rounded-lg bg-slate-200/80 dark:bg-slate-800/80" />
        <div className="space-y-2.5 pt-1">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-14 w-full rounded-xl bg-slate-200/60 dark:bg-slate-800/60"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
