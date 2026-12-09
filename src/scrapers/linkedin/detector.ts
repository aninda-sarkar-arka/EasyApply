import { getSelectors } from './selectorStore';

/** Returns true if the current page has a LinkedIn Easy Apply button. */
export function isEasyApplyJob(): boolean {
  const s = getSelectors();
  return s.easyApplyButton.some((sel) => document.querySelector(sel) !== null);
}

/**
 * Returns true if the Easy Apply success modal is currently visible.
 * First checks selector-based detection, then falls back to text search
 * inside any visible dialog element.
 */
export function isSuccessModalVisible(): boolean {
  const s = getSelectors();
  if (s.successModal.some((sel) => document.querySelector(sel) !== null)) return true;
  const dialogs = Array.from(document.querySelectorAll('[role="dialog"], [aria-modal="true"]'));
  const pageText = dialogs.map((d) => d.textContent ?? '').join(' ');
  return s.successModalText.some((phrase) => pageText.includes(phrase));
}

/** Extract the LinkedIn job ID from a URL string. Returns null if not found. */
export function extractJobIdFromUrl(url: string): string | null {
  // /jobs/view/1234567890/ or /jobs/view/1234567890?...
  const viewMatch = /\/jobs\/view\/(\d+)/.exec(url);
  if (viewMatch?.[1]) return viewMatch[1];

  // ?currentJobId=1234567890 or &currentJobId=1234567890
  const paramMatch = /[?&]currentJobId=(\d+)/.exec(url);
  if (paramMatch?.[1]) return paramMatch[1];

  return null;
}

/**
 * Watch for SPA navigations on LinkedIn. Calls `callback` whenever the
 * job ID in the URL changes. Returns a cleanup function.
 */
export function watchNavigation(callback: (jobId: string) => void): () => void {
  let lastJobId: string | null = null;

  function checkUrl() {
    const jobId = extractJobIdFromUrl(window.location.href);
    if (jobId && jobId !== lastJobId) {
      lastJobId = jobId;
      callback(jobId);
    }
  }

  // Intercept pushState / replaceState so SPA navigations trigger the check.
  const origPush = history.pushState.bind(history);
  const origReplace = history.replaceState.bind(history);

  history.pushState = function (...args: Parameters<typeof history.pushState>) {
    origPush(...args);
    checkUrl();
  };
  history.replaceState = function (...args: Parameters<typeof history.replaceState>) {
    origReplace(...args);
    checkUrl();
  };

  window.addEventListener('popstate', checkUrl);
  checkUrl(); // check immediately on load

  return () => {
    history.pushState = origPush;
    history.replaceState = origReplace;
    window.removeEventListener('popstate', checkUrl);
  };
}

/**
 * Watch for any Apply-related button click using capture-phase event delegation.
 * Matches "Easy Apply", "Apply", "Apply to job" etc. — but not "Apply filters"
 * or "Applied" status labels. Fires once then removes itself.
 */
export function watchAnyApplyClick(jobId: string, callback: (jobId: string) => void): () => void {
  function handler(e: Event) {
    const target = (e.target as Element).closest('button, a');
    if (!target) return;
    const raw = (target.getAttribute('aria-label') ?? target.textContent ?? '').trim();
    const label = raw.toLowerCase();
    console.log('[EasyApply] click on button/link:', JSON.stringify(raw.slice(0, 80)));
    if (
      label.includes('apply') &&
      !label.includes('filter') &&
      !label.startsWith('applied')
    ) {
      console.log('[EasyApply] Apply click matched — triggering save prompt');
      cleanup();
      callback(jobId);
    }
  }
  document.body.addEventListener('click', handler, true);
  function cleanup() {
    document.body.removeEventListener('click', handler, true);
  }
  return cleanup;
}

/** Alias for watchAnyApplyClick for external-Apply-specific callers. */
export const watchExternalApply = watchAnyApplyClick;

const MODAL_SELECTORS = [
  // LinkedIn now uses a native <dialog open> element with no ARIA attributes
  'dialog[open]',
  '.jobs-easy-apply-modal',
  '[data-test-modal="true"]',
  '.artdeco-modal[aria-modal="true"]',
  'div[aria-modal="true"]',
  'div[role="dialog"][aria-label*="Easy Apply"]',
  'div[role="dialog"][aria-label*="Apply"]',
] as const;

/** Synchronously find a LinkedIn Easy Apply modal that is currently in the DOM. */
export function findEasyApplyModal(): Element | null {
  for (const sel of MODAL_SELECTORS) {
    const el = document.querySelector(sel);
    if (el) return el;
  }
  return null;
}
