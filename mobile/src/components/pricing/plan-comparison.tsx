import { useState } from "react"
import { View } from "react-native"
import { Check } from "lucide-react-native"
import { Failed, Heading, Loading, Text, UnderlineTabs } from "@/components/ui"
import { useSubscription } from "@/hooks/use-plan"
import { useTheme } from "@/lib/theme"
import { useBillingDetails, usePublicPlans, type PublicPlan } from "./use-billing"

type Period = "month" | "annual"
const periods = [
  { value: "month", label: "Monthly" },
  { value: "annual", label: "Yearly" },
] as const
const featureLabels: Record<string, string> = {
  "Grammar Practice": "Grammar practice",
  "Sentence Constructor": "Sentence building",
  "Core Study feature": "Core study activities",
  "Word & Kanji Flash card": "Vocabulary and kanji flashcards",
  "New Features": "New features",
  "Companian Study limited": "Limited conversation practice",
  "All Basic Features": "Everything in Basic",
  "Unlimited Companion study": "Unlimited conversation practice",
  "Request Features": "Request new features",
}

function Price({ plan, period }: { plan: PublicPlan; period: Period }) {
  const annual = period === "annual" ? plan.annualFee : null
  const price = annual ?? plan.fee
  if (!price) return null
  const yearly = (plan.fee?.amount ?? 0) * 12
  const savings =
    annual && annual.currency === plan.fee?.currency && yearly > 0
      ? Math.floor(((yearly - annual.amount) * 100) / yearly)
      : 0
  return (
    <View>
      <Text>
        <Text size="title" weight="bold">
          {price.currencySymbol}
          {price.amountFormatted}
        </Text>{" "}
        {price.currency} {plan.isRecurring ? (annual ? "/ year" : "/ month") : ""}
      </Text>
      {savings > 0 && <Text size="sm">Save {savings}% compared with monthly billing</Text>}
    </View>
  )
}

function Plan({ plan, period, status }: { plan: PublicPlan; period: Period; status?: string }) {
  const theme = useTheme()
  return (
    <View style={{ gap: 10, paddingVertical: 22, borderBottomWidth: 1, borderColor: theme.border }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Heading size="xl" style={{ flex: 1 }}>
          {plan.name}
        </Heading>
        {status && (
          <Text size="sm" weight="semibold" tone="primary">
            {status}
          </Text>
        )}
      </View>
      <Price plan={plan} period={period} />
      {plan.description && <Text tone="mutedForeground">{plan.description}</Text>}
      {plan.features.map((feature) => (
        <View key={feature.id} style={{ flexDirection: "row", gap: 10 }}>
          <Check size={19} strokeWidth={2.5} color={theme.primary} style={{ marginTop: 2 }} />
          <Text style={{ flex: 1 }}>{featureLabels[feature.name] ?? feature.name}</Text>
        </View>
      ))}
    </View>
  )
}

export function PlanComparison() {
  const plans = usePublicPlans()
  const details = useBillingDetails()
  const { trialEndsAt } = useSubscription()
  const [selection, setSelection] = useState<Period | null>(null)
  if (!plans.data) {
    return plans.isError ? (
      <Failed message="We couldn’t load the plans." onRetry={() => void plans.refetch()} />
    ) : (
      <Loading label="Loading plans…" />
    )
  }
  if (!plans.data.length) {
    return (
      <Text tone="mutedForeground" style={{ paddingVertical: 24 }}>
        No paid plans to show. For help with a subscription, email support@aljufairi.org.
      </Text>
    )
  }
  const items = details.data?.subscriptionItems ?? []
  const current =
    items.find((item) => item.status === "past_due") ??
    items.find((item) => item.status === "active" && !item.plan.isDefault) ??
    items.find((item) => item.status === "active")
  const hasAnnual = plans.data.some((plan) => plan.annualFee)
  const period = hasAnnual ? (selection ?? current?.planPeriod ?? "month") : "month"
  const visible = plans.data.filter((plan) => period === "month" || plan.annualFee || plan.isDefault)

  function status(plan: PublicPlan) {
    if (trialEndsAt && plan.isDefault) return
    const item = items.find(
      (entry) =>
        entry.plan.id === plan.id &&
        (entry.planPeriod === period || plan.isDefault) &&
        (entry.status === "active" || entry.status === "upcoming" || entry.status === "past_due"),
    )
    if (!item) return
    if (item.status === "upcoming") return "Scheduled plan"
    if (item.status === "past_due") return "Payment past due"
    return trialEndsAt ? "Current subscription" : "Current plan"
  }

  return (
    <View>
      {hasAnnual && (
        <UnderlineTabs label="Billing period" options={periods} value={period} onChange={setSelection} />
      )}
      {visible.map((plan) => (
        <Plan key={plan.id} plan={plan} period={period} status={status(plan)} />
      ))}
    </View>
  )
}
