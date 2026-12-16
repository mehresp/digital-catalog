export function FriendlyPreview() {
  return (
    <div className="overflow-hidden rounded-xl border border-amber-200 bg-amber-50 text-right">
      <div className="bg-amber-200/70 px-3 py-2 text-center text-xs font-bold text-amber-950">
        قالب صمیمی
      </div>
      <div className="grid grid-cols-2 gap-2 p-2.5">
        <div className="rounded-2xl bg-white p-2 shadow-xs ring-1 ring-amber-100">
          <div className="mb-1.5 h-8 rounded-xl bg-amber-100" />
          <div className="h-2 w-3/4 rounded-full bg-stone-700" />
          <div className="mt-1 h-2 w-1/2 rounded-full bg-amber-500" />
        </div>
        <div className="rounded-2xl bg-white p-2 shadow-xs ring-1 ring-amber-100">
          <div className="mb-1.5 h-8 rounded-xl bg-amber-100" />
          <div className="h-2 w-3/4 rounded-full bg-stone-700" />
          <div className="mt-1 h-2 w-1/2 rounded-full bg-amber-500" />
        </div>
      </div>
    </div>
  );
}
