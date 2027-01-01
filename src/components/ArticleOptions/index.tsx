import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import useDeferredAction from '@/hooks/useDeferredAction'
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription
} from '@/components/ui/drawer'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { Event, nip19 } from 'nostr-tools'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import RawEventDialog from './RawEventDialog'

interface ArticleOptionsProps {
  event: Event
}

export default function ArticleOptions({ event }: ArticleOptionsProps) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const [isRawEventDialogOpen, setIsRawEventDialogOpen] = useState(false)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const deferAction = useDeferredAction()

  const getArticleUrl = () => {
    const noteId = nip19.naddrEncode({
      kind: event.kind,
      pubkey: event.pubkey,
      identifier: event.tags.find((tag) => tag[0] === 'd')?.[1] || ''
    })
    return `${window.location.origin}/#/article/${noteId}`
  }

  const handleCopyUrl = async () => {
    try {
      const url = getArticleUrl()
      await navigator.clipboard.writeText(url)
      toast.success(t('URL copied to clipboard'))
    } catch (error) {
      console.error('Failed to copy URL:', error)
      toast.error(t('Failed to copy to clipboard'))
    }
    setIsDrawerOpen(false)
  }

  const handleCopyEventId = async () => {
    try {
      const noteId = nip19.naddrEncode({
        kind: event.kind,
        pubkey: event.pubkey,
        identifier: event.tags.find((tag) => tag[0] === 'd')?.[1] || ''
      })
      await navigator.clipboard.writeText(noteId)
      toast.success(t('Event ID copied to clipboard'))
    } catch (error) {
      console.error('Failed to copy event ID:', error)
      toast.error(t('Failed to copy to clipboard'))
    }
    setIsDrawerOpen(false)
  }

  const handleViewRawSource = () => {
    setIsDrawerOpen(false)
    setIsRawEventDialogOpen(true)
  }

  const runMenuAction = (action: () => void) => {
    setMenuOpen(false)
    deferAction(action)
  }

  if (isSmallScreen) {
    return (
      <>
        <button type="button" className="q-w" onClick={() => setIsDrawerOpen(true)}>
          {t('More', { defaultValue: 'More' })}
        </button>

        <Drawer open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
          <DrawerContent>
            <DrawerHeader className="sr-only">
              <DrawerTitle>{t('Article options')}</DrawerTitle>
              <DrawerDescription className="hidden" />
            </DrawerHeader>
            <div className="px-6 pb-8">
              <button onClick={handleCopyUrl} className="q-item">
                {t('Copy link')}
              </button>
              <button onClick={handleCopyEventId} className="q-item">
                {t('Copy Event ID')}
              </button>
              <button onClick={handleViewRawSource} className="q-item">
                {t('View Raw Source')}
              </button>
            </div>
          </DrawerContent>
        </Drawer>

        <RawEventDialog
          event={event}
          isOpen={isRawEventDialogOpen}
          onClose={() => setIsRawEventDialogOpen(false)}
        />
      </>
    )
  }

  return (
    <>
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>
          <button type="button" className="q-w">
            {t('More', { defaultValue: 'More' })}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onSelect={(event) => {
              event.preventDefault()
              runMenuAction(handleCopyUrl)
            }}
          >
            {t('Copy link')}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={(event) => {
              event.preventDefault()
              runMenuAction(handleCopyEventId)
            }}
          >
            {t('Copy Event ID')}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={(event) => {
              event.preventDefault()
              runMenuAction(handleViewRawSource)
            }}
          >
            {t('View Raw Source')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <RawEventDialog
        event={event}
        isOpen={isRawEventDialogOpen}
        onClose={() => setIsRawEventDialogOpen(false)}
      />
    </>
  )
}
