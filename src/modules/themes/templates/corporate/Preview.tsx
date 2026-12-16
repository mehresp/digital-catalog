export function CorporatePreview() {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100 text-right">
      <div className="bg-slate-900 px-3 py-2 text-xs font-bold text-white">قالب رسمی</div>
      <div className="grid grid-cols-2 gap-2 p-2.5">
        <div className="rounded border border-slate-200 bg-white p-2">
          <div className="mb-1.5 h-8 rounded bg-slate-200" />
          <div className="h-2 w-3/4 rounded bg-slate-700" />
          <div className="mt-1 h-2 w-1/2 rounded bg-slate-400" />
        </div>
        <div className="rounded border border-slate-200 bg-white p-2">
          <div className="mb-1.5 h-8 rounded bg-slate-200" />
          <div className="h-2 w-3/4 rounded bg-slate-700" />
          <div className="mt-1 h-2 w-1/2 rounded bg-slate-400" />
        </div>
      </div>
    </div>
  );
}
