const allowed = /^\/(pricing|onboarding(\?[\w=&-]*)?)$/

let destination: string | undefined

export function afterSignIn(value: string | string[] | undefined, fallback: string) {
  return typeof value === "string" && allowed.test(value) ? value : fallback
}

export function rememberDestination(value: string) {
  destination = value.startsWith("/onboarding") ? value : undefined
}

export function clearDestination() {
  destination = undefined
}

export function currentDestination() {
  return destination ?? "/dashboard"
}
