export default function Footer() {
  return (
    <footer className="mt-10 border-t border-border-light py-3">
      <div className="mx-auto flex max-w-[1560px] items-center justify-between px-4 font-mono text-[10px] text-text-muted">
        <span>opeflux · monitor normativo para gestorías</span>
        <span>© {new Date().getFullYear()}</span>
      </div>
    </footer>
  )
}
