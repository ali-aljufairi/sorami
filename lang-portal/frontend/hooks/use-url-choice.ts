import { useSearchParams } from "next/navigation"
import { updateLibraryParams } from "@/components/vocabulary/library-navigation"

export function useUrlChoice<Choice extends string>(key: string, choices: readonly [Choice, ...Choice[]]) {
  const value = useSearchParams().get(key)
  const selected = choices.find((choice) => choice === value) ?? choices[0]
  const select = (choice: Choice) =>
    updateLibraryParams({ [key]: choice === choices[0] ? null : choice }, true)
  return [selected, select] as const
}
