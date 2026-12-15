import type { PortalExtractor, PortalJob } from './index';
import { queryText } from './index';

function getJobId(): string | undefined {
  // jobs.lever.co/<company>/<uuid>
  const match = /\/([0-9a-f-]{36})/.exec(window.location.pathname);
  return match?.[1];
}

function extractCompany(): string | null {
  // jobs.lever.co/<company>/...
  const pathMatch = /^\/([^/]+)/.exec(window.location.pathname);
  const companySlug = pathMatch?.[1];
  return companySlug ? companySlug.replace(/-/g, ' ') : null;
}

function extractJob(): PortalJob | null {
  const role = queryText([
    'h2[data-qa="posting-name"]',
    '.posting-headline h2',
    'h2[class*="posting"]',
    'h1',
  ]);
  if (!role) return null;

  const company = queryText(['.company-name', '[class*="company-name"]']) ?? extractCompany();

  const location = queryText([
    '[data-qa="location"]',
    '.posting-categories .location',
    '[class*="location"]',
  ]);

  const descriptionEl =
    document.querySelector('.posting-description') ??
    document.querySelector('[class*="posting-description"]') ??
    document.querySelector('.posting-requirements');
  const jobDescription = descriptionEl
    ? (descriptionEl.textContent?.trim().slice(0, 10000) ?? null)
    : null;

  return {
    company: company ?? '',
    role,
    location,
    jobDescription,
    jobLink: window.location.href,
    portalJobId: getJobId(),
  };
}

/** CSS selector for the Lever application form (used by form-fill). */
export const LEVER_FORM_SELECTOR = '.application-form, form[action*="/apply"]';

export const leverExtractor: PortalExtractor = {
  name: 'Lever',
  extractJob,
  applyButtonSelectors: [
    'a[data-qa="btn-apply-bottom"]',
    'a[data-qa="btn-apply-top"]',
    '.postings-btn[href*="/apply"]',
    'a[class*="postings-btn"]',
  ],
};
