export function FriendlyPreview() {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#f8fafc] bg-tech-grid-light text-right">
      <div className="h-[2px] w-full bg-gradient-to-l from-transparent via-blue-600 to-transparent" />
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2">
        <span className="text-[11px] font-bold text-[#090d16]">Arctic Tech</span>
        <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
      </div>
      <div className="grid grid-cols-2 gap-2 p-2.5">
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white p-1.5 shadow-xs">
          <div className="mb-1.5 h-8 rounded bg-slate-100" />
          <div className="h-2 w-3/4 rounded bg-slate-800" />
          <div className="mt-1.5 h-2 w-1/2 rounded bg-blue-600" />
        </div>
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white p-1.5 shadow-xs">
          <div className="mb-1.5 h-8 rounded bg-slate-100" />
          <div className="h-2 w-3/4 rounded bg-slate-800" />
          <div className="mt-1.5 h-2 w-1/2 rounded bg-blue-600" />
        </div>
      </div>
    </div>
  );
}
