export const siteUrl = (process.env.EXPO_PUBLIC_SITE_URL ?? "https://sorami.aljufairi.org").replace(
  /\/+$/,
  "",
)
export const clerkKey =
  process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "pk_live_Y2xlcmsuc29yYW1pLmFsanVmYWlyaS5vcmck"

const learner = process.env.EXPO_PUBLIC_TEST_LEARNER ?? ""
export const testLearner =
  clerkKey.startsWith("pk_test_") && /^[\w.-]+\+clerk_test@example\.com$/.test(learner) ? learner : undefined
