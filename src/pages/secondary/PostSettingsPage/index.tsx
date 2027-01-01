import { SettingsLayout } from '@/components/Settings'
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
      <CollapseLongNotesSetting />
      <DefaultReactionEmojisSetting />
      <CustomEmojisSetting />
      <NoteExpirationSetting />
      <MediaUploadServiceSetting />
    </SettingsLayout>
  )
})
PostSettingsPage.displayName = 'PostSettingsPage'
export default PostSettingsPage
