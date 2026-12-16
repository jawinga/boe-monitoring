export default function Footer() {
  return (
    <footer className="mt-16 border-t border-rule bg-bg">
      <div className="mx-auto flex max-w-[1180px] flex-col gap-2 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="font-serif text-lg font-semibold text-ink" style={{ fontFamily: 'var(--ds-font-serif)' }}>
            Opeflux
          </p>
          <p className="mt-1 text-sm text-ink-2">Monitor normativo para gestorías</p>
        </div>
        <p className="font-mono text-xs text-muted">© {new Date().getFullYear()} Opeflux</p>
      </div>
    </footer>
  )
}
