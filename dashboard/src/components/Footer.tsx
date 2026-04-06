export default function Footer() {
  return (
    <footer className="mt-24 border-t border-border-heavy bg-bg-elevated py-8">
      <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-6 md:flex-row">
        <div className="text-center md:text-left">
          <span className="font-serif text-xl font-bold tracking-tight text-text-primary uppercase flex items-center leading-none">
            OPE<span className="text-text-secondary font-normal italic">FLUX</span>
          </span>
          <p className="font-mono text-[10px] uppercase tracking-widest text-text-secondary mt-2">
            Monitor Normativo para Gestorías
          </p>
        </div>
        <div className="font-mono text-xs uppercase text-text-secondary text-right">
          <p>© {new Date().getFullYear()} Opeflux</p>
          <p className="mt-1">Edición Digital</p>
        </div>
      </div>
    </footer>
  )
}
