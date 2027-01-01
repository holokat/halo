import { useSecondaryPage } from '@/PageManager'
import { CSSProperties, useEffect, useRef } from 'react'
import { SETTINGS_PAGES, type TSettingsPage } from './pages'

const CHANGED = 'halo:setting-changed'
const COUNT = SETTINGS_PAGES.length

/** Something was changed: the rings beside the page answer. */
export const settingChanged = () => window.dispatchEvent(new Event(CHANGED))

const ringAt = (index: number) => {
  // The first page is the halo at the top. The others widen on their way down.
  const t = index / (COUNT - 1)
  return { y: 134 + t * 356, radius: 84 + t * 34, weight: 44 + t * 8 }
}

/**
 * The logo's rising rings, one for each settings page. Pointing at a page lifts its ring out of the
 * tower, and the halo on top shows what it is for. On a page, they all wear its colour.
 */
export default function SettingsStage({
  page,
  aimed,
  onAim
}: {
  page?: TSettingsPage
  aimed?: TSettingsPage
  onAim?: (page?: TSettingsPage) => void
}) {
  const { push } = useSecondaryPage()
  const ref = useRef<SVGSVGElement>(null)
  const shown = SETTINGS_PAGES.find(({ key }) => key === (page ?? aimed))
  const place = shown && !page ? SETTINGS_PAGES.indexOf(shown) : -1
  const Icon = shown?.icon

  useEffect(() => {
    const pulse = () => {
      ref.current?.querySelectorAll('.s-ring > circle').forEach((ring, index) => {
        ring.animate(
          [
            { transform: 'none' },
            { transform: 'translateY(-15px) scale(1.05)', offset: 0.35 },
            { transform: 'none' }
          ],
          {
            duration: 520,
            delay: index * 28,
            easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)'
          }
        )
      })
    }
    window.addEventListener(CHANGED, pulse)
    return () => window.removeEventListener(CHANGED, pulse)
  }, [])

  return (
    <div
      className="s-stage"
      data-page={!!page}
      style={{ '--s': shown?.color } as CSSProperties}
      aria-hidden
      onPointerLeave={() => onAim?.()}
    >
      <svg ref={ref} viewBox="0 0 300 640">
        {SETTINGS_PAGES.map(({ key, color, to }, index) => {
          const { y, radius, weight } = ringAt(index)
          return (
            <g
              key={key}
              className="s-ring"
              data-up={place >= 0 && index <= place}
              style={{ '--ring': color, '--i': index } as CSSProperties}
              onPointerEnter={() => onAim?.(key)}
              onClick={() => key !== page && push(to())}
            >
              <circle cx={150} cy={y} r={radius} strokeWidth={weight} />
            </g>
          )
        }).reverse()}
      </svg>
      <span className="s-stage-icon" data-up={place >= 0} key={shown?.key}>
        {Icon && <Icon />}
      </span>
    </div>
  )
}
