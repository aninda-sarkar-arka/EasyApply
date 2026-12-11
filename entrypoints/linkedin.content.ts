import {
  watchNavigation,
  findEasyApplyModal,
  extractJobIdFromUrl,
} from '../src/scrapers/linkedin/detector';
import { extractJobDetails, extractJobDetailsWithFallback } from '../src/scrapers/linkedin/extractor';
import { loadCachedSelectors } from '../src/scrapers/linkedin/remoteSelectors';
import { mountInlinePrompt, mountSavePrompt } from '../src/scrapers/linkedin/savePrompt';
import type { SavePromptHandle } from '../src/scrapers/linkedin/savePrompt';
import * as settingsRepo from '../src/db/repositories/settings';
import type { AIConfig, AIProvider, AITier } from '../src/ai/types';

void loadCachedSelectors();

async function getAIConfig(): Promise<AIConfig | undefined> {
  const [provider, apiKey, tier] = await Promise.all([
    settingsRepo.get('ai.provider'),
    settingsRepo.get('ai.apiKey'),
    settingsRepo.get('ai.tier'),
  ]);
  if (!provider || !apiKey) return undefined;
  return {
    provider: provider as AIProvider,
    apiKey,
    tier: (tier ?? 'fast') as AITier,
  };
}

export default defineContentScript({
  matches: ['*://www.linkedin.com/*'],
  runAt: 'document_idle',

  main() {
    console.log('[EasyApply] content script loaded on', window.location.href);

    let currentJobId: string | null = null;
    let activePrompt: SavePromptHandle | null = null;

    // ── inject inline banner inside the Easy Apply modal ──────────────────────
    function tryInjectModal() {
      const modal = findEasyApplyModal();
      if (!modal) return false;
      if (modal.querySelector('[data-easyapply="inline"]')) return true; // already there

      const jobId = currentJobId ?? extractJobIdFromUrl(window.location.href);
      if (!jobId) {
        console.log('[EasyApply] modal found but no job ID');
        return true; // modal exists, don't treat as external apply
      }

      console.log('[EasyApply] injecting banner for job', jobId);
      activePrompt?.remove();

      const details = extractJobDetails(jobId);
      const onSave = () => void browser.runtime.sendMessage({ type: 'EASY_APPLY_SUCCESS', payload: details });
      const onDismiss = () => { activePrompt = null; };

      activePrompt = mountInlinePrompt(modal, details, onSave, onDismiss);

      // If DOM extraction returned nothing, try AI enrichment in background.
      if (!details.company && !details.role) {
        void (async () => {
          const config = await getAIConfig();
          if (!config || !modal.isConnected) return;
          const rich = await extractJobDetailsWithFallback(jobId, config);
          if (!modal.isConnected || !modal.querySelector('[data-easyapply="inline"]')) return;
          if (rich.company || rich.role) {
            activePrompt?.remove();
            activePrompt = mountInlinePrompt(modal, rich, onSave, onDismiss);
          }
        })();
      }
      return true;
    }

    // ── show floating save card for external Apply (new-tab jobs) ─────────────
    function showExternalApplyPrompt() {
      if (activePrompt) return; // already showing something
      const jobId = currentJobId ?? extractJobIdFromUrl(window.location.href);
      if (!jobId) return;

      console.log('[EasyApply] external Apply detected — showing save card for job', jobId);
      const details = extractJobDetails(jobId);
      const onSave = () => void browser.runtime.sendMessage({ type: 'EASY_APPLY_SUCCESS', payload: details });
      const onDismiss = () => { activePrompt = null; };
      activePrompt = mountSavePrompt(details, onSave, onDismiss);
    }

    // ── 1. URL / job-ID tracking ─────────────────────────────────────────────
    const stopNav = watchNavigation((jobId) => {
      console.log('[EasyApply] job ID in URL:', jobId);
      currentJobId = jobId;
      // clear any floating card from the previous job
      if (activePrompt && !findEasyApplyModal()) {
        activePrompt.remove();
        activePrompt = null;
      }
    });

    // ── 2. MutationObserver: catches dialog appearing or open attr toggling ───
    const obs = new MutationObserver(() => { tryInjectModal(); });
    obs.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-modal', 'aria-hidden', 'open'],
    });

    // ── 3. Background poll: reliable safety net at 500 ms ─────────────────────
    // Catches any case the observer misses (e.g. dialog rendered before script ran).
    const bgPoll = setInterval(() => { tryInjectModal(); }, 500);

    // ── 4. Click handler: immediate poll + external Apply detection ───────────
    document.addEventListener('click', (e) => {
      const btn = (e.target as Element).closest('button, [role="button"], a');
      if (!btn) return;
      const label = (btn.getAttribute('aria-label') ?? btn.textContent ?? '').trim().toLowerCase();

      const isApply =
        label.includes('easy apply') ||
        (label.includes('apply') &&
          !label.includes('filter') &&
          !label.includes('applied') &&
          !label.startsWith('applied'));

      if (!isApply) return;
      console.log('[EasyApply] Apply/Easy Apply click on:', label.slice(0, 60));

      // Poll aggressively for 4 s for the modal to appear.
      // If nothing appears after 1.5 s, treat as external Apply (new-tab job).
      let tries = 0;
      let modalFound = false;
      const poll = setInterval(() => {
        if (!modalFound) {
          modalFound = tryInjectModal();
        }

        tries++;

        // After 400 ms with no modal → treat as external Apply (new-tab job)
        if (tries === 4 && !modalFound) {
          showExternalApplyPrompt();
        }

        if (tries >= 40) clearInterval(poll); // stop after 4 s
      }, 100);
    }, true);

    // ── 5. Reply to GET_CURRENT_JOB requests from the popup/dashboard ─────────
    const handleMessage = (
      message: unknown,
      _sender: unknown,
      sendResponse: (resp: unknown) => void,
    ): boolean => {
      if ((message as { type?: string }).type !== 'GET_CURRENT_JOB') return false;
      const jobId = currentJobId ?? extractJobIdFromUrl(window.location.href);
      if (!jobId) {
        sendResponse({ error: 'Not on a job page' });
        return false;
      }
      const details = extractJobDetails(jobId);
      sendResponse({ ok: true, ...details });
      return false;
    };

    browser.runtime.onMessage.addListener(handleMessage);

    return () => {
      stopNav();
      obs.disconnect();
      clearInterval(bgPoll);
      activePrompt?.remove();
      browser.runtime.onMessage.removeListener(handleMessage);
    };
  },
});
