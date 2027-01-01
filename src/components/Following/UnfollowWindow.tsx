import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { SimpleUserAvatar } from '@/components/UserAvatar'
import { haloColor } from '@/lib/halo-color'
import { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'

export default function UnfollowWindow({
  pubkeys,
  open,
  onOpenChange,
  onConfirm
}: {
  pubkeys: string[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const { t } = useTranslation()
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <div className="f-faces" aria-hidden>
          {pubkeys.slice(0, 6).map((pubkey) => (
            <span key={pubkey} style={{ '--them': haloColor(pubkey) } as CSSProperties}>
              <SimpleUserAvatar userId={pubkey} />
            </span>
          ))}
        </div>
        <AlertDialogTitle>
          {t('Unfollow {{count}} people?', {
            count: pubkeys.length,
            defaultValue_one: 'Unfollow {{count}} person?',
            defaultValue_other: 'Unfollow {{count}} people?'
          })}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {t('Their notes leave your feed. You can undo it right after.', {
            defaultValue: 'Their notes leave your feed. You can undo it right after.'
          })}
        </AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
          <AlertDialogAction
            className="bg-primary text-primary-foreground hover:bg-primary-hover"
            onClick={onConfirm}
          >
            {t('Unfollow')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
