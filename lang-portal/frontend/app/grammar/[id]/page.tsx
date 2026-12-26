import { Suspense } from "react"
import { SubscriptionGate } from "@/components/subscription/subscription-gate"
import { LibraryLoading } from "@/components/vocabulary/library-controls"
import { GrammarDetail } from "@/components/grammar/GrammarDetail"

export const metadata = { title: "Grammar point", robots: { index: false } }

export default function GrammarDetailPage() {
  return (
    <SubscriptionGate feature="Grammar">
      <Suspense fallback={<LibraryLoading label="Loading grammar point…" />}>
        <GrammarDetail />
      </Suspense>
    </SubscriptionGate>
  )
}
