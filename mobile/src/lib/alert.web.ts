import type { AlertButton } from "react-native"

export const Alert = {
  alert(title: string, message?: string, buttons: AlertButton[] = []) {
    const confirmed = window.confirm([title, message].filter(Boolean).join("\n\n"))
    const choice = confirmed
      ? buttons.find(({ style }) => style !== "cancel")
      : buttons.find(({ style }) => style === "cancel")
    choice?.onPress?.()
  },
}
