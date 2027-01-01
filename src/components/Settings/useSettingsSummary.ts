import { simplifyUrl } from '@/lib/url'
import { getCustomFeedHashtags, INTERESTS_FEED_ID } from '@/lib/custom-feed'
import { LocalizedLanguageNames, TLanguage } from '@/i18n'
import { useCustomFeeds } from '@/providers/CustomFeedsProvider'
import { useMediaUploadService } from '@/providers/MediaUploadServiceProvider'
import { useNostr } from '@/providers/NostrProvider'
import { usePageTheme } from '@/providers/PageThemeProvider'
import { useTheme } from '@/providers/ThemeProvider'
import { useUserTrust } from '@/providers/UserTrustProvider'
import nip78SyncService from '@/services/nip78-sync.service'
import scheduledPostsService from '@/services/scheduled-posts.service'
import { useTranslation } from 'react-i18next'
import { type TSettingsPage } from './pages'

/** How each page is set right now, in a word or two. */
export function useSettingsSummary(): Partial<Record<TSettingsPage, string>> {
  const { t, i18n } = useTranslation()
  const { themeSetting } = useTheme()
  const { pageTheme } = usePageTheme()
  const { trustLevel } = useUserTrust()
  const { serviceConfig } = useMediaUploadService()
  const { pubkey, account, relayList } = useNostr()
  const { customFeeds } = useCustomFeeds()

  const interests = customFeeds.find((feed) => feed.id === INTERESTS_FEED_ID)
  const hashtagCount = interests ? getCustomFeedHashtags(interests).length : 0
  const waiting = scheduledPostsService
    .getScheduledPosts()
    .filter((post) => post.accountPubkey === pubkey).length

  return {
    appearance:
      pageTheme === 'pure-black'
        ? t('Black')
        : t({ dark: 'Dark', light: 'Light', system: 'System' }[themeSetting]),
    reading: LocalizedLanguageNames[i18n.language as TLanguage],
    privacy: [t('Everyone'), t('Network'), t('Follows'), t('You')][trustLevel],
    publishing: serviceConfig.type === 'blossom' ? 'Blossom' : simplifyUrl(serviceConfig.service),
    scheduled: waiting
      ? t('{{count}} waiting', { count: waiting, defaultValue: '{{count}} waiting' })
      : undefined,
    network: relayList
      ? t('{{count}} relays', { count: relayList.originalRelays.length })
      : undefined,
    feeds: hashtagCount
      ? t('{{count}} hashtags', { count: hashtagCount, defaultValue: '{{count}} hashtags' })
      : undefined,
    keys: account
      ? t(
          {
            'nip-07': 'Extension',
            bunker: 'Remote signer',
            npub: 'Read-only',
            nsec: 'Private key',
            'browser-nsec': 'Private key',
            ncryptsec: 'Private key'
          }[account.signerType] ?? 'Unknown'
        )
      : undefined,
    backup:
      pubkey && nip78SyncService.isAutoSyncEnabled()
        ? t('Auto-sync on', { defaultValue: 'Auto-sync on' })
        : undefined
  }
}
