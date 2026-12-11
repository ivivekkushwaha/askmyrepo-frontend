# AskMyRepo — Frontend

The web app for **AskMyRepo**: paste a public GitHub repository, let it index, then ask questions about the code and get answers with the source files they came from.

**Live app:** https://askmyrepo.vercel.app
**Backend repo:** https://github.com/ivivekkushwaha/askmyrepo

<!-- TODO: add a screenshot here, for example: ![AskMyRepo screenshot](docs/screenshot.png) -->

---

## Features

- **Connect a repo:** paste any public GitHub URL and start indexing.
- **Indexing status:** check progress while the backend processes the code.
- **Ask your repo:** a conversation view where answers come with the files and line ranges they are based on.
- **Suggested questions** to get started quickly.
- **Sign in with GitHub** to use the app.
- **Clear states** for loading, errors, and when the daily limit is reached.
- **Responsive layout** with a sidebar workspace and a step-by-step workflow panel.

## How it works

1. **Sign in** with GitHub. The backend manages the login session.
2. **Connect a repository** by pasting its URL, then click **Index repository**. The frontend calls `POST /repos/index`.
3. **Check status** until the repo is `READY` (`GET /repos/status`).
4. **Ask a question.** The frontend calls `POST /ask` and shows the answer with its sources.

The frontend talks to the Spring Boot backend: https://github.com/ivivekkushwaha/askmyrepo

## Tech stack

| Area | Technology |
|---|---|
| UI | React with TypeScript |
| Build tool | Vite |
| Hosting | Vercel |
| Backend API | Spring Boot (separate repo) |

<!-- TODO: add your styling library, router, and any other major libraries from package.json -->

## Run locally

**Prerequisites:** Node.js 20 or newer, and the backend running locally (see the backend README).

```bash
git clone https://github.com/ivivekkushwaha/askmyrepo-frontend.git
cd askmyrepo-frontend
npm install
npm run dev
```

Open the URL Vite prints, usually `http://localhost:5173`.

### Connecting to the backend

The login uses a session cookie, so the browser should talk to the frontend and backend as one site during development. The usual way is a Vite dev proxy that forwards API calls to `http://localhost:8080`.

<!-- TODO: replace this section with how your project actually does it, for example the proxy settings in vite.config.ts or a VITE_API_URL environment variable -->

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run preview` | Preview the production build locally |

## Configuration

Optional Vite environment variables for the **Upgrade to Pro** modal (copy `.env.example` to `.env.local` for local development):

| Variable | Description |
|---|---|
| `VITE_CONTACT_WHATSAPP` | WhatsApp phone number with country code and digits only (e.g. `910000000000`) |
| `VITE_CONTACT_EMAIL` | Contact email address for manual Pro upgrade requests |
| `VITE_UPI_ID` | UPI ID shown in the modal and used in the `upi://pay` link (e.g. `yourname@bank`) |
| `VITE_UPI_NAME` | Payee name shown in UPI apps |

## Deployment

The app is deployed on **Vercel**. Every push to the main branch redeploys automatically.

In production, API requests must reach the backend in a way that keeps the GitHub login cookie working. Either serve the frontend and backend under the same site (for example a custom domain with an `api.` subdomain), or forward `/api` requests through a Vercel rewrite.

<!-- TODO: describe the exact setup you used and any environment variables set in Vercel -->

## Project structure

```
src/
  main.tsx        App entry point
  ...
public/
  favicon.svg     Site icon
```

<!-- TODO: expand this with your real components, hooks, and API client folders -->

## Roadmap

- Chat history for each repo.
- Support for private repositories.
- Show remaining daily questions from the `/me` endpoint.
- Copy buttons and syntax highlighting for code in answers.

## Author

**Vivek Kushwaha** — [GitHub](https://github.com/ivivekkushwaha)
