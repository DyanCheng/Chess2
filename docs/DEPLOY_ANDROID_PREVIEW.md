# Deploy Android preview

The preview architecture is:

1. Render runs the NestJS and Socket.IO backend from `backup_main`.
2. Supabase provides Auth and Postgres; only the backend receives the secret key.
3. Expo Build creates an installable Android APK with the public Render URL.

## 1. Deploy the backend

Create a Render Blueprint from `render.yaml` on branch `backup_main`. Enter these
values in the Render dashboard when prompted:

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY`
- `REVENUECAT_SECRET_API_KEY` (leave unset only when purchase validation is not required)

Never put `SUPABASE_SECRET_KEY` or `REVENUECAT_SECRET_API_KEY` in the mobile app,
GitHub variables, or Expo public variables.

After deployment, verify both endpoints:

```text
https://<render-service>.onrender.com/health
https://<render-service>.onrender.com/health/database
```

## 2. Configure the Expo preview environment

Create these variables in the Expo project environment named `preview`:

```text
EXPO_PUBLIC_API_URL=https://<render-service>.onrender.com
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY=<public-android-sdk-key>
EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID=<android-interstitial-unit-id>
```

Values prefixed with `EXPO_PUBLIC_` are embedded in the APK and must never be
secret credentials.

## 3. Build the APK

For a manual build:

```powershell
cd chess-mobile-app/mobile
eas build --platform android --profile preview
```

For CI, set the GitHub repository secret `EXPO_TOKEN` and repository variable
`EAS_PROJECT_READY=true`, then dispatch the `EAS Android` workflow with profile
`preview`. The workflow waits for completion and prints the APK download URL.

The Render free service can sleep after a period of inactivity. The first API
request after sleep can therefore take longer; use a paid always-on instance for
a stable production release.
