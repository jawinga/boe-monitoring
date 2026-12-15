export default function Footer() {
  return (
    <footer className="mt-24 bg-bg-dark text-text-inverse">
      <div className="mx-auto flex max-w-[1240px] flex-col items-start justify-between gap-6 px-6 py-14 md:flex-row md:items-end">
        <div>
          <p className="font-display text-4xl font-extrabold leading-none">
            opeflux<span className="text-ochre">.</span>
          </p>
          <p className="mt-3 max-w-sm text-base text-peach">
            Cada mañana te contamos qué ha cambiado en el BOE y a qué clientes tuyos les toca.
          </p>
        </div>
        <p className="text-sm text-peach">© {new Date().getFullYear()} Opeflux · Hecho para gestorías</p>
      </div>
    </footer>
  )
}
