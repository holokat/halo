import * as SliderPrimitive from '@radix-ui/react-slider'
import * as React from 'react'

import { cn } from '@/lib/utils'

const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> & {
    hideThumb?: boolean
    enableHoverAnimation?: boolean
  }
>(({ className, hideThumb, enableHoverAnimation, ...props }, ref) => {
  const [isHovered, setIsHovered] = React.useState(false)

  return (
    <SliderPrimitive.Root
      ref={ref}
      className={cn('relative flex w-full touch-none select-none items-center', className)}
      {...props}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={() => setIsHovered(true)}
      onTouchEnd={() => setIsHovered(false)}
    >
      <SliderPrimitive.Track
        className={cn(
          'q-slider-track relative w-full grow overflow-hidden rounded-full bg-foreground/15 cursor-pointer transition-all',
          isHovered && enableHoverAnimation ? 'h-3' : 'h-1'
        )}
      >
        <SliderPrimitive.Range className="q-slider-range absolute h-full bg-foreground rounded-full" />
      </SliderPrimitive.Track>
      {!hideThumb && (
        <SliderPrimitive.Thumb
          className={cn(
            'q-slider-thumb block h-4 w-4 rounded-full bg-foreground cursor-pointer disabled:pointer-events-none disabled:opacity-50'
          )}
        />
      )}
    </SliderPrimitive.Root>
  )
})
Slider.displayName = SliderPrimitive.Root.displayName

export { Slider }
