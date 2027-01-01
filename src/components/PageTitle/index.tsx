import { CSSProperties, ReactNode } from 'react'

/** Joined scripts such as Arabic fall apart when their letters are separated. */
const SEPARATE_LETTERS = /^[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{N}\p{P}\p{Zs}]+$/u
const MAX_LETTERS = 28

/** A page's name, which rises into place letter by letter each time the page opens. */
export default function PageTitle({ children }: { children: ReactNode }) {
  if (typeof children !== 'string') return <h1 className="q-title">{children}</h1>

  const byLetter = children.length <= MAX_LETTERS && SEPARATE_LETTERS.test(children)
  let order = 0
  return (
    <h1 className="q-title" aria-label={children}>
      {children.split(' ').map((word, index) => (
        <span key={index} aria-hidden>
          {index > 0 && ' '}
          <span className="q-rise">
            {(byLetter ? Array.from(word) : [word]).map((part, i) => (
              <span key={i} style={{ '--i': order++ } as CSSProperties}>
                {part}
              </span>
            ))}
          </span>
        </span>
      ))}
    </h1>
  )
}
