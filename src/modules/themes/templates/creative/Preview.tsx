export function CreativePreview() {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-300 bg-[#f2f6fc] bg-tech-dots-light text-right">
      <div className="h-[2px] w-full bg-gradient-to-l from-blue-600 via-sky-400 to-blue-700" />
      <div className="flex items-center justify-between bg-[#050811] px-3 py-2 text-white">
        <span className="text-[11px] font-bold">Cyber Contrast</span>
        <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
      </div>
      <div className="grid grid-cols-2 gap-2 p-2.5">
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="h-8 bg-slate-100" />
          <div className="p-1.5">
            <div className="h-2 w-3/4 rounded bg-[#0a1020]" />
          </div>
          <div className="bg-[#0a1020] px-1.5 py-1">
            <div className="h-1.5 w-1/2 rounded bg-sky-400" />
          </div>
        </div>
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="h-8 bg-slate-100" />
          <div className="p-1.5">
            <div className="h-2 w-3/4 rounded bg-[#0a1020]" />
          </div>
          <div className="bg-[#0a1020] px-1.5 py-1">
            <div className="h-1.5 w-1/2 rounded bg-sky-400" />
          </div>
        </div>
      </div>
    </div>
  );
}
