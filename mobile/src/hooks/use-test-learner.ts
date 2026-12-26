import { useEffect, useState } from "react"
import { useAuth, useSignIn } from "@clerk/expo"
import { testLearner } from "@/lib/config"

const testCode = "424242"
let attempted = false

export function useTestLearner() {
  const { isLoaded, isSignedIn } = useAuth()
  const { signIn } = useSignIn()
  const [pending, setPending] = useState(!!testLearner && !attempted)
  useEffect(() => {
    if (!isLoaded || !testLearner || attempted) return
    attempted = true
    if (isSignedIn) return setPending(false)
    async function open(emailAddress: string) {
      const sent = await signIn.emailCode.sendCode({ emailAddress })
      if (sent.error) throw sent.error
      const verified = await signIn.emailCode.verifyCode({ code: testCode })
      if (verified.error) throw verified.error
      const finished = await signIn.finalize()
      if (finished.error) throw finished.error
    }
    void open(testLearner)
      .catch((error) => console.warn("The test learner couldn’t sign in.", error))
      .finally(() => setPending(false))
  }, [isLoaded, isSignedIn, signIn])
  return pending
}
