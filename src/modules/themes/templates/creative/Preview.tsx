export function CreativePreview() {
  return (
    <div className="overflow-hidden rounded-xl border border-indigo-900 bg-indigo-950 text-right">
      <div className="bg-gradient-to-l from-indigo-900 to-violet-900 px-3 py-2 text-xs font-bold text-white">
        قالب خلاقانه
      </div>
      <div className="grid grid-cols-2 gap-2 p-2.5">
        <div className="rounded-lg border border-indigo-800 bg-indigo-900/70 p-2">
          <div className="mb-1.5 h-8 rounded bg-white/95" />
          <div className="h-2 w-3/4 rounded bg-white" />
          <div className="mt-1 h-2 w-1/2 rounded bg-rose-400" />
        </div>
        <div className="rounded-lg border border-indigo-800 bg-indigo-900/70 p-2">
          <div className="mb-1.5 h-8 rounded bg-white/95" />
          <div className="h-2 w-3/4 rounded bg-white" />
          <div className="mt-1 h-2 w-1/2 rounded bg-rose-400" />
        </div>
      </div>
    </div>
  );
}
