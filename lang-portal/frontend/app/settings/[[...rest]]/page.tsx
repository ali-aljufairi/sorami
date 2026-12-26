import { SettingsPage } from "@/components/settings/settings-page"

export const metadata = {
  title: "Settings",
  robots: { index: false, follow: false },
  alternates: { canonical: null },
}

export default function Page() {
  return <SettingsPage />
}
