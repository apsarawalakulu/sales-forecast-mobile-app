# Deployment runbook

This document covers shipping the Laravel API and the Expo mobile app to a real
environment. It does **not** claim that a deployment has been performed — it is
the checklist to follow.

The repository is a working demo/MVP. Read [Readiness](../README.md#readiness)
before a public launch.

---

## 1. Topology

Minimum viable production topology:

| Component | Purpose |
| --- | --- |
| Nginx (or Caddy) + PHP-FPM 8.2+ | Serves `public/`, terminates TLS |
| MySQL 8+ or PostgreSQL 15+ | Application database |
| Queue worker (`queue:work`) | Emails and queued work |
| Scheduler cron (`schedule:run`) | Recurring jobs |
| SMTP provider | Password reset codes and notifications |
| Backups | Nightly database dump + off-site retention |

One server is enough to start. Split the database and queue worker onto their
own hosts as usage grows.

---

## 2. Backend deployment

### 2.1 Prepare the release

On the server, from a checkout of
`https://github.com/apsarawalakulu/sales-forecast-mobile-app`:

```bash
composer install --no-dev --optimize-autoloader
cp .env.production.example .env
php artisan key:generate
```

Then edit `.env`:

- `APP_URL` → the real HTTPS origin.
- `DB_*` → the production database.
- `MAIL_*` → a working SMTP transport. **`MAIL_MAILER=log` will discard
  password-reset codes.**
- Keep `APP_ENV=production` and `APP_DEBUG=false`.

`APP_KEY` must be freshly generated. The key used by the old public repository
was committed to git history and must not be reused.

### 2.2 Migrate and build caches

```bash
php artisan migrate --force
php artisan storage:link
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

**Do not run `--seed` in production.** `DatabaseSeeder` creates demo accounts
with public passwords (`officer123`, `company123`, `rep123`).

If you need the first real officer account, create it explicitly (for example
with `php artisan tinker`) using a strong password. There is no admin
provisioning UI yet, so officer and rep accounts must be created deliberately.

### 2.3 File permissions

The web server user needs write access to:

```bash
chown -R www-data:www-data storage bootstrap/cache
chmod -R ug+rwx storage bootstrap/cache
```

### 2.4 Queue worker

Password-reset mail and any future notifications are queued. Run a supervised
worker:

```ini
# /etc/supervisor/conf.d/sedd-worker.conf
[program:sedd-worker]
command=php /var/www/sedd/artisan queue:work --sleep=3 --tries=3 --max-time=3600
directory=/var/www/sedd
autostart=true
autorestart=true
user=www-data
numprocs=1
redirect_stderr=true
stdout_logfile=/var/log/sedd-worker.log
stopwaitsecs=3600
```

Restart it on every deploy:

```bash
php artisan queue:restart
```

### 2.5 Scheduler

Add one cron entry for the web server user:

```cron
* * * * * cd /var/www/sedd && php artisan schedule:run >> /dev/null 2>&1
```

### 2.6 Nginx

```nginx
server {
    listen 80;
    server_name api.your-domain.example;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.your-domain.example;

    ssl_certificate     /etc/letsencrypt/live/api.your-domain.example/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.your-domain.example/privkey.pem;

    root /var/www/sedd/public;
    index index.php;

    client_max_body_size 10m;

    add_header X-Frame-Options "SAMEORIGIN";
    add_header X-Content-Type-Options "nosniff";

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location ~ \.php$ {
        fastcgi_pass unix:/run/php/php8.3-fpm.sock;
        fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;
        include fastcgi_params;
    }

    location ~ /\.(?!well-known).* {
        deny all;
    }
}
```

Use `certbot` or your platform's managed certificate for TLS. The mobile client
must talk to an HTTPS host; do not ship an `http://` API URL.

---

## 3. Mobile app build

The store identifiers are already set in `mobile/app.json`:

- iOS bundle ID: `lk.gov.sedd.salesforecast`
- Android package: `lk.gov.sedd.salesforecast`
- `ios.buildNumber` / `android.versionCode`: `1`
- iOS non-exempt encryption declaration: false

If SEDD requires a different identifier, change it **before** the first store
submission; it cannot be changed afterwards.

### 3.1 One-time EAS setup

```bash
cd mobile
npx eas-cli@latest login
npx eas-cli@latest init        # writes extra.eas.projectId into app.json
```

Commit the resulting `app.json` change. `eas.json` already defines
`development`, `preview` and `production` profiles.

### 3.2 Point the build at the real API

`EXPO_PUBLIC_API_URL` is read at build time and baked into the bundle. Set it as
an EAS environment variable per profile:

```bash
npx eas-cli@latest env:create --environment production \
  --name EXPO_PUBLIC_API_URL \
  --value https://api.your-domain.example/api/v1 \
  --visibility plaintext
```

Repeat for `preview` (and `development` if you use a development build). If the
variable is missing, a release build falls back to the placeholder
`https://api.sales-forecast.example/api/v1`.

### 3.3 Build and test

```bash
# Installable APK for internal testing
npx eas-cli@latest build --profile preview --platform android

# Store binaries (AAB for Play, IPA for App Store)
npx eas-cli@latest build --profile production --platform android
npx eas-cli@latest build --profile production --platform ios
```

Install the preview build on a real device and verify:

1. Login with a real (non-demo) account.
2. Forgot password → receive email → reset → sign in with the new password.
3. Create/update a plan, goal and sale.
4. Delete a throwaway account from Profile → Danger zone, then confirm the
   account can no longer sign in.
5. Kill and reopen the app; the session should persist until the token expires.

### 3.4 Submit

```bash
npx eas-cli@latest submit --profile production --platform android
npx eas-cli@latest submit --profile production --platform ios
```

Play Console and App Store Connect still require, outside this repository:

- Store listing text, screenshots and feature graphic.
- A privacy policy URL and support URL.
- The Play **Data safety** form (account creation, data deletion).
- Apple's app privacy answers.
- A demo account for reviewers (do **not** use a seeded demo password in
  production).

Account deletion is implemented (`DELETE /api/v1/auth/account` and the Profile
screen), which both stores require for account-creating apps.

---

## 4. Post-deploy verification

Run these against the deployed API:

```bash
BASE=https://api.your-domain.example/api/v1

# Health: validation error proves the API is reachable.
curl -s -X POST "$BASE/auth/login" \
  -H "Accept: application/json" -H "Content-Type: application/json" -d '{}'

# Login with a real account.
curl -s -X POST "$BASE/auth/login" \
  -H "Accept: application/json" -H "Content-Type: application/json" \
  -d '{"email":"real@example.lk","password":"…","device_name":"smoke-test"}'

# Password reset request (generic response, real email).
curl -s -X POST "$BASE/auth/forgot-password" \
  -H "Accept: application/json" -H "Content-Type: application/json" \
  -d '{"email":"real@example.lk"}'
```

Check the queue worker log for the outgoing mail, then complete the reset in the
app.

Confirm:

- `APP_DEBUG=false` (errors return JSON, not stack traces).
- `/api/v1/auth/me` without a token returns `401`.
- HTTP redirects to HTTPS.
- Queue worker and scheduler are running.
- Nightly database backup exists and a restore has been tested.

---

## 5. Rollback

```bash
# Keep the previous release directory or tag.
php artisan down
# point the symlink / checkout at the previous release
php artisan migrate:rollback --force   # only if the release added migrations
php artisan config:cache
php artisan route:cache
php artisan queue:restart
php artisan up
```

Take a database backup before every deploy that includes migrations.

---

## 6. Known gaps after this runbook

- Officer and sales-rep accounts are still provisioned manually; there is no
  admin UI or API.
- Companies cannot create or assign reps from the app.
- No offline mode, crash reporting, analytics or mobile automated tests.
- No localisation (Sinhala/Tamil).
- The store identifiers are placeholders until SEDD confirms them.
