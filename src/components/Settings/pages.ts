import {
  toAppearanceSettings,
  toBackupSettings,
  toContentPrivacySettings,
  toFeedsSettings,
  toGeneralSettings,
  toKeysSettings,
  toPostSettings,
  toRelaySettings,
  toScheduledPostsSettings
} from '@/lib/link'
import { IconBook } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconBook'
import { IconClock } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconClock'
import { IconCloud } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconCloud'
import { IconColorPalette } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconColorPalette'
import { IconFeather } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconFeather'
import { IconGlobe } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconGlobe'
import { IconHashtag } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconHashtag'
import { IconKey1 } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconKey1'
import { IconShield } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconShield'

/** Every settings page, in the order they are listed. Each has a colour of its own. */
export const SETTINGS_PAGES = [
  {
    key: 'appearance',
    label: 'Appearance',
    about: 'Theme and accent color',
    icon: IconColorPalette,
    color: '#ff7593',
    to: toAppearanceSettings
  },
  {
    key: 'reading',
    label: 'Reading',
    about: 'Language, photos, data use and how much Halo interrupts you',
    icon: IconBook,
    color: '#f58be0',
    to: toGeneralSettings
  },
  {
    key: 'privacy',
    label: 'Privacy & safety',
    about: 'Who can reach you, spam, and muted words and hashtags',
    icon: IconShield,
    color: '#b79bff',
    to: toContentPrivacySettings
  },
  {
    key: 'publishing',
    label: 'Publishing',
    about: 'Reactions, where photos are uploaded and when notes expire',
    icon: IconFeather,
    color: '#8c9dff',
    to: toPostSettings
  },
  {
    key: 'scheduled',
    label: 'Scheduled posts',
    about: 'Notes waiting to go out',
    icon: IconClock,
    color: '#5db2ff',
    to: toScheduledPostsSettings
  },
  {
    key: 'network',
    label: 'Network',
    about: 'The relays Halo reads from and writes to',
    icon: IconGlobe,
    color: '#3fcbe0',
    to: toRelaySettings
  },
  {
    key: 'feeds',
    label: 'Specialist feeds',
    about: 'Your interests, news sources and saved relays',
    icon: IconHashtag,
    color: '#3fd6a4',
    to: toFeedsSettings
  },
  {
    key: 'keys',
    label: 'Keys',
    about: 'Your Account ID and how you sign in',
    icon: IconKey1,
    color: '#a3de5c',
    to: toKeysSettings
  },
  {
    key: 'backup',
    label: 'Backup & sync',
    about: 'Export or restore your settings',
    icon: IconCloud,
    color: '#f3dc4e',
    to: toBackupSettings
  }
] as const

export type TSettingsPage = (typeof SETTINGS_PAGES)[number]['key']
