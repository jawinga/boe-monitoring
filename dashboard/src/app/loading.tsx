import { Card, Skeleton } from '@/components/ui'

export default function Loading() {
  return (
    <main className="min-h-screen bg-bg text-ink" role="status">
      <span className="sr-only">Cargando…</span>
      <div aria-hidden="true">
        <div className="border-b border-rule bg-surface">
          <div className="mx-auto flex max-w-[1180px] items-center justify-between px-4 py-3 sm:px-6">
            <Skeleton width={96} height={28} />
            <div className="hidden gap-2 md:flex">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} width={80} height={24} />
              ))}
            </div>
            <Skeleton width={32} height={32} style={{ borderRadius: '999px' }} />
          </div>
        </div>

        <div className="mx-auto max-w-[1180px] space-y-8 px-4 py-8 sm:px-6">
          <div className="flex flex-col gap-3">
            <Skeleton width={120} height={12} />
            <Skeleton width={280} height={36} />
            <Skeleton width="min(100%, 420px)" height={14} />
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <div className="flex flex-col gap-3">
                  <Skeleton width={96} height={12} />
                  <Skeleton width={64} height={32} />
                  <Skeleton width={80} height={12} />
                </div>
              </Card>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <div className="flex flex-col gap-3">
                  <Skeleton width={128} height={16} />
                  <Skeleton width="100%" height={12} />
                  <Skeleton width={96} height={12} />
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}
