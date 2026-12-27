"use client"

import * as React from "react"
import { cn } from "@/shared/lib/utils"
import { Tabs as TabsPrimitive } from "radix-ui"

// shadcn Tabs, restyled as a segmented pill (docs/DESIGN.md, "Tabs with counts"). The counts inside a tab use the
// pattern of the 21st.dev "Tabs with Count Badge" (an outlined number that quietens when inactive). The active pill
// slides between tabs (structure of the 21st.dev "Animated Tabs" by SmoothUI, rebuilt in CSS without an animation
// library): one layer under the labels, clipped to the active tab's box, with the clip transitioned. The layer
// comes first in the list and the triggers are positioned, so the labels paint above it without a z-index.
function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col gap-2", className)} {...props} />
}

type Box = { x: number; y: number; w: number; h: number; sw: number; sh: number }

function TabsList({
  className,
  indicatorClassName,
  children,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> & { indicatorClassName?: string }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [box, setBox] = React.useState<Box | null>(null)

  React.useLayoutEffect(() => {
    const list = ref.current
    if (!list) return
    const measure = () => {
      const active = list.querySelector<HTMLElement>('[role="tab"][data-state="active"]')
      if (!active) return setBox(null)
      const tabs = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]'))
      // offsetLeft/Top and the layer's top-left both measure from the list's padding edge. The layer spans
      // every tab, so the pill follows a tab scrolled sideways or wrapped onto a second row.
      const next = {
        x: active.offsetLeft, y: active.offsetTop, w: active.offsetWidth, h: active.offsetHeight,
        // From the tabs, never from the list's scroll size: that includes this layer, so it could only ever grow
        // (a stale width after a resize or a switch to a language with shorter labels).
        sw: Math.max(...tabs.map((tab) => tab.offsetLeft + tab.offsetWidth)),
        sh: Math.max(...tabs.map((tab) => tab.offsetTop + tab.offsetHeight)),
      }
      setBox((prev) =>
        prev && (Object.keys(next) as (keyof Box)[]).every((k) => prev[k] === next[k]) ? prev : next
      )
    }
    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(list)
    list.querySelectorAll('[role="tab"]').forEach((tab) => resize.observe(tab))
    const mutation = new MutationObserver(measure)
    mutation.observe(list, { subtree: true, attributes: true, attributeFilter: ["data-state"] })
    return () => {
      resize.disconnect()
      mutation.disconnect()
    }
  }, [])

  return (
    <TabsPrimitive.List
      ref={ref}
      data-slot="tabs-list"
      data-indicator={box ? "ready" : undefined}
      className={cn(
        "group/list relative inline-flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-full bg-muted p-1",
        className
      )}
      {...props}
    >
      {box && (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-0 left-0 bg-card transition-[clip-path] duration-(--duration-panel) ease-standard",
            indicatorClassName
          )}
          style={{
            width: box.sw,
            height: box.sh,
            clipPath: `inset(${box.y}px ${box.sw - box.x - box.w}px ${box.sh - box.y - box.h}px ${box.x}px round 9999px)`,
          }}
        />
      )}
      {children}
    </TabsPrimitive.List>
  )
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        // until the sliding layer is measured, the active tab paints its own pill, so the first paint is right
        "group/trigger relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium sm:gap-2 sm:px-3.5 sm:text-base whitespace-nowrap text-muted-foreground transition-colors duration-(--duration-fast) ease-standard hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-card data-[state=active]:text-foreground group-data-[indicator=ready]/list:data-[state=active]:bg-transparent pointer-coarse:h-10",
        className
      )}
      {...props}
    />
  )
}

// The number in a tab label: outlined, tabular, quieter while its tab is inactive. Key it by the value to
// replay the settle animation when the number changes.
function TabCount({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "tabular inline-flex min-w-6 items-center justify-center rounded-full border px-1.5 text-xs font-medium text-muted-foreground group-data-[state=active]/trigger:text-foreground",
        className
      )}
    >
      {children}
    </span>
  )
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content data-slot="tabs-content" className={cn("flex-1 outline-none", className)} {...props} />
}

export { Tabs, TabsList, TabsTrigger, TabsContent, TabCount }
