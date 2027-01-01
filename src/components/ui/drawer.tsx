import * as React from 'react'
import { Drawer as DrawerPrimitive } from 'vaul'

import useModalRegistration from '@/hooks/useModalRegistration'
import { randomString } from '@/lib/random'
import { cn } from '@/lib/utils'

const Drawer = ({
  shouldScaleBackground = true,
  open,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Root>) => {
  const [innerOpen, setInnerOpen] = React.useState(open ?? false)
  const id = React.useMemo(() => `drawer-${randomString()}`, [])
  const isOpen = open ?? innerOpen
  const handleOpenChange = onOpenChange ?? setInnerOpen

  useModalRegistration(id, isOpen, () => {
    handleOpenChange(false)
  })

  return (
    <DrawerPrimitive.Root
      shouldScaleBackground={shouldScaleBackground}
      open={isOpen}
      onOpenChange={handleOpenChange}
      {...props}
    />
  )
}
Drawer.displayName = 'Drawer'

const DrawerTrigger = DrawerPrimitive.Trigger

const DrawerPortal = DrawerPrimitive.Portal

const DrawerClose = DrawerPrimitive.Close

const DrawerOverlay = React.forwardRef<
  React.ElementRef<typeof DrawerPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DrawerPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DrawerPrimitive.Overlay
    ref={ref}
    className={cn('fixed inset-0 z-50 bg-[rgba(4,4,5,0.72)]', className)}
    {...props}
  />
))
DrawerOverlay.displayName = DrawerPrimitive.Overlay.displayName

const DrawerContent = React.forwardRef<
  React.ElementRef<typeof DrawerPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DrawerPrimitive.Content> & {
    hideOverlay?: boolean
    /** Names the panel for screen readers when it shows no title of its own. */
    label?: string
    fullHeight?: boolean
  }
>(
  (
    { className, children, hideOverlay = false, label, fullHeight = false, style, ...props },
    ref
  ) => {
    const contentRef = React.useRef<HTMLDivElement>(null)

    React.useImperativeHandle(ref, () => contentRef.current!)

    const contentStyle = React.useMemo(() => {
      const baseStyle = {
        borderTopLeftRadius: 'var(--card-radius, 8px)',
        borderTopRightRadius: 'var(--card-radius, 8px)',
        ...style
      }

      if (fullHeight) {
        return {
          ...baseStyle,
          height: '100dvh',
          maxHeight: '100dvh',
          borderTopLeftRadius: '0px',
          borderTopRightRadius: '0px'
        }
      }

      return baseStyle
    }, [style, fullHeight])

    const contentClassName = cn(
      'fixed inset-x-0 bottom-0 z-50 flex flex-col bg-popover',
      fullHeight ? 'top-0 mt-0 rounded-none' : 'mt-24 h-auto rounded-t-[10px]',
      className
    )

    return (
      <DrawerPortal>
        {!hideOverlay && <DrawerOverlay />}
        <DrawerPrimitive.Content
          ref={contentRef}
          className={contentClassName}
          style={contentStyle}
          {...(label ? { 'aria-describedby': undefined } : {})}
          {...props}
        >
          {label && <DrawerPrimitive.Title className="sr-only">{label}</DrawerPrimitive.Title>}
          {!fullHeight && (
            <div className="mx-auto mt-3 mb-3 shrink-0 h-1 w-9 rounded-full bg-foreground/20" />
          )}
          {children}
        </DrawerPrimitive.Content>
      </DrawerPortal>
    )
  }
)
DrawerContent.displayName = 'DrawerContent'

const DrawerHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('grid gap-1.5 p-4 text-center sm:text-start', className)} {...props} />
)
DrawerHeader.displayName = 'DrawerHeader'

const DrawerFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('mt-auto flex flex-col gap-2 p-4', className)} {...props} />
)
DrawerFooter.displayName = 'DrawerFooter'

const DrawerTitle = React.forwardRef<
  React.ElementRef<typeof DrawerPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DrawerPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DrawerPrimitive.Title ref={ref} className={cn('q-title-sm', className)} {...props} />
))
DrawerTitle.displayName = DrawerPrimitive.Title.displayName

const DrawerDescription = React.forwardRef<
  React.ElementRef<typeof DrawerPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DrawerPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DrawerPrimitive.Description
    ref={ref}
    className={cn('text-[0.95rem] leading-relaxed text-muted-foreground', className)}
    {...props}
  />
))
DrawerDescription.displayName = DrawerPrimitive.Description.displayName

export {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  DrawerPortal,
  DrawerTitle,
  DrawerTrigger
}
