// import { useTheme } from "next-themes"
import { useTheme } from '@/providers/ThemeProvider'
import { IconCheckmark1 } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconCheckmark1'
import { IconCircleInfo } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconCircleInfo'
import { IconCircleX } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconCircleX'
import { IconExclamationTriangle } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconExclamationTriangle'
import { IconLoadingCircle } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconLoadingCircle'
import { IconCrossLarge } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconCrossLarge'
import { Toaster as Sonner } from 'sonner'

type ToasterProps = React.ComponentProps<typeof Sonner>

const Toaster = ({ ...props }: ToasterProps) => {
  // const { theme = "system" } = useTheme()
  const { themeSetting } = useTheme()

  return (
    <Sonner
      theme={themeSetting}
      className="toaster group"
      position="bottom-center"
      mobileOffset={76}
      icons={{
        success: <IconCheckmark1 size={16} aria-hidden="true" />,
        info: <IconCircleInfo size={16} aria-hidden="true" />,
        warning: <IconExclamationTriangle size={16} aria-hidden="true" />,
        error: <IconCircleX size={16} aria-hidden="true" />,
        loading: <IconLoadingCircle className="animate-spin" size={16} aria-hidden="true" />,
        close: <IconCrossLarge size={16} aria-hidden="true" />
      }}
      toastOptions={{
        classNames: {
          toast:
            'group toast group-[.toaster]:!bg-foreground group-[.toaster]:!text-background group-[.toaster]:!border-0 group-[.toaster]:!shadow-none group-[.toaster]:!rounded-[10px] group-[.toaster]:!text-[15px] group-[.toaster]:!font-sans',
          description: 'group-[.toast]:!text-background/70',
          actionButton:
            'group-[.toast]:!bg-transparent group-[.toast]:!text-background group-[.toast]:!underline group-[.toast]:!underline-offset-4',
          cancelButton: 'group-[.toast]:bg-muted group-[.toast]:!text-background/70'
        }
      }}
      {...props}
    />
  )
}

export { Toaster }
