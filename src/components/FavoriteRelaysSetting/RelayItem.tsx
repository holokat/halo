import { simplifyUrl } from '@/lib/url'
import { useTranslation } from 'react-i18next'
import { toRelay } from '@/lib/link'
import { SecondaryPageLink } from '@/PageManager'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { IconDotGrid2x3 as GripVertical } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconDotGrid2x3'
import RelayIcon from '../RelayIcon'
import RelayHealthBadge from '../RelayHealthBadge'
import SaveRelayDropdownMenu from '../SaveRelayDropdownMenu'

export default function RelayItem({ relay }: { relay: string }) {
  const { t } = useTranslation()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: relay
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1
  }

  return (
    <div className="q-line" ref={setNodeRef} style={style}>
      <span className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          className="q-grip"
          aria-label={t('Move {{name}}', {
            name: simplifyUrl(relay),
            defaultValue: 'Move {{name}}'
          })}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4" />
        </button>
        <SecondaryPageLink to={toRelay(relay)} className="s-relay">
          <RelayIcon url={relay} className="size-8" />
          <span>{simplifyUrl(relay)}</span>
        </SecondaryPageLink>
      </span>
      <div className="q-row">
        <RelayHealthBadge url={relay} />
        <SaveRelayDropdownMenu urls={[relay]} />
      </div>
    </div>
  )
}
