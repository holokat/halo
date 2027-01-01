import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import Uploader from '@/components/PostEditor/Uploader'
import { TGalleryImageEvent } from '@/types'
import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useNostr } from '@/providers/NostrProvider'
import { createGalleryImageDraftEvent, createGalleryListDraftEvent } from '@/lib/draft-event'
import { useFetchGallery } from '@/hooks/useFetchGallery'
import { toast } from 'sonner'

interface ProfileGalleryManagerProps {
  onChange: (imageEventIds: string[]) => void
}

export default function ProfileGalleryManager({ onChange }: ProfileGalleryManagerProps) {
  const { t } = useTranslation()
  const { account, publish } = useNostr()
  const { isFetching, images: galleryImages, galleryList } = useFetchGallery(account?.pubkey)

  const [localImages, setLocalImages] = useState<TGalleryImageEvent[]>([])
  const [editingImage, setEditingImage] = useState<TGalleryImageEvent | null>(null)
  const [uploadingCount, setUploadingCount] = useState(0)
  const [publishingImage, setPublishingImage] = useState<string | null>(null)
  const isInitialized = useRef(false)

  // Sync local state with fetched gallery
  useEffect(() => {
    if (!isFetching) {
      setLocalImages(galleryImages)
      isInitialized.current = true
    }
  }, [isFetching, galleryImages])

  // Notify parent of image event IDs whenever local images change
  useEffect(() => {
    onChange(localImages.map((img) => img.id))
  }, [localImages, onChange])

  // Auto-publish gallery list whenever local images change (after initialization)
  useEffect(() => {
    if (!account || !isInitialized.current) {
      return
    }

    const publishGalleryList = async () => {
      try {
        const imageEventIds = localImages.map((img) => img.id)

        // Only publish if there are images or if we're clearing an existing gallery
        if (imageEventIds.length > 0 || galleryList) {
          const galleryListDraftEvent = createGalleryListDraftEvent({
            imageEventIds,
            dTag: 'gallery',
            title: 'Profile Gallery',
            previousEvent: galleryList
              ? {
                  id: galleryList.id,
                  pubkey: galleryList.pubkey,
                  created_at: galleryList.created_at,
                  kind: 30001,
                  tags: [
                    ['d', galleryList.dTag],
                    ...(galleryList.title ? [['title', galleryList.title]] : []),
                    ...galleryList.imageEventIds.map((id) => ['e', id])
                  ],
                  content: '',
                  sig: ''
                }
              : undefined
          })
          await publish(galleryListDraftEvent)
        }
      } catch (err) {
        console.error('[ProfileGalleryManager] Failed to auto-publish gallery list:', err)
        // Don't show error toast for auto-publish failures
      }
    }

    publishGalleryList()
  }, [localImages, account, publish, galleryList])

  const handleUploadSuccess = async ({ url }: { url: string }) => {
    if (!account) return

    try {
      setPublishingImage(url)

      // Create and publish kind 1063 event for the image
      const draftEvent = createGalleryImageDraftEvent({
        url,
        mimeType: 'image/jpeg', // TODO: detect from file
        alt: 'Gallery image'
      })

      const publishedEvent = await publish(draftEvent)

      // Parse into TGalleryImageEvent
      const newImage: TGalleryImageEvent = {
        id: publishedEvent.id,
        pubkey: publishedEvent.pubkey,
        created_at: publishedEvent.created_at,
        url,
        description: publishedEvent.content || undefined
      }

      // Add to local state
      setLocalImages((prev) => [...prev, newImage])

      toast.success(t('Image added to gallery'))
    } catch (err) {
      console.error('Failed to publish gallery image:', err)
      toast.error(t('Failed to add image to gallery'))
    } finally {
      setPublishingImage(null)
    }
  }

  const handleRemoveImage = (imageToRemove: TGalleryImageEvent) => {
    setLocalImages((prev) => prev.filter((img) => img.id !== imageToRemove.id))
    toast.success(t('Image removed from gallery'))
    // Note: The kind 30001 gallery list update happens automatically via useEffect
  }

  const handleEditImage = (image: TGalleryImageEvent) => {
    setEditingImage({ ...image })
  }

  const normalizeUrl = (url: string): string => {
    if (!url) return ''
    const trimmed = url.trim()
    if (!trimmed) return ''

    // If it already has a protocol, return as-is
    if (trimmed.match(/^https?:\/\//i)) {
      return trimmed
    }

    // Add https:// prefix
    return `https://${trimmed}`
  }

  const handleSaveEdit = async () => {
    if (!editingImage || !account) return

    try {
      // Publish a new kind 1063 event with updated metadata
      const normalizedLink = editingImage.link ? normalizeUrl(editingImage.link) : undefined

      const draftEvent = createGalleryImageDraftEvent({
        url: editingImage.url,
        description: editingImage.description,
        link: normalizedLink,
        mimeType: editingImage.mimeType,
        hash: editingImage.hash,
        size: editingImage.size,
        dimensions: editingImage.dimensions,
        alt: editingImage.alt,
        blurhash: editingImage.blurhash,
        thumb: editingImage.thumb
      })

      const publishedEvent = await publish(draftEvent)

      // Update local state with new event
      const updatedImage: TGalleryImageEvent = {
        ...editingImage,
        id: publishedEvent.id,
        created_at: publishedEvent.created_at,
        link: normalizedLink
      }

      setLocalImages((prev) => prev.map((img) => (img.id === editingImage.id ? updatedImage : img)))

      toast.success(t('Image updated'))
      setEditingImage(null)
    } catch (err) {
      console.error('Failed to update gallery image:', err)
      toast.error(t('Failed to update image'))
    }
  }

  const handleCancelEdit = () => {
    setEditingImage(null)
  }

  const handleUploadStart = () => {
    setUploadingCount((prev) => prev + 1)
  }

  const handleUploadEnd = () => {
    setUploadingCount((prev) => prev - 1)
  }

  if (!account) {
    return null
  }

  const uploading = uploadingCount > 0 || !!publishingImage

  return (
    <section>
      <h2 className="q-title-sm">
        {t('Photos on your profile', { defaultValue: 'Photos on your profile' })}
      </h2>
      <p className="mt-1 text-muted-foreground">
        {t('People can like and reply to each one. Changes here save by themselves.', {
          defaultValue: 'People can like and reply to each one. Changes here save by themselves.'
        })}
      </p>
      {localImages.length > 0 && (
        <div className="mt-5 grid gap-5">
          {localImages.map((image) => (
            <div key={image.id} className="flex items-center gap-5">
              <img
                src={image.url}
                alt={image.description || ''}
                className="h-20 w-28 flex-none rounded-lg object-cover"
                loading="lazy"
              />
              <div className="min-w-0">
                {(image.description || image.link) && (
                  <p className="line-clamp-2 break-words">{image.description || image.link}</p>
                )}
                <div className="q-row mt-0">
                  <button type="button" className="q-w" onClick={() => handleEditImage(image)}>
                    {t('Describe', { defaultValue: 'Describe' })}
                  </button>
                  <button type="button" className="q-w" onClick={() => handleRemoveImage(image)}>
                    {t('Remove')}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <Uploader
        onUploadSuccess={handleUploadSuccess}
        onUploadStart={handleUploadStart}
        onUploadEnd={handleUploadEnd}
        className="mt-4 w-fit cursor-pointer"
      >
        <span className="q-word" role="status">
          {uploading
            ? t('Adding photo', { defaultValue: 'Adding photo' })
            : t('Add photos', { defaultValue: 'Add photos' })}
        </span>
      </Uploader>

      {/* Edit Dialog */}
      <Dialog open={editingImage !== null} onOpenChange={(open) => !open && handleCancelEdit()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t('Describe this photo', { defaultValue: 'Describe this photo' })}
            </DialogTitle>
            <DialogDescription>
              {t('Add a few words, and a link if it leads somewhere.', {
                defaultValue: 'Add a few words, and a link if it leads somewhere.'
              })}
            </DialogDescription>
          </DialogHeader>
          {editingImage && (
            <div className="grid gap-4 py-4">
              <img
                src={editingImage.url}
                alt=""
                className="max-h-72 w-full rounded-lg object-contain"
              />
              <div className="grid gap-2">
                <Label htmlFor="gallery-description">{t('Description')}</Label>
                <Textarea
                  id="gallery-description"
                  placeholder={t('Describe this image...')}
                  value={editingImage.description || ''}
                  onChange={(e) =>
                    setEditingImage({ ...editingImage, description: e.target.value })
                  }
                  className="h-24"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="gallery-link">{t('Link', { defaultValue: 'Link' })}</Label>
                <Input
                  id="gallery-link"
                  type="url"
                  placeholder={t('https://example.com')}
                  value={editingImage.link || ''}
                  onChange={(e) => {
                    setEditingImage({ ...editingImage, link: e.target.value })
                  }}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={handleCancelEdit}>
              {t('Cancel')}
            </Button>
            <Button onClick={handleSaveEdit}>{t('Save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
