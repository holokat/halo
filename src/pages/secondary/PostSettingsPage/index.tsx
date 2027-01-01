import { SettingsLayout, SettingsSection } from '@/components/Settings'
import { forwardRef } from 'react'
import { useTranslation } from 'react-i18next'
import MediaUploadServiceSetting from './MediaUploadServiceSetting'
import NoteExpirationSetting from './NoteExpirationSetting'
import DefaultReactionEmojisSetting from './DefaultReactionEmojisSetting'
import CustomEmojisSetting from './CustomEmojisSetting'
import CollapseLongNotesSetting from './CollapseLongNotesSetting'

const PostSettingsPage = forwardRef(({ index }: { index?: number }, ref) => {
  const { t } = useTranslation()

  return (
    <SettingsLayout ref={ref} index={index} page="publishing" title={t('Publishing')}>
      <SettingsSection title={t('Reactions')}>
        <DefaultReactionEmojisSetting />
        <CustomEmojisSetting />
      </SettingsSection>
      <SettingsSection title={t('Your notes', { defaultValue: 'Your notes' })}>
        <NoteExpirationSetting />
        <CollapseLongNotesSetting />
      </SettingsSection>
      <SettingsSection title={t('Photos and videos', { defaultValue: 'Photos and videos' })}>
        <MediaUploadServiceSetting />
      </SettingsSection>
    </SettingsLayout>
  )
})
PostSettingsPage.displayName = 'PostSettingsPage'
export default PostSettingsPage
