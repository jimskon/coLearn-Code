# coLearn-Code

A research coding tool. Researchers import student interaction histories
exported from [coLearn-AI](https://github.com/jimskon/coLearn-AI), view each
one the way students worked through it, and code it with a versioned codebook.

Built for studying how introductory programming students revise their answers
after AI feedback: each unit shows the question as students saw it, every
version they submitted with what changed, and the AI's decision and feedback
between versions.

Private project. All rights reserved.

## What it does

| | |
|---|---|
| **Studies** | A study has members (leads and coders), codebooks, and datasets. |
| **Codebooks** | Codes of four types: pick one, pick several, yes/no, free text. Each applies to the whole question or to each changed answer, and has a definition, examples, and non-examples. Versions are drafted, then published; a published version never changes, and every coding records the version it used. |
| **Datasets** | Import coLearn-AI's `response_history.jsonl`. Choose the unit of coding: each question history, or each answer the AI sent back. |
| **Coding screen** | One question per page: the group's members as A, B, C with their roles; the question (answer key folded away); then every interaction in order, each changed answer with its word-level changes, the AI feedback, and its own codes; whole-question codes at the end. Keyboard shortcuts for fast coding. Coders see only their own codes. |
| **AI suggestions** | With an Anthropic API key set, **Suggest codes with AI** fills in every code on the question from the codebook, with a one-line reason under each answer. The coder checks each code, changes any they disagree with, and saves. Codes they kept are marked **AI**; changed ones show what the AI said. |
| **Export** | Every coding as CSV, one row per changed answer when the codebook has per-answer codes, with the step, version, student letter, ID, and role, keyed so codes join back to coLearn-AI's exports. When the coder started from an AI suggestion, `ai_code_<key>` columns hold the AI's codes beside the coder's and `ai_suggested` is 1. |
| **Accounts** | Local accounts created by an admin. No external sign-in. |

### Roadmap

1. **Now:** studies, codebooks, import, coding screen, export.
2. **Next:** assignments and an overlap sample coded by everyone; agreement
   statistics (Cohen's kappa, Krippendorff's alpha); adjudication of disagreements.
3. **Then:** an AI coder (Claude) that codes with the same codebook, stores its
   reasoning, and is scored against the human coders.

## Layout

```
coLearn-Code/
├── server/                 Express API (Node 20+), one folder per module
│   ├── index.js            entry point: settings, app, listen
│   ├── app.js              middleware and module routers; serves client/dist in production
│   ├── config.js           every environment setting, parsed once
│   ├── db.js               MariaDB pool and transaction helper
│   ├── middleware/         auth (signed in, admin), studyAccess (member, lead), errors
│   ├── utils/              audit log, CSV, JSON, HTTP errors
│   ├── auth/  users/  studies/  codebooks/  datasets/  importers/
│   ├── units/  codings/  coders/  exports/
│   ├── scripts/            create-admin, syntax check
│   └── tests/
├── client/                 React (Vite, React Bootstrap)
│   └── src/
│       ├── pages/          one file per screen
│       ├── components/     ContextPane, TimelinePane, CodeForm, …
│       ├── api/            one small wrapper per server module
│       ├── context/  hooks/  utils/  styles/
├── migrations/             numbered SQL files and run-all.sh (the schema)
├── scripts/                setup-dev.sh, install.sh, backup-db.sh
└── deploy/                 PM2 process file, nginx sample
```

Each server module has the same shape:

- `routes.js`: URLs and who may call them
- `controller.js`: handles requests
- `service.js`: rules as pure functions, unit-tested without a database (where there are rules)
- `store.js`: database reads that other modules share (where needed)

Modules use each other only through `service.js` and `store.js`, never another
module's controller.

## Development

Requires Node.js 20+ and MariaDB 10.6+ (macOS: `brew install mariadb && brew services start mariadb`).

```bash
bash scripts/setup-dev.sh
```

This creates `server/.env` (random secrets, `PORT=4100`), the database and its
user, installs everything, runs the migrations, and asks for the first admin
account. Then:

```bash
npm run dev
```

Open http://localhost:5173. The Vite dev server forwards `/api` to the API on port 4100.

Useful commands:

| Command | What it does |
|---|---|
| `npm run dev` | API (auto-restart) and client dev server together |
| `npm test` | server syntax check and unit tests, client unit tests, client build |
| `npm run migrate` | apply new migrations |
| `node server/scripts/create-admin.js` | create an admin, or reset an account's password |

### Settings (`server/.env`)

See [`server/.env.example`](server/.env.example). The main ones:

| Setting | Default | |
|---|---|---|
| `PORT` | `4100` | port for the API (and the built client in production) |
| `DB_*` | | MariaDB connection |
| `SESSION_SECRET` | | long random string |
| `COOKIE_SECURE`, `TRUST_PROXY` | `0` | set to `1` behind nginx with HTTPS |
| `MAX_UPLOAD_MB` | `50` | largest dataset file |
| `ANTHROPIC_API_KEY`, `AI_MODEL`, `AI_EFFORT` | empty, `claude-opus-5-5`, `medium` | AI suggestions on the coding screen; empty key turns the button off |

### Database changes

Add a new file `migrations/NNN_YYYY-MM-DD_description.sql` and run
`npm run migrate`. Applied files are recorded in `schema_migrations`; never edit
one that has been applied.

## Deploying (Ubuntu, e.g. csdev.kenyon.edu)

From a checkout on the server:

```bash
sudo DOMAIN=csdev.kenyon.edu bash scripts/install.sh
```

With HTTPS from Let's Encrypt:

```bash
sudo DOMAIN=csdev.kenyon.edu USE_TLS=1 ADMIN_EMAIL=you@example.edu bash scripts/install.sh
```

The script installs MariaDB, Node.js 20, and PM2; writes `server/.env`;
creates the database; installs, migrates, and builds; asks for the first admin;
starts the app under PM2 on port 4100; and, with `DOMAIN` set, puts nginx in
front. It is safe to rerun. To update later:

```bash
git pull
npm --prefix server ci
npm --prefix client ci
npm run migrate
npm run build
pm2 reload colearn-code
```

Back up the database with `bash scripts/backup-db.sh` (writes `backups/*.sql.gz`).

## Data and privacy

- Import only pseudonymized exports. coLearn-AI's exports replace students
  with stable IDs (`S-…`, `G-…`), but answer text is exactly what students
  wrote and may contain names. Review a file before importing it.
- Keep this tool and its database separate from the live teaching system.
  Coders need no access to coLearn-AI.
- Every import, codebook change, coding, and export is recorded in `audit_log`.
- **Suggest codes with AI** sends that one question's record (the question,
  pseudonymous IDs shown as letters, the students' answers, and coLearn's
  feedback) and the codebook to the Anthropic API. Check that your IRB
  protocol covers this before turning it on. Each request is logged as
  `ai_suggestion` in `audit_log`.

## Importing coLearn-AI data

In coLearn-AI: Research Statistics → select the course and settings → Generate →
Exports → choose activities → download `response_history.jsonl`. In
coLearn-Code: Study → Import / manage → upload it.

Each line of the file is one JSON record: one `activity` record per activity
(its markup), then one `question_history` record per question per group (the
question's markup and every submitted version, AI decision, and AI feedback).
Other sources can be supported by adding an importer in `server/importers/`.
