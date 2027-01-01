import { Input } from '@/components/ui/input'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger
} from '@/components/ui/drawer'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { useNostr } from '@/providers/NostrProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import gifService, { type GifData } from '@/services/gif.service'
import type { ImageAttachment } from '@/services/post-editor-cache.service'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

export interface GifPickerProps {
  onGifSelect: (attachment: ImageAttachment) => void
  children?: React.ReactNode
}

type GifPickerMode = 'trending' | 'search'

function GifPickerContent({
  onGifClick,
  isSmallScreen,
  onClose
}: {
  onGifClick: (gif: GifData, onProgress: (progress: number) => void) => Promise<void>
  isSmallScreen: boolean
  onClose?: () => void
}) {
  const { t } = useTranslation()
  const { pubkey } = useNostr()
  const [searchQuery, setSearchQuery] = useState('')
  const [mode, setMode] = useState<GifPickerMode>('trending')
  const [gifs, setGifs] = useState<GifData[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [selectedGifId, setSelectedGifId] = useState<string | null>(null)
  const [selectionProgress, setSelectionProgress] = useState(0)
  const [errorMessage, setErrorMessage] = useState('')
  const searchTimeoutRef = useRef<number>()
  const offsetRef = useRef(0)

  const gridCols = isSmallScreen ? 2 : 3
  const gifsPerPage = isSmallScreen ? 16 : 24
  const canInteract = !selectedGifId

  useEffect(() => {
    void reloadGifs('')

    return () => {
      if (searchTimeoutRef.current) {
        window.clearTimeout(searchTimeoutRef.current)
      }
    }
  }, [])

  const reloadGifs = async (query: string) => {
    setIsLoading(true)
    setErrorMessage('')
    offsetRef.current = 0

    try {
      const result = query.trim()
        ? await gifService.searchGifs(query, gifsPerPage, 0, pubkey ?? undefined)
        : await gifService.fetchRecentGifs(gifsPerPage, 0, pubkey ?? undefined)

      setGifs(result.gifs)
      setHasMore(result.hasMore)
      offsetRef.current = result.gifs.length
    } catch (error) {
      console.error('Error loading Klipy GIFs:', error)
      setGifs([])
      setHasMore(false)
      setErrorMessage(error instanceof Error ? error.message : t("Couldn't load GIFs right now."))
    } finally {
      setIsLoading(false)
    }
  }

  const loadMoreGifs = async () => {
    if (isLoadingMore || !canInteract) return

    setIsLoadingMore(true)
    setErrorMessage('')

    try {
      const result =
        mode === 'search' && searchQuery.trim()
          ? await gifService.searchGifs(
              searchQuery,
              gifsPerPage,
              offsetRef.current,
              pubkey ?? undefined
            )
          : await gifService.fetchRecentGifs(gifsPerPage, offsetRef.current, pubkey ?? undefined)

      setGifs((prev) => [...prev, ...result.gifs])
      setHasMore(result.hasMore)
      offsetRef.current += result.gifs.length
    } catch (error) {
      console.error('Error loading more Klipy GIFs:', error)
      setErrorMessage(
        error instanceof Error ? error.message : t("Couldn't load more GIFs right now.")
      )
    } finally {
      setIsLoadingMore(false)
    }
  }

  const handleSearch = (query: string) => {
    setSearchQuery(query)
    setMode(query.trim() ? 'search' : 'trending')

    if (searchTimeoutRef.current) {
      window.clearTimeout(searchTimeoutRef.current)
    }

    searchTimeoutRef.current = window.setTimeout(() => {
      void reloadGifs(query)
    }, 300)
  }

  const handleGifClick = async (gif: GifData) => {
    if (!canInteract) return

    setSelectedGifId(gif.id)
    setSelectionProgress(0)
    setErrorMessage('')

    try {
      await onGifClick(gif, setSelectionProgress)
    } catch (error) {
      console.error('Error adding Klipy GIF:', error)
      setErrorMessage(
        error instanceof Error ? error.message : t("Couldn't add that GIF right now.")
      )
    } finally {
      setSelectedGifId(null)
      setSelectionProgress(0)
    }
  }

  return (
    <div className="space-y-4 p-5">
      <div className="flex items-center gap-4">
        <Input
          type="search"
          placeholder={t('Search GIFs...')}
          value={searchQuery}
          onChange={(e) => handleSearch(e.target.value)}
          autoFocus={!isSmallScreen}
          disabled={!canInteract}
        />
        {onClose && (
          <button type="button" className="q-w" onClick={onClose} disabled={!canInteract}>
            {t('Close')}
          </button>
        )}
      </div>

      {errorMessage && (
        <p className="text-destructive" role="alert">
          {errorMessage}
        </p>
      )}
      {selectedGifId && (
        <p className="text-muted-foreground" role="status">
          {t('Adding GIF...')} {selectionProgress > 0 ? `${selectionProgress}%` : ''}
        </p>
      )}

      <div
        className={cn('overflow-y-auto pe-2', isSmallScreen ? 'h-80' : 'h-96')}
        style={{
          scrollbarWidth: 'thin',
          scrollbarColor: 'hsl(var(--border)) transparent',
          overscrollBehavior: 'contain'
        }}
        onWheel={(e) => {
          e.stopPropagation()
        }}
      >
        {isLoading ? (
          <p className="text-muted-foreground" role="status">
            {t('Loading...')}
          </p>
        ) : gifs.length > 0 ? (
          <div className="space-y-3">
            <div
              className="grid gap-2"
              style={{
                gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`
              }}
            >
              {gifs.map((gif, index) => {
                return (
                  <button
                    key={`${gif.id}-${index}`}
                    onClick={() => void handleGifClick(gif)}
                    className="relative aspect-[1.08] overflow-hidden rounded-md bg-muted transition-opacity hover:opacity-80 disabled:opacity-40"
                    title={gif.alt}
                    disabled={!canInteract}
                  >
                    <KlipyGifTile gif={gif} />
                  </button>
                )
              })}
            </div>

            {hasMore && (
              <div className="flex justify-center pb-2 pt-2">
                <button
                  type="button"
                  className="q-word"
                  onClick={() => void loadMoreGifs()}
                  disabled={isLoadingMore || !canInteract}
                >
                  {isLoadingMore ? t('Loading...') : t('Load More')}
                </button>
              </div>
            )}
          </div>
        ) : (
          <p className="text-muted-foreground">
            {searchQuery ? t('No GIFs found') : t('No recent GIFs')}
          </p>
        )}
      </div>
    </div>
  )
}

function KlipyGifTile({ gif }: { gif: GifData }) {
  const [videoFailed, setVideoFailed] = useState(false)
  const previewUrl = gif.previewUrl || gif.url
  const animatedUrl = gif.animatedPreviewUrl || gif.mp4Url
  const canShowVideo = animatedUrl && !videoFailed && animatedUrl.endsWith('.mp4')

  if (canShowVideo) {
    return (
      <video
        src={animatedUrl}
        poster={previewUrl}
        className="h-full w-full object-cover"
        muted
        loop
        playsInline
        autoPlay
        preload="metadata"
        onError={() => setVideoFailed(true)}
      />
    )
  }

  return (
    <img src={previewUrl} alt={gif.alt} className="h-full w-full object-cover" loading="lazy" />
  )
}

export default function GifPicker({ onGifSelect, children }: GifPickerProps) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const [open, setOpen] = useState(false)

  const handleGifClick = async (gif: GifData, onProgress: (progress: number) => void) => {
    const attachment = await gifService.createAttachmentFromGif(gif, { onProgress })
    onGifSelect(attachment)
    setOpen(false)
    void gifService.registerShare(gif)
  }

  const handleClose = () => {
    setOpen(false)
  }

  if (isSmallScreen) {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>
          {children || (
            <button type="button" className="q-w">
              {t('GIF')}
            </button>
          )}
        </DrawerTrigger>
        <DrawerContent>
          <DrawerTitle className="sr-only">{t('Add GIF')}</DrawerTitle>
          <DrawerDescription className="sr-only">{t('Search and insert GIFs')}</DrawerDescription>
          <GifPickerContent
            onGifClick={handleGifClick}
            isSmallScreen={isSmallScreen}
            onClose={handleClose}
          />
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {children || (
          <button type="button" className="q-w">
            {t('GIF')}
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-[520px] p-0" align="start" side="top">
        <GifPickerContent
          onGifClick={handleGifClick}
          isSmallScreen={isSmallScreen}
          onClose={handleClose}
        />
      </PopoverContent>
    </Popover>
  )
}
