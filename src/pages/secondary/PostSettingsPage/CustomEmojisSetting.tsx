import { SettingRow } from '@/components/Settings'
import { useTranslation } from 'react-i18next'

export default function CustomEmojisSetting() {
  const { t } = useTranslation()

  return (
    <SettingRow
      label={t('Custom Emojis')}
      about={t('Create and manage custom emoji sets to use in your posts')}
    >
      <a href="https://emojito.meme/" target="_blank" rel="noopener noreferrer" className="q-word">
        {t('Manage on Emojito')}
      </a>
    </SettingRow>
  )
}
