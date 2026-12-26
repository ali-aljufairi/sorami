# Sorami for iPhone and Android

The Expo app talks to the same production API as the website. Clerk signs learners in, and the Go service keeps ownership, grading and plan rules on the server.

## Run

Install Node 24 or later, pnpm, Xcode, the Android SDK and JDK 17.

```sh
pnpm install --frozen-lockfile
pnpm android
pnpm ios
```

[.env.example](.env.example) lists the public settings. To work against a local stack, set `EXPO_PUBLIC_SITE_URL` and the matching development `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` when you start Metro. Android needs `adb reverse` for the Metro and site ports.

## Preview without signing in

With Docker running and a development Clerk key in `lang-portal/frontend/.env.local`, start the local services in one terminal and the browser version in another.

```sh
./scripts/test-stack.sh
./scripts/web-preview.sh
```

Open `http://localhost:8090`. The preview signs in a synthetic test learner through development Clerk. `EXPO_PUBLIC_TEST_LEARNER` only accepts a `+clerk_test@example.com` address with a `pk_test_` key, so release builds always ask learners to sign in. Set the same variable when you start Metro to use the test learner on a phone or emulator.

Study reminders are only available in the installed apps.

## Check

```sh
pnpm typecheck
pnpm test
```

## Build

`pnpm build:apk` writes `dist/sorami.apk`. Set `SORAMI_KEYSTORE` and `SORAMI_KEYSTORE_PASSWORD_FILE` first. Keep the same keystore for every release, or Android refuses the update.

`pnpm build:ipa` writes an unsigned `dist/sorami.ipa` for sideloading. The personal-team plugin removes the push, associated-domain and Apple sign-in entitlements that a free Apple team can't use.

The `android` and `ios` folders are generated. Change native settings in app.json or a config plugin.

## Sign-in

Clerk's Native API must be on, and `sorami://sso-callback` must be an allowed redirect.
