import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from '@/components/ui/alert-dialog'
import { useFollowPerson } from '@/hooks/useFollowPerson'
import { useTranslation } from 'react-i18next'

export default function FollowButton({ pubkey }: { pubkey: string }) {
  const { t } = useTranslation()
  const { isFollowing, isLoggedIn, isSelf, updating, follow, unfollow } = useFollowPerson(pubkey)

  if (!isLoggedIn || isSelf) return null

  return isFollowing ? (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button
          type="button"
          className="q-act"
          data-on="true"
          disabled={updating}
          onClick={(e) => e.stopPropagation()}
          aria-pressed="true"
        >
          {t('Following')}
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('Unfollow')}?</AlertDialogTitle>
          <AlertDialogDescription>
            {t('Are you sure you want to unfollow this user?')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.stopPropagation()
              void unfollow()
            }}
            variant="destructive"
          >
            {t('Unfollow')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ) : (
    <button
      type="button"
      className="q-act"
      onClick={(e) => {
        e.stopPropagation()
        void follow()
      }}
      disabled={updating}
      aria-pressed="false"
    >
      {t('Follow')}
    </button>
  )
}
