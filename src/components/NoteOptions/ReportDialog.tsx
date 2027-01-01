import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle
} from '@/components/ui/drawer'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { applyLocalSpamMarkForReport } from '@/lib/report-spam'
import {
  createReportDraftEvent,
  NIP56_REPORT_TYPES,
  type TNip56ReportType
} from '@/lib/draft-event'
import { useNostr } from '@/providers/NostrProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { NostrEvent, kinds } from 'nostr-tools'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

type ReportReasonOption = {
  value: TNip56ReportType
  title: string
  description: string
}

const REPORT_REASON_OPTIONS: ReportReasonOption[] = [
  {
    value: 'nudity',
    title: 'Nudity',
    description: 'Depictions of nudity or sexual content.'
  },
  {
    value: 'malware',
    title: 'Malware',
    description: 'Suspicious software, phishing, or harmful links/files.'
  },
  {
    value: 'profanity',
    title: 'Profanity',
    description: 'Abusive, hateful, or excessively offensive language.'
  },
  {
    value: 'illegal',
    title: 'Illegal content',
    description: 'Content that may be illegal in some jurisdictions.'
  },
  {
    value: 'spam',
    title: 'Spam',
    description: 'Unwanted promotions, repetitive posts, or manipulation.'
  },
  {
    value: 'impersonation',
    title: 'Impersonation',
    description: 'Someone pretending to be another person or brand.'
  },
  {
    value: 'other',
    title: 'Other',
    description: 'Anything not covered by the categories above.'
  }
]

export default function ReportDialog({
  event,
  isOpen,
  closeDialog
}: {
  event: NostrEvent
  isOpen: boolean
  closeDialog: () => void
}) {
  const { isSmallScreen } = useScreenSize()
  const { t } = useTranslation()

  if (isSmallScreen) {
    return (
      <Drawer
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) {
            closeDialog()
          }
        }}
      >
        <DrawerContent className="max-h-[90vh]">
          <DrawerHeader className="pb-0">
            <DrawerTitle>{t('Report content', { defaultValue: 'Report content' })}</DrawerTitle>
            <DrawerDescription>
              {t('Reports are public. Relays and apps use them to decide what to hide.', {
                defaultValue: 'Reports are public. Relays and apps use them to decide what to hide.'
              })}
            </DrawerDescription>
          </DrawerHeader>
          <div className="px-4 pb-5">
            <ReportContent event={event} closeDialog={closeDialog} isOpen={isOpen} />
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          closeDialog()
        }
      }}
    >
      <DialogContent className="max-w-xl overflow-hidden p-0">
        <DialogHeader className="px-6 pb-0 pt-6">
          <DialogTitle>{t('Report content', { defaultValue: 'Report content' })}</DialogTitle>
          <DialogDescription>
            {t('Reports are public. Relays and apps use them to decide what to hide.', {
              defaultValue: 'Reports are public. Relays and apps use them to decide what to hide.'
            })}
          </DialogDescription>
        </DialogHeader>
        <ReportContent
          event={event}
          closeDialog={closeDialog}
          isOpen={isOpen}
          className="px-6 pb-6"
        />
      </DialogContent>
    </Dialog>
  )
}

function ReportContent({
  event,
  closeDialog,
  isOpen,
  className
}: {
  event: NostrEvent
  closeDialog: () => void
  isOpen: boolean
  className?: string
}) {
  const { t } = useTranslation()
  const { pubkey, publish } = useNostr()
  const { markSpam } = useSpamFilter()
  const [reason, setReason] = useState<TNip56ReportType | null>(null)
  const [details, setDetails] = useState('')
  const [reporting, setReporting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [didMarkSpam, setDidMarkSpam] = useState(false)

  const availableReasons = useMemo(() => {
    if (event.kind !== kinds.Metadata) return REPORT_REASON_OPTIONS

    // For profile reports, put impersonation at the top while still exposing all NIP-56 reasons.
    return [
      REPORT_REASON_OPTIONS.find((item) => item.value === 'impersonation')!,
      ...REPORT_REASON_OPTIONS.filter((item) => item.value !== 'impersonation')
    ]
  }, [event.kind])

  useEffect(() => {
    if (!isOpen) return
    setReason(null)
    setDetails('')
    setReporting(false)
    setIsSubmitted(false)
    setDidMarkSpam(false)
  }, [isOpen])

  const handleReport = async () => {
    if (!reason || !pubkey) return

    try {
      setReporting(true)
      const draftEvent = createReportDraftEvent(event, reason, details)
      await publish(draftEvent)
      const didMark =
        event.pubkey !== pubkey && applyLocalSpamMarkForReport(reason, event.pubkey, markSpam)
      setDidMarkSpam(didMark)
      setIsSubmitted(true)
      toast.success(
        didMark
          ? t('Report sent and author marked as spam', {
              defaultValue: 'Report sent and author marked as spam'
            })
          : t('Report sent', { defaultValue: 'Report sent' })
      )
    } catch (error) {
      toast.error(
        t('Failed to send report', { defaultValue: 'Failed to send report' }) +
          ': ' +
          (error as Error).message
      )
    } finally {
      setReporting(false)
    }
  }

  if (isSubmitted) {
    return (
      <div className={cn('pt-4', className)}>
        <p className="qr" role="status">
          {didMarkSpam
            ? t('Your report was sent, and notes from this person are now hidden.', {
                defaultValue: 'Your report was sent, and notes from this person are now hidden.'
              })
            : t('Your report was sent.', { defaultValue: 'Your report was sent.' })}
        </p>
        <div className="q-row mt-5">
          <button
            type="button"
            className="q-act"
            onClick={(e) => {
              e.stopPropagation()
              closeDialog()
            }}
          >
            {t('Done', { defaultValue: 'Done' })}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className={cn('w-full pt-2', className)}>
      <div
        role="radiogroup"
        aria-label={t('Reason for report', { defaultValue: 'Reason for report' })}
        className="q-reasons"
      >
        {availableReasons.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === reason}
            onClick={(e) => {
              e.stopPropagation()
              setReason(option.value)
            }}
          >
            {t(option.title, { defaultValue: option.title })}
            <span>{t(option.description, { defaultValue: option.description })}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-2">
        <Label htmlFor="report-details">
          {t('Anything else that helps', { defaultValue: 'Anything else that helps' })}
        </Label>
        <Textarea
          id="report-details"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          maxLength={500}
          className="min-h-20"
        />
      </div>

      {!pubkey && (
        <p className="mt-3 text-destructive">
          {t('You need to be logged in to send a report.', {
            defaultValue: 'You need to be logged in to send a report.'
          })}
        </p>
      )}

      <div className="q-row mt-5">
        <button
          type="button"
          className="q-act"
          disabled={!reason || reporting || !pubkey || !NIP56_REPORT_TYPES.includes(reason)}
          onClick={(e) => {
            e.stopPropagation()
            handleReport()
          }}
        >
          {reporting
            ? t('Sending report...', { defaultValue: 'Sending report...' })
            : t('Send report', { defaultValue: 'Send report' })}
        </button>
        <button
          type="button"
          className="q-w"
          onClick={(e) => {
            e.stopPropagation()
            closeDialog()
          }}
          disabled={reporting}
        >
          {t('Cancel', { defaultValue: 'Cancel' })}
        </button>
      </div>
    </div>
  )
}
