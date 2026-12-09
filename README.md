# SEDD Sales Forecast — Laravel API + Expo mobile app

End-to-end sales-forecast system for the Small Enterprise Development Division (SEDD):

- **Laravel 12 JSON API** (`/api/v1`) secured with Sanctum bearer tokens.
- **Native Expo / React Native app** (`mobile/`) for EDO officers, company managers and sales reps.
- **Inertia + React web UI** served by the same Laravel application (legacy-compatible admin surface).

The app covers marketing plans, EDO review/approval, company and rep sales goals, monthly target
editing with rebalancing, live sales entry and device/session management.

> **Status: working demo / MVP — last verified 9 December 2026.**
> The API and the mobile app run end-to-end against seeded data. The app has been opened and
> logged into on an iPhone 13 Pro through **Expo Go**, and the web UI runs in Safari and desktop
> browsers. An **Android preview APK** has been built, but it is Android-only and has not been
> installed on a physical Android device. This repository is **not production-ready and not
> publishable to the app stores yet**. See
> [Current status](#current-status-verified-9-december-2026) for the evidence and
> [Readiness](#readiness) for the remaining gaps.

---

## Contents

- [What is in this repository](#what-is-in-this-repository)
- [Current status](#current-status-verified-9-december-2026)
- [Delivering the app to a reviewer or supervisor](#delivering-the-app-to-a-reviewer-or-supervisor)
- [Roles and features](#roles-and-features)
- [Tech stack](#tech-stack)
- [Relationship to the legacy website](#relationship-to-the-legacy-website)
- [Quick start](#quick-start)
- [Demo accounts](#demo-accounts-development-only)
- [API surface](#api-surface)
- [Production deployment](#production-deployment)
- [Tests and checks](#tests-and-checks)
- [Readiness](#readiness)
- [Security notes](#security-notes)
- [Repository layout](#repository-layout)
- [License](#license)

---

## What is in this repository

| Path | Purpose |
| --- | --- |
| `app/`, `config/`, `database/`, `routes/`, `tests/` | Laravel 12 API + supporting domain code and feature tests |
| `resources/js/` | Inertia + React web UI (plans, forecast, auth) |
| `mobile/` | Expo SDK 58 / React Native app (Expo Router, TanStack Query, React Hook Form + Zod, SecureStore) |
| `routes/api.php` | Versioned mobile/third-party API under `/api/v1` |
| `routes/web.php`, `routes/forecast.php` | Inertia web routes |

The web UI and the mobile app share the same database and API, but the mobile client is a separate
native implementation — it is **not** a WebView wrapper.

---

## Current status (verified 9 December 2026)

### What works

| Area | Status | Notes |
| --- | --- | --- |
| Laravel API | Working | Sanctum auth, plans, goals, sales, devices, password reset and account deletion. |
| Mobile app on iPhone | Working via Expo Go | Opened and logged in on an iPhone 13 Pro. Requires the PC to run Laravel and Expo on the same Wi-Fi. |
| Mobile app on Android | Not device-tested | A preview APK was built, but it has not been installed or run on a physical Android device. |
| Web app | Working | Safari and desktop browsers. The custom web shell uses `100dvh` so the tab bar stays above iOS Safari's bottom toolbar. |
| Android preview APK | Built | EAS build `dd5fe346-eb96-4280-94d4-ea12098b5971`, **98.59 MB**, built 3 December 2026. Android-only; not usable on an iPhone. |
| Standalone iOS app (IPA/TestFlight) | Not built | Needs an Apple Developer Program account and a registered device or TestFlight review. |
| Production backend | Not deployed | The current demo API runs locally on the PC over HTTP. |
| App Store / Play Store | Not submitted | No store listing, screenshots, privacy policy URL or production signing yet. |

### Verification evidence

| Check | Result |
| --- | --- |
| `php artisan test` | **88 passed, 585 assertions** (9 December 2026) |
| `npx tsc --noEmit` | Clean |
| `npx expo lint` | Clean |
| `npx expo-doctor` | **19/20** — 9 packages are behind the patch/minor versions Expo expects |
| `npm audit --omit=dev` | **0 vulnerabilities** |
| `vendor/bin/pint --test` | **Fails** — style diffs in 14 files (not auto-fixed) |
| Web production export | Succeeds; emits the custom `mobile/public/index.html` with `100dvh` and `viewport-fit=cover` |
| Android preview APK | Built successfully; not installed or tested on a device |
| iOS standalone build | Not built |
| Physical device run | iPhone 13 Pro via Expo Go only; no standalone app installed |

### Current demo environment

| Component | Address / command |
| --- | --- |
| Laravel API | `php artisan serve --host=0.0.0.0 --port=8000` |
| Expo / Metro | `cd mobile && npx expo start --lan --port=8081` |
| iPhone | Expo Go → `exp://<PC-LAN-IP>:8081` |
| API base URL | `http://<PC-LAN-IP>:8000/api/v1` |
| Current test LAN IP | `192.168.1.112` (private address; replace it if the PC's IP changes) |

The current Android preview APK is compiled against `http://192.168.1.112:8000/api/v1`. The URL is
baked in at build time, so **rebuild the APK if the PC's LAN IP changes**. Windows Firewall must
allow inbound TCP `8000` (API) and `8081` (Expo) on the active network profile.

### Known limitations

- The demo needs the PC awake and both servers running; there is no public or cloud deployment.
- No offline mode. Field use with poor connectivity is not handled yet.
- No standalone iOS build, TestFlight build or App Store submission.
- The Android preview APK is untested on a physical Android device and is not a Play Store build.
- Demo accounts and passwords are public by design; never seed them in production.
- No email verification, profile/password editing, or admin UI for provisioning officers/reps.
- No mobile unit or E2E tests yet.
- `expo-doctor` reports 9 packages behind the SDK-recommended versions.
- Pint reports formatting differences in 14 PHP files; they have not been auto-fixed.
- Store identifiers (`lk.gov.sedd.salesforecast`) are candidates and still need SEDD confirmation.

---

## Delivering the app to a reviewer or supervisor

This section covers handing the app to someone else — for example a supervisor who wants to
**install it on an Android phone and use it**, without a store submission.

### Read this first: the app is a client, not a standalone product

The mobile app has **no data of its own**. Every screen calls the Laravel API. If the phone cannot
reach a running API, the app installs fine but **login and every screen fail** with
`Cannot reach the API`.

The currently built Android preview APK is compiled against the LAN address
`http://192.168.1.112:8000/api/v1` (`EXPO_PUBLIC_API_URL` baked in at build time). That address
only exists on the developer's PC and Wi-Fi, so **that APK will not work on another device or
network**. It installs, but it cannot log in.

Therefore, "install on any Android device" requires two things:

1. A **public HTTPS backend** (or a network the phone can reach), and
2. An APK **rebuilt** with `EXPO_PUBLIC_API_URL` pointing at that backend.

### Choose a delivery option

| Option | Works where | Cost | Needs | Verdict |
| --- | --- | --- | --- | --- |
| **1. Cloud backend** | Any Android device, anywhere | Free/cheap tier | A host account (Render, Railway, Fly.io) and a database | **Recommended for a real handover** |
| **2. Same-Wi-Fi only** | Only on the developer's PC + Wi-Fi | Free | The PC stays on; same network | Quick demo at a desk only |
| **3. Temporary tunnel** | Anywhere, while the PC + tunnel run | Free | `cloudflared`/`ngrok` running on the PC | Temporary; URL changes on restart |

**Option 1 — Cloud backend (recommended).**

1. Deploy this Laravel app to a host that supports PHP (Render, Railway, Fly.io) with a managed
   MySQL/PostgreSQL database and HTTPS. See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
2. Run `php artisan migrate --seed` once on the host to create the demo accounts.
3. Build the APK with the public URL baked in:
   ```bash
   cd mobile
   EXPO_PUBLIC_API_URL=https://<your-api-host>/api/v1 npx eas-cli build --platform android --profile preview
   ```
4. Send the supervisor the EAS build link / APK. It now works on any Android device, anywhere.

**Option 2 — Same-Wi-Fi only (fastest, zero cost).**

Rebuild the APK with the PC's current LAN IP, then install it only on a phone on the same Wi-Fi:
```bash
cd mobile
EXPO_PUBLIC_API_URL=http://<PC-LAN-IP>:8000/api/v1 npx eas-cli build --platform android --profile preview
```
The PC must run `php artisan serve --host=0.0.0.0 --port=8000`, and Windows Firewall must allow
inbound TCP `8000`. This is **not** a real handover — it breaks as soon as the PC sleeps or the
IP changes.

**Option 3 — Temporary public tunnel.**

Expose the local API with `cloudflared tunnel --url http://localhost:8000` (or `ngrok http 8000`),
then rebuild the APK with the tunnel URL. Works off-network, but only while the PC and tunnel are
running, and free tunnel URLs change on each restart.

### Before you hand over — checklist

- [ ] Decide the backend option above (cloud, same-Wi-Fi, or tunnel).
- [ ] Confirm the supervisor's device is **Android** (an APK cannot be installed on an iPhone).
- [ ] Rebuild the APK with the correct `EXPO_PUBLIC_API_URL`; the old LAN-bound APK is stale.
- [ ] Install it on a real Android phone and log in with a demo account before sending it.
- [ ] Send the APK/build link, the demo credentials, and this README.
- [ ] Tell the supervisor the app is a demo/MVP (see [Readiness](#readiness)); it is not
      production software.

### Demo credentials for the handover

See [Demo accounts](#demo-accounts-development-only). These are public by design and must be
removed before any real deployment.

> **No App Store or Play Store publishing is required for this handover.** An internal EAS build
> (the `preview` profile, an installable APK) is enough. Store submission is only needed for a
> public listing.

---

## Roles and features

| Role | Capabilities |
| --- | --- |
| `officer` (EDO) | Browse/search/filter marketing plans; open a plan; record a recommendation, approval or rejection; create and edit plans with the 5-step wizard; attach multiple plans per business. |
| `company` | Browse plans read-only; create company goals and single-rep goals; cascade product targets to reps; edit monthly targets with fixed-month locking and rebalancing; record sales on behalf of a rep. |
| `rep` | See the annual target and 12-month grid (read-only); log live sales; review sales history; manage device sessions. |

Public registration creates **company** accounts only. Officer and rep accounts are provisioned by
SEDD (currently via database seeders — there is no admin provisioning UI yet).

### Main flows

- **Marketing plan wizard** — header, market analysis, strategy (7 Ps / SWOT / 4 Ps), budgets and
  forecasts, action plan. Each wizard step saves its own `PATCH`, so a draft can be resumed.
- **EDO review** — `recommended` / `approved` / `rejected` with notes, shown as a status banner.
- **Goals** — single-rep goals or company goals cascaded across products and reps; monthly targets
  can be locked and the server rebalances the flexible months so the annual target is preserved.
- **Sales** — company records a sale for a rep, or a rep records their own; goal progress updates
  immediately through query invalidation.
- **Devices** — Sanctum token sessions can be listed and revoked from the profile tab.

---

## Tech stack

**Backend**

- PHP 8.2+, Laravel 12, Sanctum 4
- SQLite by default (any Laravel-supported database works)
- Inertia 3 + React 19 + Vite 7 + Tailwind 4 for the web UI
- PHPUnit feature tests under `tests/Feature`

**Mobile**

- Expo SDK 58, React Native 0.88, React 19.3
- Expo Router (file-based routing), TypeScript
- TanStack Query 5 for server state
- React Hook Form 7 + Zod 4 for forms and validation
- `expo-secure-store` for the bearer token
- `expo-device` for device/session naming

---

## Relationship to the legacy website

The site running at `localhost:8001` is a **separate, older checkout** (`sales_test`) with its own
database and demo accounts. It is not part of this repository, and its data is not shared with this
API.

This repository is the current codebase: the mobile app talks to this API, and the Inertia web UI in
`resources/js/` is the newer web surface. Some features differ between the two web generations —
for example, the legacy site allows officer self-registration, has plan delete/print/import, and has
no approval screen, while this codebase adds approval data, sales, devices and the rep role.

---

## Quick start

### Prerequisites

- PHP 8.2+ and Composer
- Node.js 20+ and npm
- Expo Go on a phone, or an Android/iOS emulator
- The phone/emulator and the Laravel server on the same network (for a physical phone)

### 1. Start the API

From the repository root:

```bash
composer install
cp .env.example .env          # Windows: copy .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve --host=0.0.0.0 --port=8000
```

`.env` is **not** committed to this repository. Always create it from `.env.example` and generate a
fresh application key. The default `.env.example` uses SQLite; the database file is created by the
migrations.

`--host=0.0.0.0` is required for a physical phone. The seeder creates the demo users, two 2027 rep
goals and January 2027 sales for the seeded rep.

Sanity check:

```bash
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"rep@sedd.gov.lk\",\"password\":\"rep123\",\"device_name\":\"curl\"}"
```

### 2. Start the mobile app

```bash
cd mobile
npm install
npx expo start --lan
```

The command prints a QR code and a LAN URL. Keep the phone and the PC on the same Wi-Fi.

**iPhone (the current demo path):**

1. Install **Expo Go** from the App Store.
2. Open Expo Go and choose **Enter URL manually**.
3. Enter `exp://<PC-LAN-IP>:8081` (the URL Expo prints), or scan the QR code with the Camera app.
4. Log in with a [demo account](#demo-accounts-development-only).

**Android:** scan the QR code with Expo Go, or press `a` for an emulator. An APK is not required for
development.

**Android preview APK (optional):**

```bash
cd mobile
npx eas-cli build --platform android --profile preview
```

The `preview` profile produces an installable APK. Set `EXPO_PUBLIC_API_URL` in the EAS `preview`
environment first. `mobile/app.config.js` enables cleartext HTTP **only for preview builds** so the
APK can reach a Laravel server on the LAN; production builds keep cleartext disabled.

> **iPhone note:** an APK cannot be installed on an iPhone. A standalone iOS app needs an Apple
> Developer Program account and an EAS/TestFlight or ad-hoc build.

**API URL resolution** (`mobile/src/api/client.ts`):

1. `EXPO_PUBLIC_API_URL` when set (use this for staging/production).
2. In development: the LAN host Expo Go is already using, port `8000`, with `/api/v1` appended.
3. Android emulator `http://10.0.2.2:8000/api/v1`, otherwise `http://localhost:8000/api/v1`.

The resolved URL is not shown in the UI. To force a host:

```powershell
# PowerShell
$env:EXPO_PUBLIC_API_URL="http://192.168.1.10:8000/api/v1"; npx expo start
```

```bash
# macOS / Linux
EXPO_PUBLIC_API_URL=http://192.168.1.10:8000/api/v1 npx expo start
```

> **Production note:** when `EXPO_PUBLIC_API_URL` is not set in a release build, the client falls
> back to `https://api.sales-forecast.example/api/v1`. That host is a placeholder — a store build
> must set `EXPO_PUBLIC_API_URL` to the real HTTPS API before building.

### 3. Web UI (optional)

```bash
npm install
npm run build     # production assets
npm run dev       # Vite dev server
```

Then open the Laravel app (for example `http://localhost:8000/login`).

---

## Demo accounts (development only)

Seeded by `database/seeders/AdminUserSeeder.php`:

| Role | Email | Password |
| --- | --- | --- |
| EDO officer | `officer@sedd.gov.lk` | `officer123` |
| Company manager | `company@sedd.gov.lk` | `company123` |
| Sales rep (Nimal Perera) | `rep@sedd.gov.lk` | `rep123` |

Legacy demo accounts (`officer@sedd.lk`, `company@agrofoods.lk`) are also created so old bookmarks
keep working.

> **Do not run these seeders in production.** The passwords are public by design, and officer/rep
> accounts are currently created only this way. Replace the seeder with a real provisioning flow
> before deploying.

Use these credentials on the mobile login screen (and the web login form).

---

## API surface

All routes are prefixed with `/api/v1`.

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/auth/login`, `/auth/register` | Public, rate limited (5 attempts/minute/email+IP). Registration always creates a `company` account. |
| `POST` | `/auth/forgot-password` | Email a 6-digit reset code. Always returns the same generic message (no account enumeration). |
| `POST` | `/auth/reset-password` | Reset the password with `email`, `code`, `password`, `password_confirmation`. Revokes every existing token. |
| `GET` | `/auth/me` | Current user |
| `POST` | `/auth/logout` | Revoke the current token |
| `DELETE` | `/auth/account` | Permanently delete the signed-in account (`password` confirmation). Rep profile is unlinked; historical goals/sales are retained. |
| `GET` | `/devices` | List device sessions |
| `DELETE` | `/devices/{tokenId}` | Revoke a device |
| `GET` | `/marketing-plans` | Paginated list with `search` + `status` filters |
| `GET` | `/marketing-plans/template` | Officer-only blank template |
| `POST` | `/marketing-plans` | Create a plan |
| `GET` | `/marketing-plans/{plan}` | Plan detail |
| `PUT/PATCH` | `/marketing-plans/{plan}` | Update a plan (whole document or a wizard step) |
| `POST` | `/marketing-plans/{plan}/review` | EDO decision (`recommended` / `approved` / `rejected` + notes) |
| `DELETE` | `/marketing-plans/{plan}` | Soft-delete a plan (API only; no mobile UI yet) |
| `GET` | `/reps` | Rep picker |
| `GET/POST` | `/reps/me/sales` | A rep's own sales |
| `GET/POST` | `/reps/{rep}/sales` | Sales recorded by a company manager |
| `GET` | `/goals` | Sales goals (company goals + rep goals) |
| `POST` | `/goals`, `/company-goals` | Create a single-rep goal or a cascaded company goal |
| `GET` | `/goals/{goal}` | Goal grid (`as_of` supported) |
| `PUT/PATCH` | `/goals/{goal}/months` | Save monthly targets; rebalances non-fixed months |
| `DELETE` | `/goals/{goal}` | Delete a goal (API only; no mobile UI yet) |

Authorization policies live under `app/Policies`; EDO review is officer-only, goal and sales
management is company/rep-scoped.

---

## Production deployment

The full runbook is in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md). Short version:

**Backend**

1. Copy `.env.production.example` to `.env` and fill in the HTTPS `APP_URL`, database and SMTP
   settings.
2. Run `php artisan key:generate` — never reuse a key from the old repository history.
3. `composer install --no-dev --optimize-autoloader`, `php artisan migrate --force`, then cache
   config/routes/views.
4. Run a supervised `queue:work` worker and the `schedule:run` cron entry.
5. **Do not seed** in production: `DatabaseSeeder` creates demo accounts with public passwords.

**Mobile**

`mobile/app.json` contains the candidate store identifiers (`lk.gov.sedd.salesforecast`), `versionCode`
1, `buildNumber` "1", the iOS encryption declaration, and the linked EAS project
`@apsarawalakulu/sedd-sales-forecast`. `mobile/eas.json` defines `development`, `preview` and
`production` profiles; `preview` builds an APK, `production` builds the store artifact.

```bash
cd mobile
npx eas-cli login
npx eas-cli build --platform android --profile production
npx eas-cli build --platform ios --profile production   # requires Apple credentials
```

Set `EXPO_PUBLIC_API_URL` as an EAS environment variable for each profile; without it a release
build falls back to the placeholder API host. The `preview` environment currently points at the
PC's LAN API for local testing; production must point at the real HTTPS API. iOS builds additionally
require an Apple Developer Program account, signing credentials and a registered device or
TestFlight setup.

Current distribution state: **Android preview APK built**; **no production AAB**, **no iOS IPA**, and
**no store submission** yet.

---

## Tests and checks

Backend:

```bash
php artisan test          # 88 tests, 585 assertions
vendor/bin/pint --test    # PHP formatting
```

Mobile:

```bash
cd mobile
npx tsc --noEmit          # typecheck
npx expo lint             # ESLint + React Compiler rules
npx expo-doctor           # dependency/config diagnostics
```

Last recorded results in this workspace (9 December 2026 unless noted):

- `php artisan test` — **88 passed, 585 assertions**
- `npx tsc --noEmit` — clean
- `npx expo lint` — clean
- `npx expo-doctor` — **19/20** (9 SDK packages behind the patch/minor versions Expo expects; run `npx expo install --check`)
- `npm audit --omit=dev` — **0 vulnerabilities**
- `vendor/bin/pint --test` — **fails** (style diffs in 14 files; not auto-fixed)
- Web production export — succeeds (3 December 2026)
- Android preview APK — built, **98.59 MB** (3 December 2026); not installed or tested on a device
- iOS standalone build — not built
- Physical device run — iPhone 13 Pro via Expo Go; no standalone app installed
- **No mobile unit/E2E tests yet**

---

## Readiness

### Working today

- Sanctum bearer auth, token expiry handling, device session listing/revocation.
- Password reset by emailed 6-digit code, and self-service account deletion from the Profile screen.
- Marketing plans: create, edit, paginated/searchable list, detail, EDO review.
- Goals: single-rep and company cascade, monthly grid, fixed-month locking, server rebalancing.
- Sales entry/history for company managers and reps; goal progress updates.
- Role-gated navigation and per-role home routes.
- 88 backend feature tests; TypeScript and lint clean.
- EAS project linked (`@apsarawalakulu/sedd-sales-forecast`) and an Android preview APK built.
- App opened and logged into on an iPhone 13 Pro through Expo Go.
- Web UI works in Safari; the custom web shell keeps the tab bar above iOS Safari's toolbar.
- Demo-login shortcuts removed from the login screen; accounts are documented in this README.

### Required before a public release

**Store / build**

- Build and test a standalone **iOS** app (TestFlight or ad-hoc IPA). This needs an Apple Developer
  Program account, signing credentials and a registered iPhone.
- Build a production **Android AAB**, install it on a physical Android device, and use Play internal
  testing before a store release.
- Confirm the store identifiers (`lk.gov.sedd.salesforecast`) with SEDD **before** the first
  submission; they are set in `mobile/app.json`.
- Store listings, screenshots, privacy policy URL, support URL and the Play data-safety form.
- Rebuild the Android preview APK if the PC's LAN IP changes; the current artifact has the LAN API
  URL baked in.

**Backend**

- Hosted HTTPS API with MySQL/PostgreSQL; `APP_ENV=production`, `APP_DEBUG=false`.
- Real mail transport (reset codes are emailed), queue worker + scheduler, backups, monitoring and
  log retention. See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
- Rotate `APP_KEY` and purge the old `.env` from any previous repository history.
- Host the web UI behind the same production domain and TLS.

**Accounts and security**

- Email verification (not implemented; reset and deletion are).
- Profile/password editing.
- Admin provisioning for officers and reps, plus rep ↔ company assignment. Today this is
  seeder-only, and companies cannot add reps.
- Remove demo users and demo passwords from production seeding.

**Quality and operations**

- Mobile unit tests plus at least one E2E flow (Maestro/Detox); CI on every pull request.
- Crash reporting (Sentry/Crashlytics), analytics and API monitoring.
- Offline handling or an explicit online-only policy (field sales often has poor connectivity).
- Accessibility review and, for the Sri Lankan context, Sinhala/Tamil localisation.
- Data migration/import plan if existing website data must move into this API.
- Fix the 14 PHP files reported by `vendor/bin/pint --test` and update the 9 Expo packages flagged
  by `npx expo-doctor`.

---

## Security notes

- `.env` is **not tracked** in this repository. Create it from `.env.example`; never commit it.
- A `.env` file was committed in the history of the previous public repository
  (`parsachintha/sales-forecast`). Treat that `APP_KEY` as compromised and generate a new key for any
  real deployment (`php artisan key:generate`).
- Demo credentials in `AdminUserSeeder` are public by design. Do not run that seeder in production.
- Mobile tokens are stored in `expo-secure-store` and sent as Sanctum bearer tokens.
- The Android **preview** build allows cleartext HTTP only through `mobile/app.config.js` so it can
  reach the LAN demo API. Production builds keep Android's default (cleartext disabled). Never use
  the preview profile for public distribution.
- `EXPO_PUBLIC_API_URL` is embedded in the client bundle. It is configuration, not a secret — never
  put API keys or credentials in it.
- Public login/register endpoints are rate limited; add broader API rate limits and monitoring
  before exposing the service publicly.
- Password reset codes are 6 digits, stored hashed, expire after 60 minutes, are single-use, and
  revoke every existing token when used. Reset requests always return the same generic response so
  the endpoint cannot be used to discover registered emails.
- Account deletion requires the current password and removes the login, tokens, sessions and reset
  codes; the linked rep profile is unlinked so historical goals and sales are retained.

---

## Repository layout

```text
.
├── app/                  Laravel controllers, requests, models, policies, services
├── bootstrap/            Framework bootstrap
├── config/               Laravel configuration
├── database/             Migrations, factories, seeders, SQLite database (not committed)
├── docs/                 Deployment runbook
├── mobile/               Expo / React Native app
│   ├── app.config.js     Preview-only Android cleartext configuration
│   ├── eas.json          EAS build profiles (development / preview / production)
│   ├── public/index.html Custom web shell (100dvh, viewport-fit=cover)
│   ├── src/app/          Expo Router routes (auth, tabs, plans, goals, sales, profile)
│   ├── src/api/          Typed API client and endpoint modules
│   ├── src/components/   Shared UI (Screen, Card, fields, badges, KPI cards)
│   ├── src/features/     Plan wizard and form/patch mapping
│   ├── src/lib/          Money/date math, roles, status tones, offline template
│   └── src/providers/    Auth/session provider
├── resources/js/         Inertia + React web UI
├── routes/               web.php, forecast.php, api.php
├── storage/              Laravel storage (runtime files are not committed)
├── tests/                Backend feature tests (tests/Feature/Api/V1)
└── README.md
```

---

## License

There is no project-level `LICENSE` file at the repository root yet. `mobile/LICENSE` is the
Expo template's MIT license, not a license for this application. Add a root license before
distributing or accepting outside contributions.
