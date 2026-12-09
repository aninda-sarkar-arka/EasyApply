<p align="center">
  <img src="public/logo-sm.png" alt="EasyApply" width="72" />
</p>

<h1 align="center">EasyApply</h1>

<p align="center">
  A Chrome extension that automatically tracks LinkedIn job applications and gives you AI-powered career tools, without ever sending your data to a server.
</p>

<p align="center">
  <a href="https://github.com/aninda-sarkar-arka/EasyApply/actions/workflows/ci.yml">
    <img src="https://github.com/aninda-sarkar-arka/EasyApply/actions/workflows/ci.yml/badge.svg" alt="CI" />
  </a>
  <img src="https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white" alt="Manifest V3" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript strict" />
  <img src="https://img.shields.io/badge/license-MIT-22c55e" alt="MIT License" />
  <img src="https://img.shields.io/badge/tests-163%20passing-22c55e" alt="163 tests passing" />
</p>

<p align="center">
  <img src="assets/EasyApply_Launch.gif" alt="EasyApply in action" width="680" />
</p>

---

## Overview

EasyApply watches LinkedIn while you browse. When you submit an Easy Apply or click an external Apply button, it offers to save the application. Everything is stored locally in your browser using IndexedDB. No account, no server, no subscription.

The AI career tools use **your own API key** for OpenAI, Anthropic, or Google Gemini. You paste the key once into Settings; it stays in `chrome.storage.local` and is never sent anywhere except directly to your chosen provider.

---

## Features

### Application tracking
- Detects LinkedIn **Easy Apply** submissions via a MutationObserver on the confirmation modal
- Detects **external Apply** button clicks and shows an immediate on-page save prompt
- Works across all `linkedin.com` pages, not just the jobs tab
- Deduplicates by LinkedIn job ID; the same posting is never saved twice
- Save prompt rendered in an isolated Shadow DOM to avoid LinkedIn CSS conflicts

### Dashboard
- Application pipeline with six statuses: Saved, Applied, Phone Screen, Interview, Offer, Rejected
- Stats overview and trend charts
- Per-application detail page with notes, timeline, and stage history
- Saved jobs list and a dedicated notes manager
- Full JSON export and import

### AI career tools (bring your own key)
| Tool | What it does |
|---|---|
| **Resume Review** | Structured feedback against a job description; upload PDF, DOCX, or TXT |
| **ATS Score** | Scores resume vs. JD (0-100), breakdown by keywords/skills/experience/format, matched and missing keywords, improvement suggestions |
| **Resume Tweaks** | AI-generated before/after edits for specific resume sections; download result as **.txt or PDF** |
| **Job Match** | Gap analysis between your resume and a job description |
| **Bullet Improve** | Three stronger rewrites of a resume bullet point |
| **Cover Letter** | Full draft tailored to a specific JD |
| **Interview Prep** | 5 technical + 5 behavioral Q&A cards with model answers; Easy / Medium / Hard difficulty |

All JSON responses are validated with Zod. Schema mismatches trigger one automatic retry.

### Resilience
- LinkedIn selectors live in a config file (`public/selectors.json`) fetched daily from GitHub; broken selectors can be patched without shipping a new extension version
- When DOM selectors fail entirely, the extension falls back to AI extraction from page text (requires an API key)
- API key encryption built on the Web Crypto API (AES-GCM 256-bit)

### Privacy by design
- Zero backend. All data lives in the browser (Dexie / IndexedDB inside the extension origin).
- API keys stored in `chrome.storage.local` only: never synced, never logged.
- Scraping is passive: the extension only reads pages you are already viewing.

---

## Tech stack

| Layer | Choice |
|---|---|
| Extension framework | [WXT](https://wxt.dev) (Manifest V3, hot reload, file-based entrypoints) |
| Language | TypeScript 5 (`strict: true`) |
| UI | React 18, React Router 6, Recharts |
| Local database | Dexie 4 (IndexedDB) |
| AI providers | OpenAI, Anthropic, Google Gemini (unified adapter interface) |
| Schema validation | Zod |
| PDF export | jsPDF |
| File parsing | pdfjs-dist (PDF), mammoth (DOCX) |
| Tests | Vitest, fake-indexeddb |
| Lint / format | ESLint, Prettier |

---

## Project structure

```
EasyApply/
├── .github/
│   ├── ISSUE_TEMPLATE/        # Bug, feature, and selector-broken templates
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/
│       └── ci.yml             # Lint + typecheck + test on every push/PR
├── entrypoints/
│   ├── background.ts          # Service worker: message routing, dedup, save logic
│   ├── linkedin.content.ts    # Content script: SPA nav, scraping, save prompts
│   ├── popup/                 # Extension popup (quick status)
│   └── dashboard/             # Full dashboard page (React SPA)
├── src/
│   ├── ai/
│   │   ├── adapters/          # openai.ts  anthropic.ts  gemini.ts
│   │   ├── prompts/           # One file per AI tool + jobExtraction.ts
│   │   ├── index.ts           # generateText  generateJSON  validateKey
│   │   ├── models.ts          # Tier-to-model-ID map per provider
│   │   └── types.ts           # AIConfig  AIError  AICallError
│   ├── db/
│   │   ├── schema.ts          # Dexie schema and version history
│   │   └── repositories/      # applications.ts  resumes.ts  settings.ts
│   ├── features/
│   │   ├── ai-tools/          # AITools.tsx: all seven AI tool panels
│   │   ├── applications/      # ApplicationsList  ApplicationDetail  Dashboard  etc.
│   │   └── settings/          # Settings.tsx: API key, provider, tier
│   ├── scrapers/
│   │   └── linkedin/          # detector  extractor  savePrompt  selectors
│   │                          # selectorStore  remoteSelectors  aiExtractor
│   └── lib/
│       ├── crypto.ts          # AES-GCM key encryption
│       ├── export.ts          # JSON export / import
│       ├── fileExtract.ts     # PDF / DOCX / TXT text extraction
│       ├── insights.ts        # Date-math helpers for the dashboard
│       └── pdfExport.ts       # jsPDF wrapper for resume PDF download
├── assets/
│   └── EasyApply_Launch.gif   # Demo recording
├── public/
│   ├── logo.svg               # Full logo
│   ├── logo-sm.png            # Logo mark
│   ├── icon/                  # Extension icons (16, 32, 48, 128 px)
│   └── selectors.json         # Remotely-patchable LinkedIn selectors
├── tests/
│   └── fixtures/              # Anonymised HTML snapshots for scraper tests
├── docs/                      # Architecture decisions, issues log, session logs
├── CONTRIBUTING.md
├── PRIVACY.md
└── LICENSE
```

---

## Getting started

### Prerequisites

- Node.js 18+
- Google Chrome

### Install and run

```bash
git clone https://github.com/aninda-sarkar-arka/EasyApply.git
cd EasyApply
npm install
npm run dev
```

WXT builds the extension and writes it to `dist/chrome-mv3-dev/`.

**Load into Chrome:**
1. Go to `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked** and select `dist/chrome-mv3-dev/`

The extension hot-reloads on file save. If a change does not pick up, click the reload icon on the extension card.

### Other commands

```bash
npm run build        # Production build -> dist/chrome-mv3/
npm run typecheck    # tsc --noEmit
npm run lint         # ESLint
npm test             # Vitest (163 tests)
npm run test:watch   # Vitest watch mode
```

---

## Configuring AI tools

1. Click the extension icon and go to **Settings**.
2. Choose a provider: **OpenAI**, **Anthropic**, or **Gemini**.
3. Paste your API key and click **Test Key**.
4. Select a model tier: `fast` (cost-efficient) or `smart` (best quality).

The AI Tools tab becomes active once a key is saved. The rest of the extension works with no key at all.

---

## Patching LinkedIn selectors (no release needed)

If LinkedIn breaks detection, update `public/selectors.json` in this repo. The extension fetches this file from GitHub on startup (cached for 24 hours) and hot-swaps the selectors without requiring users to update.

See [CONTRIBUTING.md](CONTRIBUTING.md#updating-linkedin-selectors) for the file schema and how to test selector changes locally.

---

## Roadmap

- **Phase 8:** Job application form autofill: store a reusable profile and auto-fill fields on LinkedIn Easy Apply, Greenhouse, and Lever
- **Phase 9:** Cross-portal Apply detection: extend automatic tracking to Indeed, Seek, Glassdoor, and common ATS embed pages

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for detailed plans.

---

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request; it covers setup, code standards, the testing requirements, and how to update LinkedIn selectors.

For large changes, open an issue first to discuss the approach.

**Quick checklist before submitting a PR:**
- `npm run lint` passes
- `npm run typecheck` passes
- `npm test` passes
- One logical change per commit, [Conventional Commits](https://www.conventionalcommits.org/) style

---

## Privacy

No data is ever sent to a server operated by this project. Full details in [PRIVACY.md](PRIVACY.md).

---

## License

[MIT](LICENSE)
