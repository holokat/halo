import { IconArrowUpRight } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconArrowUpRight'
import { IconEmojiSmile } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconEmojiSmile'
import { SettingRow } from '@/components/Settings'
import { useTranslation } from 'react-i18next'

export default function CustomEmojisSetting() {
  const { t } = useTranslation()

  return (
    <SettingRow
      icon={IconEmojiSmile}
      label={t('Custom Emojis')}
      about={t('Create and manage custom emoji sets to use in your posts')}
    >
      <a href="https://emojito.meme/" target="_blank" rel="noopener noreferrer" className="s-act">
        <span>{t('Manage on Emojito')}</span>
        <IconArrowUpRight className="rtl:-scale-x-100" />
      </a>
    </SettingRow>
  )
}
