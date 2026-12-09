# SEDD Sales Forecast — Expo mobile app

The mobile companion for the SEDD marketing-plan and sales-forecast platform. It
talks to the Laravel API under `/api/v1` with Sanctum bearer tokens and covers the
full demo lifecycle for the three roles:

| Role | What the app does |
| --- | --- |
| `officer` (EDO) | Browse marketing plans, search/filter by status, open a plan, record a recommendation/approval/rejection, use the 5-step plan wizard. |
| `company` | Browse plans read-only, create company and single-rep goals, cascade product targets to reps, edit monthly targets with fixed months and rebalancing, record sales on behalf of a rep. |
| `rep` | See their own annual target and 12-month grid (read-only), log live sales, review their own sales history and revoke devices. |

> **Status (9 December 2026):** working demo/MVP. Verified on an iPhone 13 Pro through Expo Go.
> An Android preview APK was built but not device-tested; there is no standalone iOS build or store
> submission. See the [root README](../README.md#current-status-verified-9-december-2026) for the
> full status report.

## Prerequisites

- PHP 8.3+ and Composer (Laravel 12)
- Node.js 20+ and npm
- Expo Go on a phone, or an Android/iOS emulator
- The phone/emulator and the Laravel server on the same network (for a physical phone)

## 1. Start the Laravel API

From the repository root:

```bash
composer install
php artisan migrate:fresh --seed
php artisan serve --host=0.0.0.0 --port=8000
```

`--host=0.0.0.0` is required for a physical phone. The seeder creates the three
demo users, two 2027 rep goals, and January 2027 sales for Nimal Perera.

Sanity check:

```bash
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"rep@sedd.gov.lk\",\"password\":\"rep123\",\"device_name\":\"curl\"}"
```

## 2. Start the Expo app

```bash
cd mobile
npm install
npx expo start --lan
```

**iPhone:** install Expo Go from the App Store, keep the phone and PC on the same Wi-Fi, then
open Expo Go → **Enter URL manually** → `exp://<PC-LAN-IP>:8081`, or scan the QR code with the
Camera app.

**Android:** scan the QR code with Expo Go, or press `a` for an emulator.

> An APK is Android-only and cannot be installed on an iPhone. A standalone iOS app needs an Apple
> Developer Program account and a TestFlight/ad-hoc build.

### API URL resolution

The client resolves the API base URL in this order:

1. `EXPO_PUBLIC_API_URL` when set.
2. In development, the LAN host Expo Go is already using, port `8000`, with
   `/api/v1` appended.
3. Android emulator `http://10.0.2.2:8000/api/v1`, otherwise
   `http://localhost:8000/api/v1`.

The resolved URL is not shown in the UI. To force a host:

```powershell
# PowerShell
$env:EXPO_PUBLIC_API_URL="http://192.168.1.10:8000/api/v1"; npx expo start
```

```bash
# macOS / Linux
EXPO_PUBLIC_API_URL=http://192.168.1.10:8000/api/v1 npx expo start
```

Use your computer's LAN IP, not `localhost`, when running on a physical phone.
Allow inbound TCP `8000` in the Windows firewall if the phone cannot connect.

## Demo accounts

Enter these accounts manually on the login screen. The app no longer exposes
one-tap demo login shortcuts.

| Role | Email | Password |
| --- | --- | --- |
| EDO officer | `officer@sedd.gov.lk` | `officer123` |
| Company | `company@sedd.gov.lk` | `company123` |
| Sales rep (Nimal Perera, rep #1) | `rep@sedd.gov.lk` | `rep123` |

Public registration creates **company** accounts only. Officer and rep accounts are
provisioned by SEDD.

## Suggested demo script

1. **Officer** → Plans. Search/filter, open a plan and record an EDO decision
   (recommended/approved/rejected). Create a plan, then step through the wizard;
   each step saves its own `PATCH`.
2. **Company** → Goals.
   - Switch between **Company** and **Rep** segments.
   - Open Nimal's 2027 goal and tap **Use the seeded demo date · 2027-01-15**.
     The grid shows `16,000` achieved against a `30,000` January target.
   - Tap the pencil to edit monthly targets. Edit a month, lock one or two with the
     fixed toggle, and save. The allocation bar shows allocated vs annual and the
     server rebalances the flexible months.
   - Create a **Single rep** goal, or a **Company cascade** across multiple reps.
     Product rows are accordions; leave the monthly split blank to divide the
     annual target evenly.
3. **Company** → Sales. Pick a rep, set the date to
   **2027-01-15 10:30** (link under the date field), record a sale, then reopen the
   goal: achieved rises immediately because the app invalidates the goal queries.
4. **Rep** → My target shows only Nimal's goal and assigned company goals.
   **Log Sale** records for Nimal and refreshes the same caches.
5. **Profile** (any role) lists the account's device tokens, marks the current
   device, revokes sessions, and signs out. It also has a **Danger zone** card that
   permanently deletes the account after confirming the current password.

## Password reset and account deletion

- **Forgot password?** on the login screen emails a 6-digit code (requested from
  `POST /api/v1/auth/forgot-password`). The reset screen accepts the code plus a new
  password and revokes every existing session on success.
- **Delete account** in the Profile tab calls `DELETE /api/v1/auth/account`. The login,
  tokens, sessions and reset codes are removed; a linked rep profile is unlinked so
  historical goals and sales remain.

Both flows require the backend mail transport to work. In local development the default
`MAIL_MAILER=log` writes the reset email to `storage/logs/laravel.log` instead of sending it.

## Delivering an APK to someone else

The app is a client with no data of its own: it must reach a running Laravel API. The existing
preview APK is hard-wired to the LAN address `http://192.168.1.112:8000/api/v1`, so it **installs
on another phone but cannot log in** off that network.

To hand the app to a supervisor on an Android device, rebuild the APK with a URL the phone can
reach, then install it:

```bash
# Public HTTPS backend (recommended)
EXPO_PUBLIC_API_URL=https://<your-api-host>/api/v1 npx eas-cli build --platform android --profile preview
```

Same-Wi-Fi demos only: use `http://<PC-LAN-IP>:8000/api/v1` and keep `php artisan serve
--host=0.0.0.0 --port=8000` running. An APK cannot be installed on an iPhone. See the
[root README](../README.md#delivering-the-app-to-a-reviewer-or-supervisor) for all options and a
handover checklist.

## Building

The EAS project is already linked as `@apsarawalakulu/sedd-sales-forecast`.

```bash
npx eas-cli login
npx eas-cli build --profile preview --platform android    # installable APK
npx eas-cli build --profile production --platform android # store AAB
npx eas-cli build --profile production --platform ios     # requires Apple credentials
```

Store identifiers live in `app.json` (`lk.gov.sedd.salesforecast`); build profiles live in
`eas.json`. `app.config.js` enables cleartext HTTP only for the `preview` profile.
Set `EXPO_PUBLIC_API_URL` per EAS environment so a release build does not fall back to
the placeholder API host. See `../docs/DEPLOYMENT.md` for the full runbook.

Current artifacts: an Android preview APK was built on 3 December 2026 (98.59 MB) and has
not been installed on a device. No iOS IPA or production AAB has been built.

## Commands

```bash
cd mobile
npx expo start           # dev server
npx tsc --noEmit         # typecheck
npx expo lint            # lint (ESLint + React Compiler rules)
npx expo-doctor          # 19/20 as of 9 Dec 2026 (9 packages behind)
```

Backend contract tests:

```bash
php artisan test         # 88 tests, 585 assertions
vendor/bin/pint --test   # currently reports style diffs in 14 files
```

## Structure

```
mobile/
  src/app/               # Expo Router routes (auth, tabs, plans, goals, sales, profile)
  src/api/               # typed API client and endpoint modules
  src/components/        # shared UI (Screen, Card, fields, badges, KPI cards)
  src/features/plans/    # 5-step wizard and form/patch mapping
  src/lib/               # money/date math, roles, status tones, offline plan template
  src/providers/         # auth/session provider
```

The API is tested by the Laravel feature tests in `tests/Feature/Api/V1`; those
tests are the executable contract for the mobile client.

## Troubleshooting

- **"Cannot reach the API"** — Laravel is not running on `0.0.0.0:8000`, the phone
  is on another network, or the firewall blocks port 8000. Override the host with
  `EXPO_PUBLIC_API_URL` and restart Expo.
- **Session expired** — the client clears the token and returns to the login screen
  automatically on any `401`.
- **`422` on monthly save** — the fixed months alone exceed the annual goal. Unlock
  a month or lower a fixed target; the message is shown above the grid.
- **Empty goals for the rep** — run `php artisan migrate:fresh --seed` again; the
  rep demo user must be linked to Nimal Perera (rep #1).
