const NAV_LINKS = [
  { label: "Resumen", href: "/", active: true },
  { label: "Normativa", href: "/regulatory", active: false },
  { label: "Coincidencias", href: "/matches", active: false },
  { label: "Clientes", href: "/clients", active: false },
];

function OpefluxLogo() {
  return (
    <div className="flex items-center gap-2">
      {/* Stylised "O" mark */}
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
        <svg
          width="18"
          height="18"
          viewBox="0 0 18 18"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="9" cy="9" r="7" stroke="white" strokeWidth="2" />
          <circle cx="9" cy="9" r="3.5" fill="#fbbf24" />
        </svg>
      </div>
      <span className="text-lg font-bold tracking-tight">
        <span className="text-white">Ope</span>
        <span className="text-amber-400">flux</span>
      </span>
    </div>
  );
}

export default function Navbar() {
  const today = new Date();
  const dateLabel = today.toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <nav className="sticky top-0 z-50 bg-[#4a35c4] shadow-md" aria-label="Navegación principal">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
        <OpefluxLogo />

        {/* Nav links */}
        <ul className="hidden items-center gap-1 md:flex" role="list">
          {NAV_LINKS.map(({ label, href, active }) => (
            <li key={label}>
              <a
                href={href}
                aria-current={active ? "page" : undefined}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-white/15 text-white underline underline-offset-4"
                    : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                {label}
              </a>
            </li>
          ))}
        </ul>

        {/* Right slot: date + avatar */}
        <div className="flex items-center gap-4">
          <span className="hidden text-xs text-white/60 capitalize lg:block">
            {dateLabel}
          </span>
          <div
            className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-400 text-xs font-bold text-[#4a35c4]"
            aria-label="Perfil de usuario: Gestoría Ejemplo"
            role="img"
          >
            GE
          </div>
        </div>
      </div>
    </nav>
  );
}
