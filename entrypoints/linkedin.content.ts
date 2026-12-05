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
import type { ExtractedJob } from '../src/scrapers/linkedin/extractor';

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
  matches: ['*://www.linkedin.com/jobs/*'],
  runAt: 'document_idle',

  main() {
    console.log('[EasyApply] content script loaded on', window.location.href);

    let currentJobId: string | null = null;
    let activePrompt: SavePromptHandle | null = null;

    // Keep the current job ID in sync with URL changes.
    const stopNav = watchNavigation((jobId) => {
      console.log('[EasyApply] job ID in URL:', jobId);
      currentJobId = jobId;
      // If the user switches jobs the old modal (and our banner) is gone — clear the ref.
      activePrompt = null;
    });

    // Watch for the Easy Apply modal to appear in the DOM.
    // MutationObserver fires synchronously on the microtask queue after DOM insertion,
    // so this triggers the moment LinkedIn adds the modal — no click detection needed.
    const obs = new MutationObserver(() => {
      const modal = findEasyApplyModal();
      if (!modal) return;
      // Already injected into this modal instance.
      if (modal.querySelector('[data-easyapply="inline"]')) return;

      const jobId = currentJobId ?? extractJobIdFromUrl(window.location.href);
      if (!jobId) {
        console.log('[EasyApply] modal detected but no job ID found');
        return;
      }

      console.log('[EasyApply] modal detected for job', jobId, '— injecting banner');
      activePrompt?.remove();

      // Extract synchronously so the banner appears instantly.
      const details = extractJobDetails(jobId);

      const onSave = () => {
        void browser.runtime.sendMessage({ type: 'EASY_APPLY_SUCCESS', payload: details });
      };
      const onDismiss = () => { activePrompt = null; };

      activePrompt = mountInlinePrompt(modal, details, onSave, onDismiss);

      // If selectors returned nothing, try AI enrichment in background and re-render.
      if (!details.company && !details.role) {
        void enrichInBackground(jobId, modal, onSave, onDismiss);
      }
    });

    obs.observe(document.body, { childList: true, subtree: true });

    async function enrichInBackground(
      jobId: string,
      modal: Element,
      onSave: () => void,
      onDismiss: () => void,
    ) {
      const config = await getAIConfig();
      if (!config || !modal.isConnected) return;
      const rich = await extractJobDetailsWithFallback(jobId, config);
      if (!modal.isConnected) return;
      if (!modal.querySelector('[data-easyapply="inline"]')) return;
      // Re-mount with enriched details if anything changed.
      if (rich.company || rich.role) {
        activePrompt?.remove();
        activePrompt = mountInlinePrompt(modal, rich, onSave, onDismiss);
      }
    }

    return () => {
      stopNav();
      obs.disconnect();
      activePrompt?.remove();
    };
  },
});
