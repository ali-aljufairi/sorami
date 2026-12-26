import { View } from "react-native"
import { useAuth } from "@clerk/expo"
import { useNavigation, useRouter } from "expo-router"
import { ExternalLink } from "lucide-react-native"
import { PlanComparison } from "@/components/pricing/plan-comparison"
import { TrialAccess } from "@/components/pricing/trial-access"
import { openSite, useManagePlan } from "@/components/settings/links"
import { Button, Heading, Row, Screen, Text } from "@/components/ui"

const questions = [
  {
    question: "How do I cancel my subscription?",
    answer:
      "Paid subscriptions automatically renew unless cancelled. You may cancel your subscription at any time through your account settings on the website. Cancellation will take effect at the end of your current billing period. A two-month trial code expires automatically without a charge.",
  },
  {
    question: "Can I get a refund for unused days?",
    answer:
      "Refunds are not available for partial subscription periods. If you cancel your subscription, you will not receive a refund for the remaining days in your current billing cycle.",
  },
]

export default function Pricing() {
  const router = useRouter()
  const navigation = useNavigation()
  const { isSignedIn } = useAuth()
  const manage = useManagePlan()
  return (
    <Screen title="Plans" onBack={() => (navigation.canGoBack() ? router.back() : router.replace("/"))}>
      <TrialAccess />
      <PlanComparison />
      {isSignedIn && (
        <Button
          title="Manage plan on the website"
          variant="outline"
          icon={ExternalLink}
          style={{ marginTop: 20 }}
          onPress={() => void manage()}
        />
      )}
      <Heading size="xl" style={{ paddingTop: 32 }}>
        Billing questions
      </Heading>
      {questions.map(({ question, answer }) => (
        <View key={question} style={{ paddingTop: 14, gap: 4 }}>
          <Text weight="semibold">{question}</Text>
          <Text tone="mutedForeground">{answer}</Text>
        </View>
      ))}
      <View style={{ paddingTop: 16 }}>
        <Row title="Terms of service" onPress={() => void openSite("/terms")} />
        <Row title="Privacy policy" onPress={() => void openSite("/privacy")} />
        <Row title="Business information" onPress={() => void openSite("/business-info")} />
      </View>
    </Screen>
  )
}
