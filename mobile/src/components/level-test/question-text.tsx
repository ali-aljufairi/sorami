import { Text, type AppTextProps } from "@/components/ui"

export function QuestionText({
  prompt,
  target,
  ...props
}: AppTextProps & { prompt: string; target?: string }) {
  const at = target ? prompt.indexOf(target) : -1
  return (
    <Text ja {...props}>
      {target && at >= 0 ? (
        <>
          {prompt.slice(0, at)}
          <Text {...props} ja style={{ textDecorationLine: "underline" }}>
            {target}
          </Text>
          {prompt.slice(at + target.length)}
        </>
      ) : (
        prompt
      )}
    </Text>
  )
}
