import { View } from "react-native"
import { useUser } from "@clerk/expo"
import { useRouter } from "expo-router"
import {
  BriefcaseBusiness,
  CreditCard,
  FileText,
  GraduationCap,
  Shield,
  Shirt,
  SlidersHorizontal,
  UserRound,
} from "lucide-react-native"
import { useAppearance } from "@/components/providers"
import { openSite } from "@/components/settings/links"
import { ReminderSettings } from "@/components/settings/reminder-settings"
import { SignOut } from "@/components/settings/sign-out"
import { Heading, Row, Screen, Select } from "@/components/ui"
import { useSubscription } from "@/hooks/use-plan"
import { useUserSettings } from "@/hooks/use-settings"

const appearances = [
  { value: "system", label: "Match phone" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const
const planNames = { free: "Free plan", basic: "Basic plan", pro: "Pro plan" }

export default function Settings() {
  const router = useRouter()
  const { user } = useUser()
  const { plan, trialEndsAt } = useSubscription()
  const settings = useUserSettings().data
  const [appearance, setAppearance] = useAppearance()
  const section = { paddingTop: 28 }
  return (
    <Screen title="Settings" back={false}>
      <Row
        icon={UserRound}
        title="Account"
        detail={user?.primaryEmailAddress?.emailAddress}
        onPress={() => router.push("/settings/account")}
      />
      <Row
        icon={GraduationCap}
        title="Learning"
        detail={
          settings && [
            `JLPT N${settings.current_jlpt_level}`,
            `${settings.daily_review_target} reviews a day`,
          ]
        }
        onPress={() => router.push("/settings/learning")}
      />
      <Row icon={SlidersHorizontal} title="Practice" onPress={() => router.push("/settings/practice")} />
      <Row
        icon={CreditCard}
        title="Billing"
        detail={plan && (trialEndsAt ? "Pro trial" : planNames[plan])}
        onPress={() => router.push("/settings/billing")}
      />

      <Heading size="lg" style={section}>
        On this device
      </Heading>
      <View style={{ paddingVertical: 12 }}>
        <Select label="Appearance" value={appearance} options={appearances} onChange={setAppearance} />
      </View>
      <Row icon={Shirt} title="Mochi’s wardrobe" onPress={() => router.push("/wardrobe")} />
      <ReminderSettings />

      <Heading size="lg" style={section}>
        About
      </Heading>
      <View>
        <Row icon={Shield} title="Privacy policy" onPress={() => void openSite("/privacy")} />
        <Row icon={FileText} title="Terms of service" onPress={() => void openSite("/terms")} />
        <Row
          icon={BriefcaseBusiness}
          title="Business information"
          onPress={() => void openSite("/business-info")}
        />
      </View>
      <SignOut />
    </Screen>
  )
}
