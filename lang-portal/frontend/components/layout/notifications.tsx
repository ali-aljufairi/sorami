"use client"

import { useState } from "react"
import { ArrowRight, Bell, CalendarClock, CircleCheck, Repeat2 } from "lucide-react"
import { StudyLink } from "@/components/study-session/study-link"
import { useSubscription } from "@/components/subscription/subscription-gate"
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { useQuickStats } from "@/hooks/api/useDashboard"
import { useUserSettings } from "@/hooks/api/useUserSettings"
import { reviewPath } from "@/components/dashboard/dashboard-data"

export function Notifications({ onNavigate }: { onNavigate: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen} modal={false}>
      <DialogTrigger asChild>
        <button type="button" title="Notifications" aria-label="Notifications">
          <Bell size={19} aria-hidden />
        </button>
      </DialogTrigger>
      {open && (
        <DialogContent
          aria-describedby={undefined}
          className="top-[62px] right-0 left-auto max-h-[calc(100dvh-62px)] w-[min(26rem,100vw)] translate-x-0 translate-y-0 overflow-y-auto rounded-none data-[state=open]:animate-none sm:rounded-none max-sm:top-[58px]"
        >
          <DialogTitle className="pr-8 text-2xl">Notifications</DialogTitle>
          <Updates
            navigate={() => {
              setOpen(false)
              onNavigate()
            }}
          />
        </DialogContent>
      )}
    </Dialog>
  )
}

function Updates({ navigate }: { navigate: () => void }) {
  const stats = useQuickStats()
  const settings = useUserSettings()
  const { isLoaded, hasActiveSubscription } = useSubscription()
  if (stats.isError || settings.isError || stats.isPaused || settings.isPaused) {
    return (
      <div role="alert">
        Couldn’t refresh notifications.{" "}
        <button
          type="button"
          className="font-semibold text-primary underline"
          onClick={() => {
            void stats.refetch()
            void settings.refetch()
          }}
        >
          Try again
        </button>
      </div>
    )
  }
  if (!isLoaded || !stats.data || !settings.data) return <p role="status">Checking for updates…</p>
  const { items_in_review: due, review_counts, items_due_within_24_hours: upcoming } = stats.data
  const completed = stats.data.daily_review_progress ?? stats.data.reviews_completed_today
  const target = settings.data.daily_review_target
  const notices = []
  if (due) {
    notices.push({
      Icon: Repeat2,
      title: hasActiveSubscription
        ? due === 1
          ? "1 review is due"
          : due.toLocaleString("en") + " reviews are due"
        : `Choose a plan to review ${due === 1 ? "1 item" : due.toLocaleString("en") + " items"}`,
      href: hasActiveSubscription ? (reviewPath(due, review_counts) ?? "/srs-review") : "/pricing",
    })
  } else if (upcoming) {
    notices.push({
      Icon: CalendarClock,
      title:
        (upcoming === 1 ? "1 review" : upcoming.toLocaleString("en") + " reviews") + " in the next 24 hours",
      href: "/dashboard",
    })
  }
  if (completed !== undefined && completed >= target) {
    notices.push({
      Icon: CircleCheck,
      title: "Daily review goal reached",
      href: "/dashboard",
    })
  }
  if (!notices.length) return <p role="status">No notifications right now</p>
  return (
    <ul>
      {notices.map(({ Icon, title, href }) => (
        <li key={title} className="border-t">
          <StudyLink href={href} onNavigate={navigate} className="flex items-center gap-3 py-4">
            <Icon size={22} className="shrink-0 text-primary" aria-hidden />
            <span className="flex-1 font-semibold">{title}</span>
            <ArrowRight size={18} aria-hidden />
          </StudyLink>
        </li>
      ))}
    </ul>
  )
}
