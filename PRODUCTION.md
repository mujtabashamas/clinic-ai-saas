# Clinic AI SaaS Production Notes

## Required before deploy

- Set `CLINIC_AI_SITE_PASSWORD` and `CLINIC_AI_AUTH_TOKEN`.
- Set `WEBHOOK_BASE_URL` to the final HTTPS domain.
- Set Meta App, WhatsApp Cloud API and Embedded Signup credentials.
- Set Google Cloud credentials and Vertex AI configuration before processing clinic data.
- Set database and storage credentials through Secret Manager; do not commit them to `.env` files.

## Health check

Use `/api/health` after deployment. It returns `200` only when the main production env vars are present.

## Security behavior

- Dashboard routes require the auth cookie.
- Meta WhatsApp webhooks validate `X-Hub-Signature-256` when `META_APP_SECRET` is set.
- Scanner-style paths such as `.env`, `.git`, and common PHP probes return `404`.
