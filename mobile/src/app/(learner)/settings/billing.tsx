import { View } from "react-native"
import { useRouter } from "expo-router"
import { ExternalLink } from "lucide-react-native"
import { PlanStatus } from "@/components/pricing/plan-status"
import { TrialAccess } from "@/components/pricing/trial-access"
import { openSite, useManagePlan } from "@/components/settings/links"
import { Button, Row, Screen } from "@/components/ui"

export default function Billing() {
  const router = useRouter()
  const manage = useManagePlan()
  return (
    <Screen title="Billing">
      <View style={{ gap: 20 }}>
        <PlanStatus />
        <TrialAccess />
        <Button
          title="Manage plan on the website"
          variant="outline"
          icon={ExternalLink}
          onPress={() => void manage()}
        />
        <View>
          <Row title="Compare plans" onPress={() => router.push("/pricing")} />
          <Row
            title="Specified Commercial Transactions Act disclosure"
            onPress={() => void openSite("/terms#commercial-transactions-act")}
          />
        </View>
      </View>
    </Screen>
  )
}
