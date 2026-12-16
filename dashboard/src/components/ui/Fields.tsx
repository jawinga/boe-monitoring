'use client'

import { useId } from 'react'
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import s from './ui.module.css'
import { cx } from './cx'

export interface ControlA11y {
  id: string
  'aria-describedby'?: string
  'aria-invalid'?: true
  'aria-required'?: true
}

export interface FieldProps {
  label: ReactNode
  hint?: ReactNode
  /** Error text. Presence marks the control invalid and links it via aria-describedby. */
  error?: ReactNode
  required?: boolean
  /** Shows "(opcional)" next to the label. */
  optional?: boolean
  id?: string
  className?: string
  /** Render-prop: spread the received props on your own control. */
  children: (control: ControlA11y) => ReactNode
}

/** Label + hint + error wiring around any control. */
export function Field({ label, hint, error, required, optional, id, className, children }: FieldProps) {
  const auto = useId()
  const cid = id ?? `f${auto.replace(/:/g, '')}`
  const hintId = hint ? `${cid}-hint` : undefined
  const errId = error ? `${cid}-err` : undefined
  const describedBy = [hintId, errId].filter(Boolean).join(' ') || undefined
  return (
    <div className={cx(s.field, className)}>
      <label htmlFor={cid} className={s.label}>
        {label}
        {optional && <span className={s.optional}> (opcional)</span>}
      </label>
      {children({ id: cid, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined, 'aria-required': required ? true : undefined })}
      {hint && <p id={hintId} className={s.hint}>{hint}</p>}
      {error && <p id={errId} className={s.error}>{error}</p>}
    </div>
  )
}

type Shared = Pick<FieldProps, 'label' | 'hint' | 'error' | 'optional'>

export interface InputProps extends Shared, InputHTMLAttributes<HTMLInputElement> {
  small?: boolean
  wrapperClassName?: string
}

export function Input({ label, hint, error, optional, small, wrapperClassName, className, id, required, ...rest }: InputProps) {
  return (
    <Field label={label} hint={hint} error={error} optional={optional} required={required} id={id} className={wrapperClassName}>
      {(c) => <input {...rest} {...c} required={required} className={cx(s.control, small && s.sm, className)} />}
    </Field>
  )
}

export interface TextareaProps extends Shared, TextareaHTMLAttributes<HTMLTextAreaElement> {
  wrapperClassName?: string
}

export function Textarea({ label, hint, error, optional, wrapperClassName, className, id, required, ...rest }: TextareaProps) {
  return (
    <Field label={label} hint={hint} error={error} optional={optional} required={required} id={id} className={wrapperClassName}>
      {(c) => <textarea {...rest} {...c} required={required} className={cx(s.control, className)} />}
    </Field>
  )
}

export interface SelectProps extends Shared, SelectHTMLAttributes<HTMLSelectElement> {
  small?: boolean
  wrapperClassName?: string
}

export function Select({ label, hint, error, optional, small, wrapperClassName, className, id, required, children, ...rest }: SelectProps) {
  return (
    <Field label={label} hint={hint} error={error} optional={optional} required={required} id={id} className={wrapperClassName}>
      {(c) => (
        <select {...rest} {...c} required={required} className={cx(s.control, small && s.sm, className)}>
          {children}
        </select>
      )}
    </Field>
  )
}

interface TickProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'children'> {
  label: ReactNode
  hint?: ReactNode
}

function Tick({ kind, label, hint, className, id, ...rest }: TickProps & { kind: 'checkbox' | 'radio' }) {
  const auto = useId()
  const cid = id ?? `t${auto.replace(/:/g, '')}`
  return (
    <div className={className}>
      <label htmlFor={cid} className={s.tickRow}>
        <input {...rest} id={cid} type={kind} className={s.tick} aria-describedby={hint ? `${cid}-hint` : undefined} />
        <span className={cx(s.tickBox, kind === 'radio' && s.radio)} aria-hidden="true" />
        <span className={s.tickText}>{label}</span>
      </label>
      {hint && <p id={`${cid}-hint`} className={s.hint} style={{ marginLeft: 28 }}>{hint}</p>}
    </div>
  )
}

export function Checkbox(props: TickProps) {
  return <Tick kind="checkbox" {...props} />
}

export function Radio(props: TickProps) {
  return <Tick kind="radio" {...props} />
}
