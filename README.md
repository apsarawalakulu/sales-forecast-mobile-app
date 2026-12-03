# SEDD Sales Forecast — Laravel API + Expo mobile app

End-to-end sales-forecast system for the Small Enterprise Development Division (SEDD):

- **Laravel 12 JSON API** (`/api/v1`) secured with Sanctum bearer tokens.
- **Native Expo / React Native app** (`mobile/`) for EDO officers, company managers and sales reps.
- **Inertia + React web UI** served by the same Laravel application (legacy-compatible admin surface).

The app covers marketing plans, EDO review/approval, company and rep sales goals, monthly target
editing with rebalancing, live sales entry and device/session management.

> **Status: working demo / MVP.** The API and the mobile app run end-to-end against seeded data,
> but this repository is **not production-ready and not publishable to the app stores yet**.
> See [Readiness](#readiness) for the concrete gaps.

---

## Contents

- [What is in this repository](#what-is-in-this-repository)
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
npx expo start
```

Scan the QR code with Expo Go (Android) or the Camera app (iOS), or press `a` / `i` for an emulator.

**API URL resolution** (`mobile/src/api/client.ts`):

1. `EXPO_PUBLIC_API_URL` when set (use this for staging/production).
2. In development: the LAN host Expo Go is already using, port `8000`, with `/api/v1` appended.
3. Android emulator `http://10.0.2.2:8000/api/v1`, otherwise `http://localhost:8000/api/v1`.

The login screen shows the resolved URL in development. To force a host:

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

The mobile login screen also shows a **DEV-only Quick Demo Login** card; it is gated behind
`__DEV__` and does not appear in release builds.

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

`mobile/app.json` now contains the store identifiers (`lk.gov.sedd.salesforecast`), `versionCode` 1,
`buildNumber` "1" and the iOS encryption declaration. `mobile/eas.json` defines `development`,
`preview` and `production` profiles.

```bash
cd mobile
npx eas-cli@latest login
npx eas-cli@latest init          # writes extra.eas.projectId into app.json
npx eas-cli@latest build --profile production --platform android
```

Set `EXPO_PUBLIC_API_URL` as an EAS environment variable for each profile; without it a release
build falls back to the placeholder API host. See the runbook for the exact commands and the
post-deploy smoke tests.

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

Last recorded results in this workspace:

- `php artisan test` — **88 passed, 585 assertions**
- `npx tsc --noEmit` — clean
- `npx expo lint` — clean
- `npx expo-doctor` — **19/20** (6 SDK packages behind the patch/minor versions Expo expects; run `npx expo install --check`)
- `npm audit --omit=dev` — 3 moderate vulnerabilities
- Android and iOS JS exports succeed; **no APK/IPA or device run has been done**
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

### Required before a public release

**Store / build**

- Run `eas init` to attach an EAS project ID, then produce a real device/TestFlight/internal-track
  build and an APK/AAB/IPA artifact.
- Confirm the store identifiers (`lk.gov.sedd.salesforecast`) with SEDD **before** the first
  submission; they are set in `mobile/app.json`.
- Store listings, screenshots, privacy policy URL, support URL and the Play data-safety form.

**Backend**

- Hosted HTTPS API with MySQL/PostgreSQL; `APP_ENV=production`, `APP_DEBUG=false`.
- Real mail transport (reset codes are emailed), queue worker + scheduler, backups, monitoring and
  log retention. See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
- Rotate `APP_KEY` and purge the old `.env` from any previous repository history.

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

---

## Security notes

- `.env` is **not tracked** in this repository. Create it from `.env.example`; never commit it.
- A `.env` file was committed in the history of the previous public repository
  (`parsachintha/sales-forecast`). Treat that `APP_KEY` as compromised and generate a new key for any
  real deployment (`php artisan key:generate`).
- Demo credentials in `AdminUserSeeder` are public by design. Do not run that seeder in production.
- Mobile tokens are stored in `expo-secure-store` and sent as Sanctum bearer tokens.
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
