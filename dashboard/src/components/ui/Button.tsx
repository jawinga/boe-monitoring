import Link from 'next/link'
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import s from './ui.module.css'
import { cx } from './cx'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

interface CommonProps {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Full-width block button. */
  block?: boolean
  children: ReactNode
}

function classes({ variant = 'secondary', size = 'md', block }: CommonProps): string {
  return cx(s.btn, s[variant], size !== 'md' && s[size], block && s.block)
}

export interface ButtonProps extends CommonProps, Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Shows a spinner, sets aria-busy and ignores clicks. Keep the label meaningful. */
  loading?: boolean
}

export function Button({ variant, size, block, loading, disabled, className, type = 'button', children, onClick, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      // aria-disabled while loading keeps focus; real `disabled` otherwise.
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      onClick={loading ? (e) => e.preventDefault() : onClick}
      className={cx(classes({ variant, size, block, children }), className)}
    >
      {loading && <span className={s.spinner} aria-hidden="true" />}
      {children}
    </button>
  )
}

export interface LinkButtonProps extends CommonProps, Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children' | 'href'> {
  href: string
  /** Opens in a new tab and appends a screen-reader hint. */
  external?: boolean
}

/** Anchor styled as a button. Internal hrefs use next/link. */
export function LinkButton({ variant, size, block, href, external, className, children, ...rest }: LinkButtonProps) {
  const cls = cx(classes({ variant, size, block, children }), className)
  if (external) {
    return (
      <a {...rest} href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {children}
        <span aria-hidden="true">↗</span>
        <span className={s.srOnly}> (se abre en una pestaña nueva)</span>
      </a>
    )
  }
  return (
    <Link {...rest} href={href} className={cls}>
      {children}
    </Link>
  )
}
