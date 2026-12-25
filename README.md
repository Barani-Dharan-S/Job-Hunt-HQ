# Job Hunt HQ

A responsive **React + Vite** version of the Job Hunt HQ dashboard. Search, sort and filter application records, use a five-column pipeline board, track important actions and deadlines, add/edit notes, archive or restore opportunities, and export CSV or JSON backups.

## Run locally

Requirements: Node.js 22.12+ (Node 22 LTS recommended), npm, Git.

```bash
npm ci
npm run dev
```

Open the URL printed by Vite. For a production build:

```bash
npm test
npm run build
npm run preview
```

## Publish on GitHub Pages

1. Create a new GitHub repository (for example, `job-hunt-hq`). Do **not** include your personal data JSON or backups.
2. Unzip the source package and open a terminal in the project folder. Push the source files, including the lockfile and `.github/workflows/deploy.yml`.

```bash
git init
git add .
git commit -m "Initialize Job Hunt HQ"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/job-hunt-hq.git
git push -u origin main
```

3. In GitHub, open the repository's **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**. If the initial workflow failed because Pages was not enabled, open Actions and re-run it.
4. The included workflow tests, builds and deploys `dist/`. When successful, find the actual Pages URL in the deployment result.

Vite uses `base: './'` so assets resolve at a repository subpath or a root Pages URL. See the [Vite deployment guide](https://vite.dev/guide/static-deploy.html) and [GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Personal data (important)

The repository has **fictional sample records only**. Open the app, click **Import data**, and select the separate private Job Hunt HQ JSON delivered with this project. It replaces the demo records with your personal, browser-local data. **Never add the private JSON to the Git repository, public folder, or build output.** GitHub Pages can be public even if you use a private repository depending on your plan/configuration.

No email credentials, API secrets, real application records, or personal Gmail message IDs are bundled in the source. The application does not send email or contact employers. Imported records stay in browser storage and sync to private Firebase if enabled. Optional Gmail refresh makes read-only requests directly to the Google Gmail API after consent. The imported data and manual changes are saved using this site's browser localStorage. Without cloud sync, they're scoped to the browser profile and origin. Enable private cloud sync to share the same data across devices; alternatively use **Download backup** and **Import data**. Any additional scripts you later add to the same origin could access localStorage, so use trusted code and keep the backups private.

For a **manual Gmail refresh**, no backend is necessary (see below). For unattended background sync, durable multi-device storage or persistent refresh tokens, use a secured backend such as Spring Boot + PostgreSQL and OAuth authorization code flow; never put secrets or refresh tokens in a static frontend.

## On-demand Gmail refresh (no JSON required)

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project for your own job tracker. [Enable the Gmail API](https://console.cloud.google.com/apis/library/gmail.googleapis.com).
2. Configure Google Auth Platform / OAuth consent. Gmail read-only is a restricted scope: request `https://www.googleapis.com/auth/gmail.readonly` and use your own account (add it as a test user if the app is in Testing). A shared or public multi-user app may need Google verification. The consent grants read-only access to the mailbox, not only recruitment emails.
3. Under Clients, create an **OAuth client ID → Web application**. Add Authorized JavaScript origins for local development (`http://localhost:5173`, and `http://localhost` if required) and your deployed Pages origin (`https://YOUR_USERNAME.github.io`, without a repository path). Do not create an OAuth client secret in the frontend. The client ID itself is public and can be saved locally.
4. Open the dashboard, click **Refresh Gmail**, paste the client ID and click **Connect / Refresh Gmail**. Choose your mailbox in the Google consent popup. The app requests a short-lived access token which stays in memory only; when it expires you may need to authorize again.
5. The app searches recent recruitment-subject messages from the previous 30 days, in batches of 50 message IDs. Already imported IDs and successfully read IDs in the current review session are skipped. Use **Scan next 50 older emails** to continue; the app automatically pauses and retries bounded quota/rate-limit failures. Other permission errors are reported separately. It identifies common receipts (Hirist, LinkedIn, Naukri and direct employers) and suggests statuses. Review each candidate, correct company/title/status, choose whether it is a new application or an existing one, then click **Apply selected locally**. Pending review selections remain available for the next batch. Close the review dialog to allow optional private cloud synchronization. Lower-confidence entries are unchecked by default, and exact message IDs are deduplicated. The app never claims a receipt is a successful interview or guesses deadlines. A new receipt does not automatically downgrade an advanced existing application.
6. The refresh is manually initiated; there are no scheduled background reads. Use **Disconnect locally** to discard the in-memory access token. To revoke permission, use your Google Account’s third-party access controls. Do not publish the imported data or any backup.

Google docs: [Token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [Gmail scopes](https://developers.google.com/workspace/gmail/api/auth/scopes), [OAuth consent audience](https://support.google.com/cloud/answer/15549945). If the OAuth origin is wrong, or the API or consent is not enabled, follow the Google Cloud configuration error instead of bypassing it.

Live authorization requires your own OAuth client ID and consent. Parser, deduplication and API workflow are tested with mock messages; the real mailbox flow must be verified once the client is configured.

## Structure

```text
src/
  App.jsx       React components: dashboard, table/board, editor
  index.css     Responsive styling
  main.jsx      React entry point
  model.js      Data validation, filtering, stats, export helpers
  GmailSync.jsx OAuth connection and candidate review UI
  gmail.js      Read-only Gmail API, parser and deduplicated merge
  demo.js       Fictional starter data
tests/          Node test runner: data and filtering
.github/workflows/deploy.yml
vite.config.js
```


## Optional cloud sync (v2.0)
See [CLOUD-SETUP.md](CLOUD-SETUP.md) for the free, authenticated Firebase setup.
Local-only operation remains available. An enabled cloud account synchronizes
approved local dashboard data, not raw Gmail messages or access tokens.
