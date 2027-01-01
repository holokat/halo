import { IconArrowRotateCounterClockwise } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconArrowRotateCounterClockwise'
import { IconEmojiAddReaction } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconEmojiAddReaction'
import { IconHeart } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconHeart'
import { IconPlusMedium } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconPlusMedium'
import { SettingAction, SettingRow, SettingSwitch } from '@/components/Settings'
import {
  useDefaultReactionEmojis,
  DEFAULT_REACTION_EMOJIS
} from '@/providers/DefaultReactionEmojisProvider'
import EmojiPicker from '@/components/EmojiPicker'
import { Drawer, DrawerContent, DrawerTrigger } from '@/components/ui/drawer'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TEmoji } from '@/types'
import Emoji from '@/components/Emoji'
import { IconCrossLarge as X } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconCrossLarge'

export default function DefaultReactionEmojisSetting() {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const {
    reactionOptionsEnabled,
    setReactionOptionsEnabled,
    defaultReactionEmojis,
    setDefaultReactionEmojis,
    resetToDefault
  } = useDefaultReactionEmojis()
  const [isPickerOpen, setIsPickerOpen] = useState(false)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)

  const handleEmojiSelect = (emoji: string | TEmoji | undefined, e?: MouseEvent) => {
    if (!emoji) return
    e?.stopPropagation()

    const emojiStr = typeof emoji === 'string' ? emoji : `:${emoji.shortcode}:`

    if (editingIndex !== null) {
      // Replace existing emoji
      const newEmojis = [...defaultReactionEmojis]
      newEmojis[editingIndex] = emojiStr
      setDefaultReactionEmojis(newEmojis)
      setEditingIndex(null)
    } else {
      // Add new emoji (max 10)
      if (defaultReactionEmojis.length < 10) {
        setDefaultReactionEmojis([...defaultReactionEmojis, emojiStr])
      }
    }
    setIsPickerOpen(false)
  }

  const handleRemoveEmoji = (index: number) => {
    const newEmojis = defaultReactionEmojis.filter((_, i) => i !== index)
    setDefaultReactionEmojis(newEmojis)
  }

  const handleEditEmoji = (index: number) => {
    setEditingIndex(index)
    setIsPickerOpen(true)
  }

  const handleAddEmoji = () => {
    setEditingIndex(null)
    setIsPickerOpen(true)
  }

  const handleReset = () => {
    resetToDefault()
  }

  const isDefault =
    JSON.stringify(defaultReactionEmojis) === JSON.stringify(DEFAULT_REACTION_EMOJIS)

  const EmojiPickerWrapper = isSmallScreen ? Drawer : DropdownMenu
  const EmojiPickerTriggerWrapper = isSmallScreen ? DrawerTrigger : DropdownMenuTrigger
  const EmojiPickerContentWrapper = isSmallScreen ? DrawerContent : DropdownMenuContent

  return (
    <>
      <SettingSwitch
        id="reaction-options"
        icon={IconEmojiAddReaction}
        label={t('Enable reaction options')}
        about={t('When disabled, reacting to a note sends a heart right away.')}
        checked={reactionOptionsEnabled}
        onChange={setReactionOptionsEnabled}
      />
      {reactionOptionsEnabled && (
        <SettingRow
          icon={IconHeart}
          label={t('Default Reaction Emojis')}
          about={t('Click an emoji to change it, or click the X to remove it. Maximum 10 emojis.')}
          stack
        >
          <div className="flex flex-wrap gap-2">
            {defaultReactionEmojis.map((emoji, index) => (
              <EmojiPickerWrapper
                key={index}
                open={isPickerOpen && editingIndex === index}
                onOpenChange={(open) => {
                  if (editingIndex === index) {
                    setIsPickerOpen(open)
                    if (!open) setEditingIndex(null)
                  }
                }}
              >
                <div className="relative group">
                  <EmojiPickerTriggerWrapper asChild>
                    <button onClick={() => handleEditEmoji(index)} className="s-emoji">
                      <Emoji
                        emoji={emoji}
                        classNames={{
                          img: 'size-7',
                          text: 'text-2xl'
                        }}
                      />
                    </button>
                  </EmojiPickerTriggerWrapper>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleRemoveEmoji(index)
                    }}
                    aria-label={t('Remove')}
                    className="absolute -end-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-foreground text-background transition-opacity focus-visible:opacity-100 pointer-fine:opacity-0 group-hover:opacity-100"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <EmojiPickerContentWrapper
                  {...(isSmallScreen ? {} : { side: 'top' as const, className: 'p-0 w-fit' })}
                >
                  <EmojiPicker onEmojiClick={handleEmojiSelect} />
                </EmojiPickerContentWrapper>
              </EmojiPickerWrapper>
            ))}

            {defaultReactionEmojis.length < 10 && (
              <EmojiPickerWrapper
                open={isPickerOpen && editingIndex === null}
                onOpenChange={(open) => {
                  if (editingIndex === null) {
                    setIsPickerOpen(open)
                  }
                }}
              >
                <EmojiPickerTriggerWrapper asChild>
                  <button
                    onClick={handleAddEmoji}
                    aria-label={t('Add')}
                    className="s-emoji"
                    data-add
                  >
                    <IconPlusMedium />
                  </button>
                </EmojiPickerTriggerWrapper>
                <EmojiPickerContentWrapper
                  {...(isSmallScreen ? {} : { side: 'top' as const, className: 'p-0 w-fit' })}
                >
                  <EmojiPicker onEmojiClick={handleEmojiSelect} />
                </EmojiPickerContentWrapper>
              </EmojiPickerWrapper>
            )}
          </div>

          {!isDefault && (
            <SettingAction
              className="mt-4"
              icon={IconArrowRotateCounterClockwise}
              onClick={handleReset}
            >
              {t('Reset')}
            </SettingAction>
          )}
        </SettingRow>
      )}
    </>
  )
}
