import { useUser } from "@clerk/expo"
import { DeleteAccount } from "@/components/settings/delete-account"
import { DisplayName } from "@/components/settings/display-name"
import { openSite } from "@/components/settings/links"
import { Heading, Loading, Row, Screen } from "@/components/ui"

export default function Account() {
  const { user } = useUser()
  return (
    <Screen title="Account">
      {user ? (
        <>
          <DisplayName fallback={user.fullName ?? user.username ?? ""} />
          <Heading size="lg" style={{ paddingTop: 28 }}>
            Email addresses
          </Heading>
          {user.emailAddresses.map((email) => (
            <Row
              key={email.id}
              title={email.emailAddress}
              detail={
                user.emailAddresses.length > 1 && email.id === user.primaryEmailAddressId
                  ? "Primary"
                  : undefined
              }
            />
          ))}
          <Heading size="lg" style={{ paddingTop: 28 }}>
            Sign-in and security
          </Heading>
          {user.externalAccounts.map((account) => (
            <Row
              key={account.id}
              title={account.provider.charAt(0).toUpperCase() + account.provider.slice(1)}
              detail={[account.emailAddress, account.verification?.status !== "verified" && "Not verified"]}
            />
          ))}
          <Row
            title="Manage sign-in on the website"
            onPress={() =>
              void openSite("/settings/account")
                .then(() => user.reload())
                .catch(() => {})
            }
          />
          <DeleteAccount />
        </>
      ) : (
        <Loading label="Loading your account…" />
      )}
    </Screen>
  )
}
