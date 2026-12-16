export default function Loading() {
  return (
    <main id="main-content" className="mesa-wrap mesa-loading" aria-busy="true" aria-label="Cargando">
      <div className="mesa-skel" style={{ width: '30%' }} />
      <div className="mesa-skel" style={{ width: '70%', height: 36 }} />
      <div className="mesa-skel" style={{ width: '45%' }} />
    </main>
  )
}
