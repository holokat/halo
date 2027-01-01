import { IconDotGrid2x3 as GripVertical } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconDotGrid2x3'
import { Drawer, DrawerContent, DrawerTrigger } from '@/components/ui/drawer'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { useFavoriteRelays } from '@/providers/FavoriteRelaysProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { TRelaySet } from '@/types'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import DrawerMenuItem from '../DrawerMenuItem'
import RelayUrls from './RelayUrl'
import { useRelaySetsSettingComponent } from './provider'

export default function RelaySet({ relaySet }: { relaySet: TRelaySet }) {
  const { t } = useTranslation()
  const { expandedRelaySetId } = useRelaySetsSettingComponent()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: relaySet.id
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1
  }

  return (
    <div ref={setNodeRef} style={style} className="bg-background">
      <div className="q-line">
        <span className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            className="q-grip"
            aria-label={t('Move {{name}}', { name: relaySet.name, defaultValue: 'Move {{name}}' })}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="size-4" />
          </button>
          <RelaySetName relaySet={relaySet} />
        </span>
        <div className="q-row">
          <RelayUrlsExpandToggle relaySetId={relaySet.id}>
            {t('n relays', { n: relaySet.relayUrls.length })}
          </RelayUrlsExpandToggle>
          <RelaySetOptions relaySet={relaySet} />
        </div>
      </div>
      {expandedRelaySetId === relaySet.id && (
        <div className="pb-5 ps-9">
          <RelayUrls relaySetId={relaySet.id} />
        </div>
      )}
    </div>
  )
}

function RelaySetName({ relaySet }: { relaySet: TRelaySet }) {
  const [newSetName, setNewSetName] = useState(relaySet.name)
  const { updateRelaySet } = useFavoriteRelays()
  const { renamingRelaySetId, setRenamingRelaySetId } = useRelaySetsSettingComponent()

  const saveNewRelaySetName = () => {
    if (relaySet.name === newSetName) {
      return setRenamingRelaySetId(null)
    }
    updateRelaySet({ ...relaySet, name: newSetName })
    setRenamingRelaySetId(null)
  }

  const handleRenameInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewSetName(e.target.value)
  }

  const handleRenameInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      saveNewRelaySetName()
    }
  }

  return renamingRelaySetId === relaySet.id ? (
    <Input
      value={newSetName}
      onChange={handleRenameInputChange}
      onBlur={saveNewRelaySetName}
      onKeyDown={handleRenameInputKeyDown}
      className="w-48"
      autoFocus
    />
  ) : (
    <span className="truncate">{relaySet.name}</span>
  )
}

function RelayUrlsExpandToggle({
  relaySetId,
  children
}: {
  relaySetId: string
  children: React.ReactNode
}) {
  const { expandedRelaySetId, setExpandedRelaySetId } = useRelaySetsSettingComponent()
  return (
    <button
      type="button"
      className="q-w"
      aria-expanded={expandedRelaySetId === relaySetId}
      onClick={() => setExpandedRelaySetId((pre) => (pre === relaySetId ? null : relaySetId))}
    >
      {children}
    </button>
  )
}

function RelaySetOptions({ relaySet }: { relaySet: TRelaySet }) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const { deleteRelaySet } = useFavoriteRelays()
  const { setRenamingRelaySetId } = useRelaySetsSettingComponent()
  const [copied, setCopied] = useState(false)

  const trigger = (
    <button type="button" className="q-w">
      {t('More')}
    </button>
  )

  const rename = () => {
    setRenamingRelaySetId(relaySet.id)
  }

  const copyShareLink = () => {
    navigator.clipboard.writeText(
      `${window.location.origin}/?${relaySet.relayUrls.map((url) => 'r=' + encodeURIComponent(url)).join('&')}`
    )
    toast.success(t('Share link copied to clipboard'))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (isSmallScreen) {
    return (
      <Drawer>
        <DrawerTrigger asChild>{trigger}</DrawerTrigger>
        <DrawerContent label={t('More')}>
          <div className="py-2">
            <DrawerMenuItem onClick={rename}>{t('Rename')}</DrawerMenuItem>
            <DrawerMenuItem onClick={copyShareLink}>{t('Copy share link')}</DrawerMenuItem>
            <DrawerMenuItem onClick={() => deleteRelaySet(relaySet.id)}>
              {t('Delete')}
            </DrawerMenuItem>
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onClick={rename}>{t('Rename')}</DropdownMenuItem>
        <DropdownMenuItem onClick={copyShareLink}>{t('Copy share link')}</DropdownMenuItem>
        <DropdownMenuItem onClick={() => deleteRelaySet(relaySet.id)}>
          {t('Delete')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
