import { cn } from '@/lib/utils'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { IconDotGrid1x3Horizontal } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconDotGrid1x3Horizontal'
import { Event } from 'nostr-tools'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import ShareNoteDialog from '../ShareNoteDialog'
import { DesktopMenu } from './DesktopMenu'
import { MobileMenu } from './MobileMenu'
import ReportDialog from './ReportDialog'
import { SubMenuAction, useMenuActions } from './useMenuActions'

export default function NoteOptions({
  event,
  className,
  withShare = false
}: {
  event: Event
  className?: string
  withShare?: boolean
}) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [showSubMenu, setShowSubMenu] = useState(false)
  const [activeSubMenu, setActiveSubMenu] = useState<SubMenuAction[]>([])
  const [subMenuTitle, setSubMenuTitle] = useState('')

  const [shareOpen, setShareOpen] = useState<boolean>()
  const share = useCallback(() => setShareOpen(true), [])

  const closeDrawer = () => {
    setIsDrawerOpen(false)
    setShowSubMenu(false)
  }

  const goBackToMainMenu = () => {
    setShowSubMenu(false)
  }

  const menuActions = useMenuActions({
    event,
    closeDrawer,
    setIsReportDialogOpen,
    share: withShare ? share : undefined
  })

  const trigger = (
    <button
      type="button"
      data-act="more"
      data-quiet="true"
      title={t('More', { defaultValue: 'More' })}
      aria-label={t('More', { defaultValue: 'More' })}
      onClick={() => setIsDrawerOpen(true)}
    >
      <IconDotGrid1x3Horizontal />
    </button>
  )

  return (
    <div className={cn('contents', className)} onClick={(e) => e.stopPropagation()}>
      {isSmallScreen ? (
        <MobileMenu
          menuActions={menuActions}
          trigger={trigger}
          isDrawerOpen={isDrawerOpen}
          setIsDrawerOpen={setIsDrawerOpen}
          showSubMenu={showSubMenu}
          activeSubMenu={activeSubMenu}
          subMenuTitle={subMenuTitle}
          closeDrawer={closeDrawer}
          goBackToMainMenu={goBackToMainMenu}
        />
      ) : (
        <DesktopMenu menuActions={menuActions} trigger={trigger} />
      )}

      {shareOpen !== undefined && (
        <ShareNoteDialog event={event} open={shareOpen} onOpenChange={setShareOpen} />
      )}

      <ReportDialog
        event={event}
        isOpen={isReportDialogOpen}
        closeDialog={() => setIsReportDialogOpen(false)}
      />
    </div>
  )
}
