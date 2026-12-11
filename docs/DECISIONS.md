# Architecture Decisions

> Settled decisions and the reasoning behind them. Do not reopen these without a new reason. New decisions get the next number.

## ADR-001: Local-first storage, no user data on our servers

**Status:** Accepted
**Decision:** All user data (applications, resumes, notes, settings) is stored in the browser via IndexedDB (Dexie), inside the extension origin. The dashboard runs as an extension page so it shares the same database as the popup, side panel, and background worker.
**Why:** Privacy is a core product promise. A per-user local server was considered and rejected because normal users will not install and run one.
**Consequences:** No JWT or auth needed. Data loss risk on uninstall or browser reset, so JSON export/import is required, with optional backup to the user's own Google Drive later. No multi-device sync without that backup.

## ADR-002: Bring your own key, multi-provider AI

**Status:** Accepted
**Decision:** Users optionally paste their own API key for OpenAI, Anthropic, or Gemini. All features call one provider-agnostic interface (`generateText`, `generateJSON`, `validateKey`) with per-provider adapters. Models are chosen by tier (`fast`, `smart`) mapped in one config file.
**Why:** Keeps the project fully backend-free and free to run. A shared key in the extension would be extractable. A proxy server was rejected because it reintroduces a backend and abuse handling.
**Consequences:** Keys stored in `chrome.storage.local` (never sync). All JSON output validated with Zod. Resume PDFs are converted to text locally (pdf.js) so every provider receives the same input. The app must work fully without any key. Privacy wording must be honest: data sent to AI features goes to the chosen provider.

## ADR-003: Detect application success, not button clicks

**Status:** Accepted
**Decision:** For LinkedIn Easy Apply, trigger the save prompt on the submission confirmation, not the Apply click. For external Apply, capture job data at click as "pending" and ask the user to confirm later.
**Why:** Users often open and abandon applications. Tracking completion on every external ATS is not feasible.

## ADR-004: Passive, resilient scraping

**Status:** Accepted
**Decision:** Only read pages the user is viewing. Use the LinkedIn job ID as the primary key. Selectors live in a config with fallback chains. When selectors fail and an AI key is available, extract fields from page text with the AI layer.
**Why:** LinkedIn changes obfuscated class names often, and its terms are hostile to automated scraping.

## ADR-005: Extension framework

**Status:** Accepted
**Decision:** WXT (`wxt` v0.21.x).
**Why:** File-based entrypoints match the planned structure exactly, hot reload works without manual MV3 service-worker workarounds, and first-class TypeScript + React support avoids extra config. Plasmo was ruled out (heavier opinionation). Manual Vite was ruled out (maintenance burden for MV3 quirks).
**Consequences:** `entrypoints/` is the WXT convention for background, content scripts, popup, and dashboard pages. Build outputs to `.output/chrome-mv3`. Dev server via `wxt` command.

## ADR-006: Saved CV stored in settings table, not a new Dexie table

**Status:** Accepted
**Decision:** The user's master CV (extracted text + original filename) is stored as two settings keys: `user.cv.text` and `user.cv.filename` in the existing Dexie `settings` table.
**Why:** No schema migration required. The settings table already handles arbitrary key-value pairs. Phase 8 will introduce a `userProfile` Dexie table for structured user data (name, contact info, work history); at that point, CV text can optionally move there. Storing it in settings now avoids premature schema design and keeps Phase 10 self-contained.
**Consequences:** CV text size is bounded by IndexedDB limits (not a concern for text; a 10-page resume is under 50 KB). The `useUserCv` hook encapsulates all reads and writes through `src/db/repositories/settings.ts`, so migrating storage later requires changing only that hook.

## ADR-007: Job context for AI tools is passed as plain string, no secondary LLM call

**Status:** Accepted
**Decision:** When a saved job or saved CV is loaded into an AI tool, the data is retrieved from IndexedDB and inserted into the prompt as plain text. No LLM call is made to "summarize" or "embed" the stored content.
**Why:** The stored text is already the correct format for prompt injection. Adding an LLM step for retrieval would increase latency, cost, and failure surface with no benefit for content that is already human-readable. LLM calls are reserved for the actual analysis task each tool performs.
**Consequences:** Prompts may be longer when a full CV is included. All existing providers handle this within their context window. If a CV is unusually long, the `useUserCv` hook will expose a character count so the UI can warn the user.

## ADR-008: Current-page job extraction uses content script messaging, not clipboard

**Status:** Accepted
**Decision:** The "Use current page" button in AI tools sends a `chrome.tabs.sendMessage` to the active tab's content script, which calls the existing `extractJobDetails` function and returns the result.
**Why:** Clipboard access requires a permission prompt and is an indirect, fragile approach. Direct messaging is the standard MV3 pattern and already used for the save-prompt flow. The content script is already injected on `linkedin.com/jobs/*` pages.
**Consequences:** The "Use current page" button is only available when the extension popup or dashboard is open and the active tab is a supported job page. The button is hidden otherwise. The `tabs` permission is already declared in the manifest.
