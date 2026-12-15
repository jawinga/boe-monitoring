export default function Footer() {
  return (
    <footer className="mt-24 bg-bg-secondary py-10">
      <div className="mx-auto flex max-w-[1180px] flex-col items-center justify-between gap-3 px-6 text-center md:flex-row md:text-left">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-brand text-lg font-extrabold text-white">O</span>
          <div>
            <p className="font-extrabold text-text-primary">Opeflux</p>
            <p className="text-sm text-text-secondary">Su despacho, al día con el BOE</p>
          </div>
        </div>
        <p className="text-sm text-text-secondary">© {new Date().getFullYear()} Opeflux</p>
      </div>
    </footer>
  )
}
