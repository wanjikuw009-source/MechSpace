# MechSpace

MechSpace is a mechanical-engineering workspace for students and engineers. It
brings engineering calculators, project records, saved calculations, design
parameters, notes, files and read-only project collaboration into one
application. Public profiles and project portfolios, a CAD model library with
3D previews, engineering questions, challenges and community resources extend
that workspace.

The project is a university demonstration application. Engineering results
should be independently checked; the M-Pesa integration is sandbox-only and
does not process real payments.

## Objectives

- Give mechanical-engineering students and engineers a place to calculate,
  organize and revisit design work.
- Connect projects with their calculations, design parameters, notes and files.
- Support controlled read-only project sharing and public engineering
  portfolios.
- Make CAD examples, engineering questions, challenges and community learning
  accessible alongside private workspace tools.
- Demonstrate a secure, mocked-testable M-Pesa checkout without enabling
  production payments.

## Technology and architecture

- **React, JavaScript, HTML and CSS** implement the responsive Vite frontend.
- **Axios** sends same-origin `/api/` requests with browser session cookies and
  Django CSRF protection.
- **Django REST Framework** provides the authenticated API and project,
  account, CAD, community, challenge and payment endpoints.
- **Django sessions and CSRF middleware** provide the existing authentication
  model; private workspace pages and APIs require the signed-in user.
- **MySQL** stores application data in normal development and deployment.
  Django uses an in-memory SQLite database when running tests.
- **Safaricom Daraja sandbox** provides the OAuth and M-Pesa Express (STK Push)
  demonstration payment flow. Credentials remain on the Django backend.

The frontend is served separately during development. Vite proxies `/api/` and
`/api-auth/` to Django, so the browser uses the same host for its session and
CSRF cookies. Django owns all pricing, payment state and callback processing.

## Local setup

### 1. Configure MySQL and Django

Create a local MySQL database and user, then grant that user access to the
database. For example, in MySQL:

```sql
CREATE DATABASE mechspace_db CHARACTER SET utf8mb4;
CREATE USER 'mechspace_user'@'localhost' IDENTIFIED BY 'use-a-local-password';
GRANT ALL PRIVILEGES ON mechspace_db.* TO 'mechspace_user'@'localhost';
```

In PowerShell:

```powershell
Set-Location C:\Users\user\Desktop\MechSpace\mechspace_backend
Copy-Item .env.example .env
```

Edit `mechspace_backend\.env` with a generated `DJANGO_SECRET_KEY` and the
database details you created. The `.env` file is local-only and must not be
committed. Python dependencies are listed in `requirements.txt`; install them
with the configured Python executable if needed. No virtual environment is
required by this project setup. Migrate the database and start Django:

```powershell
& 'C:\Users\user\AppData\Local\Programs\Python\Python314\python.exe' -m pip install -r requirements.txt
& 'C:\Users\user\AppData\Local\Programs\Python\Python314\python.exe' manage.py migrate
& 'C:\Users\user\AppData\Local\Programs\Python\Python314\python.exe' manage.py runserver 127.0.0.1:8000
```

For development set `DJANGO_DEBUG=true`. Keep debug disabled outside local
development and configure `MECHSPACE_ALLOWED_HOSTS`,
`MECHSPACE_CORS_ALLOWED_ORIGINS` and `MECHSPACE_CSRF_TRUSTED_ORIGINS` for the
exact hosts used by that deployment. `python-dotenv` loads the backend
`.env` file. Keep the existing MySQL password and Django secret local.

Backend environment variables:

| Variable | Purpose |
| --- | --- |
| `DJANGO_SECRET_KEY` | Django signing key; keep private |
| `DJANGO_DEBUG` | `true` for local development; `false` outside it |
| `MECHSPACE_DB_NAME` | MySQL database name |
| `MECHSPACE_DB_USER` | MySQL application user |
| `MECHSPACE_DB_PASSWORD` | MySQL password; keep private |
| `MECHSPACE_DB_HOST` | MySQL host (defaults to `localhost`) |
| `MECHSPACE_DB_PORT` | MySQL port (defaults to `3306`) |
| `MECHSPACE_ALLOWED_HOSTS` | Comma-separated Django hosts |
| `MECHSPACE_CORS_ALLOWED_ORIGINS` | Exact browser origins allowed by CORS |
| `MECHSPACE_CSRF_TRUSTED_ORIGINS` | Exact browser origins trusted by CSRF |
| `MPESA_ENVIRONMENT` | Must remain `sandbox` |
| `MPESA_CONSUMER_KEY` | Daraja sandbox app Consumer Key |
| `MPESA_CONSUMER_SECRET` | Daraja sandbox app Consumer Secret |
| `MPESA_SHORTCODE` | Sandbox Business Shortcode |
| `MPESA_PASSKEY` | Sandbox Lipa Na M-Pesa Online Passkey |
| `MPESA_CALLBACK_URL` | Public HTTPS URL ending in `/api/payments/callback/` |

### 2. Run the frontend

Open a second PowerShell terminal:

```powershell
Set-Location C:\Users\user\Desktop\MechSpace\mechspace-frontend
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
```

Open `http://127.0.0.1:5173/`. The public site links to registration and
login; the Django browsable authentication page is also available at
`http://127.0.0.1:5173/api-auth/login/`.

## M-Pesa Daraja sandbox

Create a sandbox application in the [official Safaricom Daraja
portal](https://developer.safaricom.co.ke/):

1. Sign in or register if eligible.
2. Open **My Apps** and create a **Sandbox** application.
3. Select the **Lipa Na M-Pesa Sandbox** product needed for STK Push.
4. Open the created application and copy its **Consumer Key** and
   **Consumer Secret**.
5. Open **Daraja Test Credentials** and copy the sandbox **Business Shortcode**
   and **Lipa Na M-Pesa Online Passkey**.
6. Put those values only in the backend `mechspace_backend\.env` entries below.
   Never paste credentials into this chat, React/Vite variables, source files,
   GitHub, or public documentation.

If Daraja applies age, identity or account-eligibility requirements, do not
bypass them. An eligible parent, teacher or project supervisor may need to
manage the developer account and its credentials.

The backend expects these exact environment variable names:

| Variable | Value |
| --- | --- |
| `MPESA_ENVIRONMENT` | `sandbox` only |
| `MPESA_CONSUMER_KEY` | Consumer Key from the sandbox app |
| `MPESA_CONSUMER_SECRET` | Consumer Secret from the sandbox app |
| `MPESA_SHORTCODE` | Sandbox Business Shortcode from Test Credentials |
| `MPESA_PASSKEY` | Sandbox Lipa Na M-Pesa Online Passkey |
| `MPESA_CALLBACK_URL` | Public HTTPS callback URL described below |

`mechspace_backend\.env.example` contains placeholders only. The local
`.env` has the same variable names; credential values are intentionally blank
until configured. The backend remains pinned to Safaricom's sandbox host and
rejects any environment other than `sandbox`. Missing Daraja credentials do
not block the authenticated services list or payment history; only payment
initiation needs credentials. Prices are defined by Django, not the browser.

The backend uses Daraja OAuth client credentials at
`https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials`
and the M-Pesa Express endpoint at
`https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest`. A payment is
created as pending, then the backend sends the STK Push using the selected
service's server-defined KES amount. The callback validates the per-request
callback token, both Daraja request identifiers, amount, phone number and
receipt before marking a pending payment successful. Repeated callbacks do not
change a completed payment. Users can only view their own payment records.

### Public callback URL for local development

Safaricom cannot reach `localhost`. Do not tunnel the whole Django server or
the frontend. This project includes a callback-only forwarder: it accepts only
`POST /api/payments/callback/`, rejects other paths and methods, and forwards
that request to Django on port 8000. It does not log the per-payment callback
token.

1. Start Django on `127.0.0.1:8000` as above.
2. In another backend PowerShell terminal, start the callback-only forwarder
   (it listens only on `127.0.0.1:8001`):

   ```powershell
   Set-Location C:\Users\user\Desktop\MechSpace\mechspace_backend
   & 'C:\Users\user\AppData\Local\Programs\Python\Python314\python.exe' payments\callback_tunnel.py
   ```

3. In a third terminal, start a temporary HTTPS tunnel to that forwarder:

   ```powershell
   cloudflared tunnel --url http://127.0.0.1:8001
   ```

4. Copy the public HTTPS hostname printed by `cloudflared` and set
   `MPESA_CALLBACK_URL` in the backend `.env` to that hostname plus the actual
   route `/api/payments/callback/`, for example
   `https://your-temporary-host.trycloudflare.com/api/payments/callback/`.
5. Restart Django after changing `.env`. Leave Django, the callback-only
   forwarder and the tunnel running for the whole sandbox checkout.

The tunnel reaches only the callback-only forwarder; the frontend, MySQL and
other Django routes are not exposed through it. The forwarder relays the
callback to Django on port 8000. Do not tunnel directly to port 8000 if you
need to expose only this callback endpoint.

For comparison, a direct quick tunnel to port 8000 would expose every Django
route, even though authenticated APIs still require a session. Use the
callback-only forwarder above instead.

Use the temporary tunnel hostname in the backend-only `.env`; do not put it in
Vite/frontend configuration. Temporary hostnames change when the tunnel
restarts, so update the variable and restart Django when they change.

See the official [Cloudflare Quick Tunnels
documentation](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/do-more-with-tunnels/trycloudflare/)
for the temporary HTTPS tunnel used in step 3. Sandbox requests also require
sandbox-issued credentials and sandbox test phone numbers.

## API overview

All application endpoints are under `/api/`. Private APIs use the existing
Django session authentication and CSRF protection.

- Accounts and profiles: `/api/register/`, `/api/login/`, `/api/logout/`,
  `/api/user/`, `/api/profile/`, `/api/engineers/<username>/`
- Projects and resources: `/api/projects/`, `/api/calculations/`,
  `/api/design-parameters/`, `/api/project-files/`, `/api/notes/`,
  `/api/explore/projects/`
- Engineering Q&A, community, challenges and CAD models: see the corresponding
  `community`, `engineering_community`, `challenges` and `cad_library` URL
  modules in `mechspace_backend`.
- Payments: `GET /api/payments/services/`, `POST /api/payments/create/`,
  `GET /api/payments/`, `GET /api/payments/<id>/`. Daraja posts callbacks to
  `POST /api/payments/callback/`; this is the only public payment endpoint.

Project collaboration is read-only for shared viewers, and file viewing and
downloading follow the owner's configured permissions. Public project and
portfolio views expose published summaries only.

## Known limitations

- Daraja payments are sandbox-only. Completing a real sandbox STK Push
  requires the user to obtain eligible sandbox credentials and configure a
  reachable temporary HTTPS callback.
- Automated payment tests mock Daraja. They do not verify Safaricom account
  eligibility, actual mobile prompts or external callback delivery.
- Django's automated suite uses in-memory SQLite; the configured MySQL payment
  migration is checked separately with Django's migration commands.
- The production frontend build currently emits a large-chunk advisory for
  the CAD viewer and main bundle. The build succeeds; code splitting can be a
  later performance improvement.
- Engineering calculations are educational tools and require independent
  verification.

For a beginner-friendly explanation of the stack and a suggested presentation
flow, see [UNIVERSITY_PRESENTATION_GUIDE.md](./UNIVERSITY_PRESENTATION_GUIDE.md).

## Verification

Run the backend tests, system checks and migration consistency check:

```powershell
Set-Location C:\Users\user\Desktop\MechSpace\mechspace_backend
& 'C:\Users\user\AppData\Local\Programs\Python\Python314\python.exe' manage.py test
& 'C:\Users\user\AppData\Local\Programs\Python\Python314\python.exe' manage.py test payments
& 'C:\Users\user\AppData\Local\Programs\Python\Python314\python.exe' manage.py check
& 'C:\Users\user\AppData\Local\Programs\Python\Python314\python.exe' manage.py makemigrations --check --dry-run
```

The payment tests mock both Daraja requests; they do not initiate a network
payment. To verify the configured MySQL database, use
`manage.py showmigrations payments` and run `manage.py migrate payments` only
when the payment migration is pending. Run the frontend linter and production
build:

```powershell
Set-Location C:\Users\user\Desktop\MechSpace\mechspace-frontend
npm.cmd run lint
npm.cmd run build
```
