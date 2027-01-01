import { toCreateList, toList, toEditList } from '@/lib/link'
import SecondaryPageLayout from '@/layouts/SecondaryPageLayout'
import { useLists } from '@/providers/ListsProvider'
import { useSecondaryPage } from '@/PageManager'
import { forwardRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'

const ListsIndexPage = forwardRef(({ index }: { index?: number }, ref) => {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const { lists, isLoading, deleteList } = useLists()
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [listToDelete, setListToDelete] = useState<string | null>(null)

  const handleCreateList = () => {
    push(toCreateList())
  }

  const confirmDelete = async () => {
    if (!listToDelete) return

    const { unwrap } = toast.promise(deleteList(listToDelete), {
      loading: t('Deleting list...'),
      success: t('List deleted!'),
      error: (err) => t('Failed to delete list: {{error}}', { error: err.message })
    })
    await unwrap()
    setDeleteDialogOpen(false)
    setListToDelete(null)
  }

  return (
    <SecondaryPageLayout
      ref={ref}
      index={index}
      title={t('Lists')}
      controls={
        <button type="button" className="q-w" onClick={handleCreateList}>
          {t('Create List')}
        </button>
      }
    >
      {lists.map((list) => (
        <article key={list.id} className="q-list">
          {list.image ? (
            <img src={list.image} alt="" loading="lazy" />
          ) : (
            <div className="q-list-blank" aria-hidden="true" />
          )}
          <div>
            <h3>
              <button type="button" className="text-start" onClick={() => push(toList(list.id))}>
                {list.title}
              </button>
            </h3>
            <span className="q-by">
              {t('{{count}} people', {
                count: list.pubkeys.length,
                defaultValue_one: '{{count}} person',
                defaultValue: '{{count}} people'
              })}
            </span>
            {list.description && <p className="line-clamp-2">{list.description}</p>}
            <div className="q-row mt-1">
              <button type="button" className="q-w" onClick={() => push(toEditList(list.id))}>
                {t('Edit')}
              </button>
              <button
                type="button"
                className="q-w"
                onClick={() => {
                  setListToDelete(list.id)
                  setDeleteDialogOpen(true)
                }}
              >
                {t('Delete')}
              </button>
            </div>
          </div>
        </article>
      ))}
      {lists.length === 0 && (
        <div className="q-end" role="status">
          {isLoading
            ? t('Loading lists...')
            : t('Lists are groups of people you can read together.', {
                defaultValue: 'Lists are groups of people you can read together.'
              })}
        </div>
      )}

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('Delete List?')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('This action cannot be undone. This will permanently delete the list.')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>{t('Delete')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SecondaryPageLayout>
  )
})
ListsIndexPage.displayName = 'ListsIndexPage'
export default ListsIndexPage
