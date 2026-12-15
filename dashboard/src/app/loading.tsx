export default function Loading() {
  return (
    <main className="min-h-screen bg-slate-50">
      {/* Navbar skeleton */}
      <div className="sticky top-0 z-50 bg-accent ">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
          <div className="h-8 w-24 animate-pulse rounded-[5px] bg-white/15" />
          <div className="hidden gap-1 md:flex">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-7 w-20 animate-pulse rounded-[5px] bg-white/10" />
            ))}
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden h-4 w-40 animate-pulse rounded-[4px] bg-white/10 lg:block" />
            <div className="h-8 w-8 animate-pulse rounded-full bg-white/15" />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl space-y-8 px-6 py-8">
        {/* Header skeleton */}
        <div>
          <div className="h-7 w-40 animate-pulse rounded-[4px] bg-slate-200" />
          <div className="mt-2 h-4 w-64 animate-pulse rounded-[4px] bg-slate-200" />
          <div className="mt-2 h-4 w-80 animate-pulse rounded-[4px] bg-slate-200" />
        </div>

        {/* Stats row skeleton */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="rounded-[5px] border border-slate-200 bg-white p-6 "
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="h-3 w-24 animate-pulse rounded-[4px] bg-slate-200" />
                <div className="h-5 w-5 animate-pulse rounded-[4px] bg-slate-200" />
              </div>
              <div className="h-8 w-16 animate-pulse rounded-[4px] bg-slate-200" />
              <div className="mt-2 h-3 w-20 animate-pulse rounded-[4px] bg-slate-200" />
            </div>
          ))}
        </div>

        {/* Content skeleton */}
        <div className="space-y-4">
          <div className="h-5 w-48 animate-pulse rounded-[4px] bg-slate-200" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-[5px] border border-slate-200 bg-white p-4 "
              >
                <div className="mb-2 h-4 w-32 animate-pulse rounded-[4px] bg-slate-200" />
                <div className="mb-3 h-3 w-full animate-pulse rounded-[4px] bg-slate-200" />
                <div className="h-3 w-24 animate-pulse rounded-[4px] bg-slate-200" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}
