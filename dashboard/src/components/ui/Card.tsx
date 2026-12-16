import type { ElementType, HTMLAttributes, ReactNode } from 'react'
import s from './ui.module.css'
import { cx } from './cx'

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** Serif title. Rendered as heading level `headingLevel` (default h3). */
  title?: ReactNode
  /** Small mono label above the title. */
  kicker?: ReactNode
  /** Right-aligned slot in the header (badges, buttons). */
  headerAside?: ReactNode
  headingLevel?: 2 | 3 | 4
  /** Content below a hairline, on paper. */
  footer?: ReactNode
  /** 'accent' outlines the card in sello red: ONLY for deadline urgency. */
  tone?: 'default' | 'accent' | 'muted'
  raised?: boolean
  as?: ElementType
  /** Remove body padding (when the body is a list that manages its own). */
  flush?: boolean
}

export function Card({ title, kicker, headerAside, headingLevel = 3, footer, tone = 'default', raised, as: Tag = 'section', flush, className, children, ...rest }: CardProps) {
  const H = `h${headingLevel}` as 'h2' | 'h3' | 'h4'
  const hasHead = title || kicker || headerAside
  return (
    <Tag {...rest} className={cx(s.card, tone !== 'default' && s[tone], raised && s.raised, className)}>
      {hasHead && (
        <div className={s.cardHead}>
          <div style={{ minWidth: 0 }}>
            {kicker && <p className={s.cardKicker}>{kicker}</p>}
            {title && <H className={s.cardTitle}>{title}</H>}
          </div>
          {headerAside}
        </div>
      )}
      {flush ? children : <div className={s.cardBody}>{children}</div>}
      {footer && <div className={s.cardFoot}>{footer}</div>}
    </Tag>
  )
}

/** Alias: a Panel is a Card. */
export const Panel = Card
