import { useAuth } from "@clerk/expo"
import { Redirect, type Href } from "expo-router"
import { currentDestination } from "@/lib/destination"

export default function Index() {
  const { isSignedIn } = useAuth()
  return <Redirect href={isSignedIn ? (currentDestination() as Href) : "/welcome"} />
}
