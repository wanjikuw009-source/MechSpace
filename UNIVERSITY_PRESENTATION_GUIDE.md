# MechSpace: University Presentation Guide

## Suggested introduction

“MechSpace is a mechanical-engineering workspace that connects calculations
and design work with projects, collaboration and engineering learning. This
presentation follows one request from the browser through Django REST
Framework to MySQL, then shows how a sandbox payment callback updates a
transaction.”

## 1. HTML and CSS

HTML describes what a page contains: headings, forms, buttons, service cards
and payment history. React renders that structure using JSX, which is similar
to HTML. CSS controls layout, color, spacing, focus states and responsive
behavior on the Payments page and throughout the application.

**Show:** `mechspace-frontend/src/pages/Payments.jsx` and
`mechspace-frontend/src/pages/Payments.css`.

## 2. JavaScript

JavaScript handles browser behavior: validating a Kenyan phone number,
handling form submission, requesting data, showing errors and refreshing a
pending payment's status. The browser sends the service key and phone number;
it does not decide the price or mark a payment successful.

**Explain:** requests use the shared Axios client, and Daraja credentials never
belong in browser code.

## 3. React

React builds the interface from components and state. The Payments component
tracks available services, the selected service, form status, payment history
and the current checkout. When Django returns a new status, React updates the
page without a full reload.

**Show:** `Payments.jsx` and the authenticated `/payments` route in
`mechspace-frontend/src/App.jsx`.

## 4. Python

Python is the backend language. It defines Django models, validates incoming
data, calls Daraja from the server and applies payment state changes. Python
also runs the Django management commands and automated tests.

**Explain:** sensitive consumer credentials stay in backend environment
variables and are not sent to React.

## 5. Django

Django is the backend web framework. It configures the application, database,
middleware, session authentication, CSRF protection and URL routing. The
Payment model stores the owner, service, amount, phone, Daraja identifiers,
receipt, state and timestamps.

**Show:** `mechspace_backend/payments/models.py` and
`mechspace_backend/config/urls.py`.

## 6. Django REST Framework

Django REST Framework turns Django views and serializers into JSON APIs. The
authenticated services endpoint returns the demonstration service catalog;
payment history is filtered to the signed-in user. A separate callback view
accepts Safaricom's server-to-server POST and is exempt from browser CSRF
because Daraja does not have a user's browser session.

**Explain:** callback validation uses the per-payment random token, both
Daraja request IDs, the expected amount and phone, and the receipt. Duplicate
callbacks do not revise a completed transaction.

## 7. MySQL

MySQL stores users, projects and payments persistently. Each payment belongs
to its user. A database migration creates the payment table, so it must be
applied before payment history can query that table.

**Show:** `mechspace_backend/payments/migrations/0001_initial.py`. Automated
Django tests use in-memory SQLite rather than the live MySQL database.

## 8. REST APIs

REST APIs let the React frontend and Django backend exchange structured JSON
over HTTP. `GET` reads services or a user's history; `POST` asks Django to
initiate a payment. Daraja OAuth and STK Push are separate outbound
server-to-server requests, and the Daraja callback is an inbound request.

**Flow to draw:** Browser → Axios → Django REST API → MySQL; then Django →
Daraja OAuth → Daraja STK Push → callback → payment record → browser status
polling.

## 9. Authentication and authorization

MechSpace uses Django session authentication. The browser sends its session
cookie with API requests, and Axios obtains and sends a CSRF token for
state-changing requests. Authentication answers “who is signed in?”;
authorization checks what that user may access. Payment history is scoped to
the current account, while shared projects remain read-only according to the
existing owner permissions.

## 10. M-Pesa Daraja integration

The demo uses Safaricom **sandbox only**. Django requests an OAuth access
token with the Consumer Key and Secret, then sends an STK Push using the
server-side shortcode, passkey, selected service price and normalized phone
number. The user approves or cancels the prompt on a sandbox test phone.
Daraja later calls the configured public HTTPS callback; Django updates the
record only after validating the callback.

**Important:** sandbox credentials are not embedded in the presentation or
frontend. No live-money endpoint is configured. Automated tests mock Daraja
and never create real transactions.

## 11. Three.js and CAD previews

The CAD library displays supported 3D models in the browser using Three.js,
React Three Fiber and Drei. React Three Fiber provides React components for
the Three.js scene; geometry, lighting and camera controls make the CAD model
interactive. The backend serves model files through the existing CAD routes.

**Show:** `mechspace-frontend/src/pages/cad-library/CADModelViewer.jsx` and
the `cad_library` backend app.

## 12. Security and testing

Security measures include session authentication, CSRF protection, per-user
querysets, server-owned prices, phone validation, a sandbox-only Daraja host,
a hashed callback token, callback idempotency and payment-initiation
throttling. Secrets belong only in the ignored backend `.env`.

The Django test suite covers API behavior and existing project workflows.
Payment tests mock OAuth/STK Push responses and validate callbacks, ownership,
input validation and read-only payment state. ESLint checks frontend source,
and Vite builds the production frontend.

## Short demonstration sequence

1. Sign in and open **Payments**.
2. Select a demonstration service and show its KES price.
3. Enter a Kenyan test phone number and show that invalid formats cannot be
   submitted.
4. Explain that checkout requires sandbox credentials and a reachable HTTPS
   callback. Do not make a live payment.
5. Show a mocked pending/successful/cancelled test and the user's payment
   history.
6. Briefly show the project workspace, public portfolio/library, community
   features and CAD viewer to connect the payment demo to the full project.

## Closing

“MechSpace connects mechanical-engineering work with a practical full-stack
application. The demo keeps payment authority on the backend, uses Daraja's
sandbox and verifies the main workflows with automated tests.”
