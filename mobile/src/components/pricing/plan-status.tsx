import { View } from "react-native"
import { Button, Failed, Heading, Loading, Text } from "@/components/ui"
import { useSubscription } from "@/hooks/use-plan"
import { useTheme } from "@/lib/theme"
import { useBillingDetails } from "./use-billing"

const names = { free: "Free plan", basic: "Basic plan", pro: "Pro plan" }
const day = (value: Date) =>
  value.toLocaleDateString("en", { month: "long", day: "numeric", year: "numeric" })

export function PlanStatus() {
  const theme = useTheme()
  const { plan, isError, refetch, trialEndsAt } = useSubscription()
  const details = useBillingDetails()
  if (!plan) {
    return isError ? (
      <Failed message="We couldn’t check your plan." onRetry={() => void refetch()} />
    ) : (
      <Loading label="Checking your plan…" />
    )
  }
  const data = details.data
  const next = data?.nextPayment
  const ending = data?.subscriptionItems.find((item) => item.status === "active" && item.canceledAt)
  return (
    <View style={{ gap: 6, paddingBottom: 20, borderBottomWidth: 1, borderColor: theme.border }}>
      <Heading size="xl">{names[plan]}</Heading>
      {data && !trialEndsAt && plan !== "free" && (
        <Text tone="mutedForeground">Active since {day(data.activeAt)}</Text>
      )}
      {data?.pastDueAt && (
        <Text tone="destructive">
          Payment overdue since {day(data.pastDueAt)}. Check your payment method on the website.
        </Text>
      )}
      {ending && (
        <Text>
          {ending.periodEnd
            ? `Your ${ending.plan.name} subscription ends on ${day(ending.periodEnd)}.`
            : `Your ${ending.plan.name} subscription ends after this billing period.`}
        </Text>
      )}
      {next && next.amount.amount > 0 && (
        <Text>
          Next payment of {next.amount.currency} {next.amount.amountFormatted} on {day(next.date)}.
        </Text>
      )}
      {details.isError && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text size="sm" tone="mutedForeground" style={{ flex: 1 }}>
            Couldn’t load billing details.
          </Text>
          <Button title="Try again" variant="ghost" onPress={() => void details.refetch()} />
        </View>
      )}
    </View>
  )
}
