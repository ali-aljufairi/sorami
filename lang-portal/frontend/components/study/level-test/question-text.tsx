export function QuestionText({ prompt, target }: { prompt: string; target?: string }) {
  if (!target) return prompt
  const at = prompt.indexOf(target)
  if (at < 0) return prompt
  return (
    <>
      {prompt.slice(0, at)}
      <u className="decoration-2 underline-offset-8">{target}</u>
      {prompt.slice(at + target.length)}
    </>
  )
}
