import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import SecondaryPageLayout from '@/layouts/SecondaryPageLayout'
import { useLists } from '@/providers/ListsProvider'
import { useSearchProfiles } from '@/hooks/useSearchProfiles'
import { useSecondaryPage } from '@/PageManager'
import { forwardRef, useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import UserAvatar from '@/components/UserAvatar'
import Username from '@/components/Username'
import Uploader from '@/components/PostEditor/Uploader'

type ListEditorPageProps = {
  index?: number
  listId?: string // If provided, we're editing; otherwise, creating
}

const ListEditorPage = forwardRef<HTMLDivElement, ListEditorPageProps>(({ index, listId }, ref) => {
  const { t } = useTranslation()
  const { pop } = useSecondaryPage()
  const { lists, createList, updateList } = useLists()

  const existingList = listId ? lists.find((l) => l.id === listId) : undefined
  const isEditing = !!listId

  const [title, setTitle] = useState(existingList?.title || '')
  const [description, setDescription] = useState(existingList?.description || '')
  const [image, setImage] = useState(existingList?.image || '')
  const [selectedPubkeys, setSelectedPubkeys] = useState<string[]>(existingList?.pubkeys || [])
  const [searchQuery, setSearchQuery] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const { profiles, isFetching } = useSearchProfiles(searchQuery, 10)

  useEffect(() => {
    if (existingList) {
      setTitle(existingList.title)
      setDescription(existingList.description || '')
      setImage(existingList.image || '')
      setSelectedPubkeys(existingList.pubkeys)
    }
  }, [existingList])

  const handleAddPubkey = (pubkey: string) => {
    if (!selectedPubkeys.includes(pubkey)) {
      setSelectedPubkeys([...selectedPubkeys, pubkey])
    }
  }

  const handleRemovePubkey = (pubkey: string) => {
    setSelectedPubkeys(selectedPubkeys.filter((p) => p !== pubkey))
  }

  const handleSave = async () => {
    if (!title.trim()) {
      toast.error(t('Please enter a title'))
      return
    }

    setIsSaving(true)
    try {
      if (isEditing && listId) {
        const { unwrap } = toast.promise(
          updateList(listId, title, selectedPubkeys, description, image),
          {
            loading: t('Updating list...'),
            success: t('List updated!'),
            error: (err) => t('Failed to update list: {{error}}', { error: err.message })
          }
        )
        await unwrap()
      } else {
        const { unwrap } = toast.promise(createList(title, selectedPubkeys, description, image), {
          loading: t('Creating list...'),
          success: t('List created!'),
          error: (err) => t('Failed to create list: {{error}}', { error: err.message })
        })
        await unwrap()
      }
      pop()
    } catch (error) {
      console.error('Failed to save list:', error)
    } finally {
      setIsSaving(false)
    }
  }

  const person = (pubkey: string, action: string, onClick: () => void, disabled = false) => (
    <div key={pubkey} className="q-line">
      <span className="flex items-center gap-4 py-1">
        <UserAvatar userId={pubkey} />
        <Username userId={pubkey} className="truncate" />
      </span>
      <button type="button" className="q-w" onClick={onClick} disabled={disabled}>
        {action}
      </button>
    </div>
  )

  return (
    <SecondaryPageLayout
      ref={ref}
      index={index}
      title={isEditing ? t('Edit List') : t('Create List')}
    >
      <div className="q-col grid gap-8">
        <div className="grid gap-2">
          <Label htmlFor="title">{t('List Name')}</Label>
          <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="description">{t('Description')}</Label>
          <Textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />
        </div>
        <div className="grid gap-3">
          <Label htmlFor="image">{t('Cover Image')}</Label>
          {image && <img src={image} alt="" className="h-40 w-full rounded-lg object-cover" />}
          <Input
            id="image"
            value={image}
            onChange={(e) => setImage(e.target.value)}
            placeholder="https://"
          />
          <div className="q-row mt-0">
            <Uploader
              accept="image/*"
              onUploadSuccess={({ url }) => setImage(url)}
              className="cursor-pointer"
            >
              <span className="q-word">{t('Upload')}</span>
            </Uploader>
            {image && (
              <button type="button" className="q-w" onClick={() => setImage('')}>
                {t('Remove')}
              </button>
            )}
          </div>
        </div>

        <section>
          <h2 className="q-title-sm">
            {t('People')}
            {selectedPubkeys.length > 0 && (
              <span className="text-muted-foreground"> {selectedPubkeys.length}</span>
            )}
          </h2>
          <div className="mt-3">
            <Input
              type="search"
              aria-label={t('Find someone to add', { defaultValue: 'Find someone to add' })}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('Find someone to add', { defaultValue: 'Find someone to add' })}
            />
          </div>
          {searchQuery ? (
            isFetching || profiles.length === 0 ? (
              <p className="py-4 text-muted-foreground" role="status">
                {isFetching ? t('Searching...') : t('No users found')}
              </p>
            ) : (
              profiles.map(({ pubkey }) => {
                const isAdded = selectedPubkeys.includes(pubkey)
                return person(
                  pubkey,
                  isAdded ? t('Added') : t('Add'),
                  () => handleAddPubkey(pubkey),
                  isAdded
                )
              })
            )
          ) : (
            selectedPubkeys.map((pubkey) =>
              person(pubkey, t('Remove'), () => handleRemovePubkey(pubkey))
            )
          )}
        </section>

        <div className="q-savebar q-row mt-0">
          <button
            type="button"
            className="q-act"
            onClick={handleSave}
            disabled={isSaving || !title.trim() || (isEditing && !existingList)}
          >
            {isSaving ? t('Saving...') : isEditing ? t('Update List') : t('Create List')}
          </button>
          <button type="button" className="q-w" onClick={() => pop()} disabled={isSaving}>
            {t('Cancel')}
          </button>
        </div>
      </div>
    </SecondaryPageLayout>
  )
})
ListEditorPage.displayName = 'ListEditorPage'
export default ListEditorPage
