export function CorporatePreview() {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#060913] bg-tech-grid-dark text-right">
      <div className="h-[2px] w-full bg-gradient-to-l from-transparent via-blue-500 to-transparent" />
      <div className="flex items-center justify-between border-b border-slate-800/90 bg-[#080d1a]/90 px-3 py-2">
        <span className="text-[11px] font-bold text-white">Obsidian Tech</span>
        <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.9)]" />
      </div>
      <div className="grid grid-cols-2 gap-2 p-2.5">
        <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#0c1324] p-1.5">
          <div className="mb-1.5 h-8 rounded bg-gradient-to-b from-white to-slate-100" />
          <div className="h-2 w-3/4 rounded bg-slate-200" />
          <div className="mt-1.5 h-2 w-1/2 rounded bg-sky-400/90" />
        </div>
        <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#0c1324] p-1.5">
          <div className="mb-1.5 h-8 rounded bg-gradient-to-b from-white to-slate-100" />
          <div className="h-2 w-3/4 rounded bg-slate-200" />
          <div className="mt-1.5 h-2 w-1/2 rounded bg-sky-400/90" />
        </div>
      </div>
    </div>
  );
}
