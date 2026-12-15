import { detectPortalName } from '../src/scrapers/portals/index';
import type { PortalExtractor, PortalJob } from '../src/scrapers/portals/index';
import { indeedExtractor }     from '../src/scrapers/portals/indeed';
import { seekExtractor }       from '../src/scrapers/portals/seek';
import { glassdoorExtractor }  from '../src/scrapers/portals/glassdoor';
import { greenhouseExtractor, GREENHOUSE_FORM_SELECTOR } from '../src/scrapers/portals/greenhouse';
import { leverExtractor, LEVER_FORM_SELECTOR }           from '../src/scrapers/portals/lever';
import { workdayExtractor }    from '../src/scrapers/portals/workday';
import { mountSavePrompt }     from '../src/scrapers/linkedin/savePrompt';
import { fillForm }            from '../src/scrapers/formFill/filler';
import * as userProfileRepo    from '../src/db/repositories/userProfile';
import type { UserProfile }    from '../src/db/schema';

const EXTRACTORS: Record<string, PortalExtractor> = {
  indeed:    indeedExtractor,
  seek:      seekExtractor,
  glassdoor: glassdoorExtractor,
  greenhouse: greenhouseExtractor,
  lever:     leverExtractor,
  workday:   workdayExtractor,
};

interface PortalApplyMessage {
  type: 'PORTAL_APPLY_SUCCESS';
  payload: PortalJob & { portal: string };
}

export default defineContentScript({
  matches: [
    '*://www.indeed.com/*',
    '*://indeed.com/*',
    '*://au.indeed.com/*',
    '*://uk.indeed.com/*',
    '*://ca.indeed.com/*',
    '*://www.seek.com.au/*',
    '*://www.glassdoor.com/*',
    '*://www.glassdoor.com.au/*',
    '*://boards.greenhouse.io/*',
    '*://jobs.lever.co/*',
    '*://*.myworkdayjobs.com/*',
    '*://*.myworkday.com/*',
  ],
  runAt: 'document_idle',

  main() {
    const portalKey = detectPortalName(window.location.hostname);
    if (!portalKey) return;

    const _portal: PortalExtractor | undefined = EXTRACTORS[portalKey];
    if (!_portal) return;
    // Capture in a non-nullable const so closures below don't need re-narrowing.
    const portal: PortalExtractor = _portal;

    console.log(`[EasyApply] portal content script loaded: ${portal.name}`);

    let cachedProfile: UserProfile | undefined;
    void userProfileRepo.get().then((p) => { cachedProfile = p; });

    // ── 1. Try to auto-fill application form (Greenhouse / Lever only) ─────────
    // These portals render their application form directly on the apply page.
    const formSelector =
      portalKey === 'greenhouse' ? GREENHOUSE_FORM_SELECTOR :
      portalKey === 'lever'      ? LEVER_FORM_SELECTOR      : null;

    if (formSelector) {
      function tryFillForm() {
        if (!cachedProfile) return;
        const form = document.querySelector(formSelector!);
        if (!form) return;
        // Only fill once per form render (mark it to avoid repeat fills)
        if (form.hasAttribute('data-easyapply-filled')) return;
        const count = fillForm(form, cachedProfile);
        if (count > 0) {
          form.setAttribute('data-easyapply-filled', '1');
          console.log(`[EasyApply] auto-filled ${count} field(s) on ${portal.name} form`);
        }
      }

      // Try immediately and again after a short delay (SPA render)
      tryFillForm();
      setTimeout(tryFillForm, 1200);

      const formObs = new MutationObserver(tryFillForm);
      formObs.observe(document.body, { childList: true, subtree: true });
    }

    // ── 2. Watch for Apply button clicks ─────────────────────────────────────
    let promptShown = false;

    function isApplyClick(el: Element): boolean {
      // Check portal-specific selectors first
      for (const sel of portal.applyButtonSelectors) {
        if (el.matches(sel) || el.closest(sel)) return true;
      }
      // Heuristic fallback: button/link whose text looks like "Apply"
      const text = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().toLowerCase();
      return (
        text.includes('apply') &&
        !text.includes('filter') &&
        !text.startsWith('applied') &&
        !text.includes('already applied')
      );
    }

    document.addEventListener('click', (e) => {
      if (promptShown) return;
      const target = (e.target as Element).closest('button, a[href], [role="button"]');
      if (!target || !isApplyClick(target)) return;

      // Extract job details at click time (freshest data)
      const job = portal.extractJob();
      if (!job) return;

      console.log(`[EasyApply] Apply click detected on ${portal.name}:`, job.role);
      promptShown = true;

      const onSave = () => {
        void browser.runtime.sendMessage({
          type: 'PORTAL_APPLY_SUCCESS',
          payload: { ...job, portal: portal.name },
        } satisfies PortalApplyMessage);
      };
      const onDismiss = () => { promptShown = false; };

      const handle = mountSavePrompt(job, onSave, onDismiss);

      // Reset if user navigates away (SPA portals)
      const navCheck = setInterval(() => {
        if (!handle) { clearInterval(navCheck); return; }
        // If the Apply button is gone, the page may have changed
        const stillOnPage = portal.applyButtonSelectors.some(
          (sel) => document.querySelector(sel),
        );
        if (!stillOnPage) {
          handle.remove();
          promptShown = false;
          clearInterval(navCheck);
        }
      }, 2000);
    }, true);
  },
});
