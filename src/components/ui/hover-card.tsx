import * as React from 'react'
import * as HoverCardPrimitive from '@radix-ui/react-hover-card'

import { cn } from '@/lib/utils'

type TPress = { pressed: React.MutableRefObject<boolean>; close: () => void }

const PressContext = React.createContext<TPress | null>(null)

/**
 * A card that opens on hover. Pressing what it belongs to usually leads to another page, so a press
 * closes the card, and keeps one that was about to open from turning up there.
 */
function HoverCard({
  open,
  defaultOpen = false,
  onOpenChange,
  ...props
}: React.ComponentPropsWithoutRef<typeof HoverCardPrimitive.Root>) {
  const [ownOpen, setOwnOpen] = React.useState(defaultOpen)
  const pressed = React.useRef(false)
  const isControlled = open !== undefined
  const press = React.useMemo(
    () => (isControlled ? null : { pressed, close: () => setOwnOpen(false) }),
    [isControlled]
  )

  return (
    <PressContext.Provider value={press}>
      <HoverCardPrimitive.Root
        open={isControlled ? open : ownOpen}
        onOpenChange={(next) => {
          if (next && !isControlled && pressed.current) return
          setOwnOpen(next)
          onOpenChange?.(next)
        }}
        {...props}
      />
    </PressContext.Provider>
  )
}

const HoverCardTrigger = React.forwardRef<
  React.ElementRef<typeof HoverCardPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof HoverCardPrimitive.Trigger>
>(({ onPointerEnter, onBlur, onClickCapture, ...props }, ref) => {
  const press = React.useContext(PressContext)
  const allow = () => {
    if (press) press.pressed.current = false
  }

  return (
    <HoverCardPrimitive.Trigger
      ref={ref}
      onPointerEnter={(e) => {
        allow()
        onPointerEnter?.(e)
      }}
      onBlur={(e) => {
        allow()
        onBlur?.(e)
      }}
      // On the way down, since the link inside keeps its clicks to itself.
      onClickCapture={(e) => {
        if (press) {
          press.pressed.current = true
          press.close()
        }
        onClickCapture?.(e)
      }}
      {...props}
    />
  )
})
HoverCardTrigger.displayName = HoverCardPrimitive.Trigger.displayName

const HoverCardContent = React.forwardRef<
  React.ElementRef<typeof HoverCardPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof HoverCardPrimitive.Content>
>(({ className, align = 'center', sideOffset = 4, style, ...props }, ref) => (
  <HoverCardPrimitive.Portal>
    <HoverCardPrimitive.Content
      ref={ref}
      align={align}
      sideOffset={sideOffset}
      collisionPadding={10}
      hideWhenDetached
      className={cn(
        'z-50 w-64 bg-popover p-4 text-popover-foreground outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2',
        className
      )}
      style={{
        borderRadius: 'var(--menu-radius)',
        ...style
      }}
      {...props}
    />
  </HoverCardPrimitive.Portal>
))
HoverCardContent.displayName = HoverCardPrimitive.Content.displayName

export { HoverCard, HoverCardTrigger, HoverCardContent }
