import { simplifyUrl } from '@/lib/url'
import { TDraftEvent, TMediaUploadServiceConfig } from '@/types'
import client from './client.service'
import storage from './local-storage.service'
import { loadInBackground, loadWithoutReload } from '@/lib/background-load'
import { getPersonalMediaBlossomServers } from '@/lib/personal-media-routing'

type UploadOptions = {
  onProgress?: (progressPercent: number) => void
  signal?: AbortSignal
  skipImageConversion?: boolean
}

const loadImageTool = () => import('browser-image-compression')
const loadBlossom = () => import('blossom-client-sdk')
/** Fetched as soon as somebody starts writing, so a file added later never has to wait for it. */
export const preloadUploads = () =>
  void loadInBackground(() => Promise.all([loadImageTool(), loadBlossom()]))

export const UPLOAD_ABORTED_ERROR_MSG = 'Upload aborted'

const MIME_EXTENSION_MAP: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/heic': 'heic',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a'
}

/** Keeps the response only when it is a proper list of tags (lists of text). */
function parseTags(value: unknown): string[][] | null {
  const isTagList =
    Array.isArray(value) &&
    value.every((tag) => Array.isArray(tag) && tag.every((item) => typeof item === 'string'))
  return isTagList ? (value as string[][]) : null
}

class MediaUploadService {
  static instance: MediaUploadService

  private serviceConfig: TMediaUploadServiceConfig = storage.getMediaUploadServiceConfig()
  private nip96ServiceUploadUrlMap = new Map<string, string | undefined>()
  private imetaTagMap = new Map<string, string[]>()

  constructor() {
    if (!MediaUploadService.instance) {
      MediaUploadService.instance = this
    }
    return MediaUploadService.instance
  }

  setServiceConfig(config: TMediaUploadServiceConfig) {
    this.serviceConfig = config
  }

  private ensureFileHasName(file: File) {
    const existingName = file.name.trim()
    if (existingName) {
      return file
    }

    const extension = MIME_EXTENSION_MAP[file.type] ?? 'bin'
    const fallbackName = `upload-${Date.now()}.${extension}`
    return new File([file], fallbackName, {
      type: file.type || 'application/octet-stream',
      lastModified: file.lastModified || Date.now()
    })
  }

  private async convertToWebP(file: File): Promise<File> {
    const namedFile = this.ensureFileHasName(file)

    // Only convert PNG and JPEG images
    if (!namedFile.type.match(/^image\/(png|jpeg|jpg)$/)) {
      return namedFile
    }

    try {
      // Use browser-image-compression to convert to WebP
      const options = {
        maxSizeMB: 10, // Don't compress file size, just convert format
        fileType: 'image/webp',
        initialQuality: 0.9,
        alwaysKeepResolution: true,
        useWebWorker: true
      }

      const { default: imageCompression } = await loadWithoutReload(loadImageTool)
      const compressedFile = await imageCompression(namedFile, options)

      // Update filename to have .webp extension
      const fileName = namedFile.name.replace(/\.(png|jpe?g)$/i, '.webp')
      const finalFileName = fileName.toLowerCase().endsWith('.webp') ? fileName : `${fileName}.webp`
      return new File([compressedFile], finalFileName, { type: 'image/webp' })
    } catch (error) {
      console.error('Failed to convert to WebP, using original file:', error)
      return namedFile
    }
  }

  async upload(file: File, options?: UploadOptions) {
    const namedFile = this.ensureFileHasName(file)

    // Convert PNG/JPEG to WebP before uploading
    const fileToUpload = options?.skipImageConversion
      ? namedFile
      : await this.convertToWebP(namedFile)

    let result: { url: string; tags: string[][] }
    const personalBlossomServers = getPersonalMediaBlossomServers(client.pubkey)
    if (personalBlossomServers) {
      result = await this.uploadByBlossom(fileToUpload, options, personalBlossomServers)
    } else if (this.serviceConfig.type === 'nip96') {
      result = await this.uploadByNip96(this.serviceConfig.service, fileToUpload, options)
    } else {
      result = await this.uploadByBlossom(fileToUpload, options)
    }

    if (result.tags.length > 0) {
      this.imetaTagMap.set(result.url, ['imeta', ...result.tags.map(([n, v]) => `${n} ${v}`)])
    }
    return result
  }

  private async uploadByBlossom(file: File, options?: UploadOptions, serverOverride?: string[]) {
    const pubkey = client.pubkey
    const signer = async (draft: TDraftEvent) => {
      if (!client.signer) {
        throw new Error('You need to be logged in to upload media')
      }
      return client.signer.signEvent(draft)
    }
    if (!pubkey) {
      throw new Error('You need to be logged in to upload media')
    }

    if (options?.signal?.aborted) {
      throw new Error(UPLOAD_ABORTED_ERROR_MSG)
    }

    options?.onProgress?.(0)

    // Pseudo-progress: advance gradually until main upload completes
    let pseudoProgress = 1
    let pseudoTimer: number | undefined
    const startPseudoProgress = () => {
      if (pseudoTimer !== undefined) return
      pseudoTimer = window.setInterval(() => {
        // Cap pseudo progress to 90% until we get real completion
        pseudoProgress = Math.min(pseudoProgress + 3, 90)
        options?.onProgress?.(pseudoProgress)
        if (pseudoProgress >= 90) {
          stopPseudoProgress()
        }
      }, 300)
    }
    const stopPseudoProgress = () => {
      if (pseudoTimer !== undefined) {
        clearInterval(pseudoTimer)
        pseudoTimer = undefined
      }
    }
    startPseudoProgress()

    const servers = serverOverride ?? (await client.fetchBlossomServerList(pubkey))
    if (servers.length === 0) {
      throw new Error('No Blossom services available')
    }
    const [mainServer, ...mirrorServers] = servers

    const { BlossomClient } = await loadWithoutReload(loadBlossom)
    const auth = await BlossomClient.createUploadAuth(signer, file, {
      message: 'Uploading media file'
    })

    // first upload blob to main server
    const blob = await BlossomClient.uploadBlob(mainServer, file, { auth })
    // Main upload finished
    stopPseudoProgress()
    options?.onProgress?.(80)

    if (mirrorServers.length > 0) {
      await Promise.allSettled(
        mirrorServers.map((server) => BlossomClient.mirrorBlob(server, blob, { auth }))
      )
    }

    const tags = parseTags((blob as any).nip94) ?? []

    options?.onProgress?.(100)
    return { url: blob.url, tags }
  }

  private async uploadByNip96(service: string, file: File, options?: UploadOptions) {
    if (options?.signal?.aborted) {
      throw new Error(UPLOAD_ABORTED_ERROR_MSG)
    }
    let uploadUrl = this.nip96ServiceUploadUrlMap.get(service)
    if (!uploadUrl) {
      const response = await fetch(`${service}/.well-known/nostr/nip96.json`)
      if (!response.ok) {
        throw new Error(
          `${simplifyUrl(service)} does not work, please try another service in your settings`
        )
      }
      const data = await response.json()
      uploadUrl = data?.api_url
      if (!uploadUrl) {
        throw new Error(
          `${simplifyUrl(service)} does not work, please try another service in your settings`
        )
      }
      this.nip96ServiceUploadUrlMap.set(service, uploadUrl)
    }

    if (options?.signal?.aborted) {
      throw new Error(UPLOAD_ABORTED_ERROR_MSG)
    }
    const formData = new FormData()
    formData.append('file', file)

    const auth = await client.signHttpAuth(uploadUrl, 'POST', 'Uploading media file')

    // Use XMLHttpRequest for upload progress support
    const result = await new Promise<{ url: string; tags: string[][] }>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', uploadUrl as string)
      xhr.responseType = 'json'
      xhr.setRequestHeader('Authorization', auth)

      const handleAbort = () => {
        try {
          xhr.abort()
        } catch {
          // ignore
        }
        reject(new Error(UPLOAD_ABORTED_ERROR_MSG))
      }
      if (options?.signal) {
        if (options.signal.aborted) {
          return handleAbort()
        }
        options.signal.addEventListener('abort', handleAbort, { once: true })
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const percent = Math.round((event.loaded / event.total) * 100)
          options?.onProgress?.(percent)
        }
      }
      xhr.onerror = () => reject(new Error('Network error'))
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const data = xhr.response
          try {
            const tags = parseTags(data?.nip94_event?.tags ?? [])
            if (!tags) throw new Error('Invalid response from the media server')
            const url = tags.find(([tagName]: string[]) => tagName === 'url')?.[1]
            if (url) {
              resolve({ url, tags })
            } else {
              reject(new Error('No url found'))
            }
          } catch (e) {
            reject(e as Error)
          }
        } else {
          reject(new Error(xhr.status.toString() + ' ' + xhr.statusText))
        }
      }
      xhr.send(formData)
    })

    return result
  }

  getImetaTagByUrl(url: string) {
    return this.imetaTagMap.get(url)
  }

  setImetaTagByUrl(url: string, imetaTag: string[]) {
    this.imetaTagMap.set(url, imetaTag)
  }
}

const instance = new MediaUploadService()
export default instance
