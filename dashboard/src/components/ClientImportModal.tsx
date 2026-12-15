'use client'

import { useEffect, useRef, useState } from 'react'
import { parseCsv, rowsToClients, SAMPLE_CSV, type ImportRow } from '@/lib/csv'
import { countClients } from '@/lib/labels'

interface Props {
  onClose: () => void
  onImported: () => void
}

type Step = 'choose' | 'preview' | 'importing' | 'done'

export default function ClientImportModal({ onClose, onImported }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [step, setStep] = useState<Step>('choose')
  const [rows, setRows] = useState<ImportRow[]>([])
  const [fileError, setFileError] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [failed, setFailed] = useState<{ row: ImportRow; reason: string }[]>([])

  useEffect(() => { dialogRef.current?.showModal() }, [])

  const valid = rows.filter((r) => r.errors.length === 0)
  const invalid = rows.length - valid.length

  async function onFile(file: File | undefined) {
    setFileError(null)
    if (!file) return
    try {
      const text = await file.text()
      const { clients, missingColumns } = rowsToClients(parseCsv(text))
      if (missingColumns.length) {
        setFileError(`Faltan columnas obligatorias: ${missingColumns.join(', ')}. Descarga el ejemplo para ver el formato.`)
        return
      }
      if (clients.length === 0) {
        setFileError('El archivo no tiene filas de clientes.')
        return
      }
      setRows(clients)
      setStep('preview')
    } catch {
      setFileError('No se ha podido leer el archivo. Comprueba que es un CSV.')
    }
  }

  function downloadSample() {
    const url = URL.createObjectURL(new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'ejemplo-clientes.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function runImport() {
    setStep('importing')
    setProgress(0)
    const errors: { row: ImportRow; reason: string }[] = []
    for (const [i, row] of valid.entries()) {
      try {
        const res = await fetch('/api/clients', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...row, errors: undefined, line: undefined }),
        })
        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          errors.push({ row, reason: data.error ?? `Error ${res.status}` })
        }
      } catch {
        errors.push({ row, reason: 'Sin conexión con el servidor' })
      }
      setProgress(i + 1)
    }
    setFailed(errors)
    setStep('done')
    if (errors.length < valid.length) onImported()
  }

  const imported = valid.length - failed.length

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => { if (e.target === dialogRef.current) onClose() }}
      className="fixed inset-0 z-50 m-0 h-full w-full max-h-full max-w-full bg-transparent p-0"
      aria-labelledby="import-title"
    >
      <div className="flex h-full w-full items-center justify-center p-4 bg-bg-dark/80 backdrop-blur-sm">
        <div className="w-full max-w-3xl border-[3px] border-border-heavy bg-bg-primary shadow-[12px_12px_0_0_rgba(10,10,10,1)] max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between px-6 py-4 border-b-2 border-border-heavy bg-bg-elevated">
            <h2 id="import-title" className="font-serif text-2xl font-bold">Importar clientes desde CSV</h2>
            <button onClick={onClose} aria-label="Cerrar" className="font-mono text-sm border border-border-heavy px-2 py-1 hover:bg-text-primary hover:text-bg-elevated cursor-pointer">✕</button>
          </div>

          <div className="p-6 overflow-y-auto flex-1">
            {step === 'choose' && (
              <div className="space-y-5">
                <p className="font-sans text-sm text-text-secondary leading-relaxed">
                  Sube un archivo CSV con una fila por cliente. Columnas obligatorias: <strong>cif</strong> y <strong>nombre</strong>.
                  Opcionales: cnae (varios separados por <code>|</code>), provincia, comunidad, tipo_entidad, regimen_fiscal, convenio y empleados.
                  Antes de guardar nada verás una vista previa.
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  <label className="font-mono text-xs font-bold uppercase tracking-widest bg-text-primary text-bg-elevated px-5 py-3 border border-text-primary hover:bg-bg-elevated hover:text-text-primary transition-colors cursor-pointer">
                    Elegir archivo CSV
                    <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
                  </label>
                  <button onClick={downloadSample} className="font-mono text-xs font-bold uppercase tracking-widest underline cursor-pointer">
                    Descargar ejemplo
                  </button>
                </div>
                {fileError && <p role="alert" className="p-3 text-sm font-bold text-accent-danger border border-accent-danger bg-accent-danger-bg">{fileError}</p>}
              </div>
            )}

            {step === 'preview' && (
              <div className="space-y-4">
                <p className="font-sans text-sm">
                  <strong>{countClients(valid.length)}</strong> listos para importar
                  {invalid > 0 && <> · <span className="text-accent-danger font-bold">{invalid} con errores (se omitirán)</span></>}.
                </p>
                <div className="overflow-x-auto border border-border-heavy bg-bg-elevated">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-bg-secondary font-mono uppercase tracking-widest text-[10px]">
                      <tr><th className="p-2">Fila</th><th className="p-2">CIF</th><th className="p-2">Nombre</th><th className="p-2">CNAE</th><th className="p-2">Provincia</th><th className="p-2">Estado</th></tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.line} className={`border-t border-border-light ${r.errors.length ? 'bg-accent-danger-bg' : ''}`}>
                          <td className="p-2 font-mono">{r.line}</td>
                          <td className="p-2 font-mono">{r.cif || '—'}</td>
                          <td className="p-2">{r.name || '—'}</td>
                          <td className="p-2 font-mono">{r.cnaeCodes.join(', ') || '—'}</td>
                          <td className="p-2">{r.provincia ?? '—'}</td>
                          <td className="p-2">{r.errors.length ? <span className="text-accent-danger font-bold">{r.errors.join('; ')}</span> : <span className="text-accent-success font-bold">Correcto</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {step === 'importing' && (
              <p role="status" className="font-mono text-sm uppercase tracking-widest">Importando {progress} de {valid.length}…</p>
            )}

            {step === 'done' && (
              <div className="space-y-4">
                <p role="status" className="font-serif text-2xl font-bold">
                  {imported > 0 ? `Se han importado ${countClients(imported)}.` : 'No se ha importado ningún cliente.'}
                </p>
                {failed.length > 0 && (
                  <div role="alert" className="border border-accent-danger bg-accent-danger-bg p-4 text-sm">
                    <p className="font-bold text-accent-danger mb-2">{failed.length} no se han podido guardar:</p>
                    <ul className="list-disc pl-5">
                      {failed.map(({ row, reason }) => <li key={row.line}>Fila {row.line} ({row.name}): {reason}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-4 px-6 py-4 border-t-2 border-border-heavy bg-bg-elevated">
            {step === 'preview' && (
              <>
                <button onClick={() => { setStep('choose'); setRows([]) }} className="font-mono text-xs uppercase tracking-widest font-bold text-text-secondary hover:text-text-primary cursor-pointer">Elegir otro archivo</button>
                <button
                  onClick={runImport}
                  disabled={valid.length === 0}
                  className="bg-text-primary text-bg-elevated font-mono text-xs font-bold uppercase tracking-widest px-6 py-3 border border-text-primary hover:bg-bg-elevated hover:text-text-primary transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Importar {countClients(valid.length)}
                </button>
              </>
            )}
            {step === 'done' && (
              <button onClick={onClose} className="bg-text-primary text-bg-elevated font-mono text-xs font-bold uppercase tracking-widest px-6 py-3 border border-text-primary cursor-pointer">Cerrar</button>
            )}
          </div>
        </div>
      </div>
    </dialog>
  )
}
