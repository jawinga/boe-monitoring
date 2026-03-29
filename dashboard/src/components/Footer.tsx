export default function Footer() {
  return (
    <footer
      className="mt-16 py-6"
      style={{ borderTop: '1px solid #e5e5e5', backgroundColor: '#ffffff' }}
    >
      <div
        className="mx-auto flex max-w-[1100px] flex-col items-center justify-between gap-2 px-6 text-sm md:flex-row"
        style={{ color: '#9ca3af' }}
      >
        <span>
          <span className="font-semibold" style={{ color: '#1a1a1a' }}>Ope</span>
          <span className="font-semibold" style={{ color: '#1E40AF' }}>flux</span>
          <span className="ml-1">— Monitor Normativo para Gestorías</span>
        </span>
        <span>© 2026 Opeflux · BOE/BORME Monitoring</span>
      </div>
    </footer>
  )
}
