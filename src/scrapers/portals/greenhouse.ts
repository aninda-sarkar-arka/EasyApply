import type { PortalExtractor, PortalJob } from './index';
import { queryText } from './index';

function getJobId(): string | undefined {
  const match = /\/jobs\/(\d+)/.exec(window.location.pathname);
  return match?.[1];
}

function extractJob(): PortalJob | null {
  const role = queryText([
    'h1.app-title',
    'h1[class*="app-title"]',
    '.posting-headline h2',
    'h1',
  ]);
  if (!role) return null;

  const company = queryText([
    '.company-name a',
    '.company-name',
    'a.btn-company-website',
    '[class*="company-name"]',
  ]) ?? extractCompanyFromBreadcrumb();

  const location = queryText([
    '.location',
    '[class*="location"]',
    '[data-qa="job-location"]',
  ]);

  const descriptionEl =
    document.querySelector('#content') ??
    document.querySelector('.content') ??
    document.querySelector('[class*="job-description"]');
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

function extractCompanyFromBreadcrumb(): string | null {
  // boards.greenhouse.io/<company>/jobs/...
  const match = /boards\.greenhouse\.io\/([^/]+)/.exec(window.location.hostname + window.location.pathname);
  const slug = match?.[1];
  return slug ? slug.replace(/-/g, ' ') : null;
}

/** CSS selectors for Greenhouse application form fields (used by form-fill). */
export const GREENHOUSE_FORM_SELECTOR = '#application_form, .application-form, form[action*="/application"]';

export const greenhouseExtractor: PortalExtractor = {
  name: 'Greenhouse',
  extractJob,
  applyButtonSelectors: [
    'a#btn-apply',
    'a[id*="apply"]',
    'button[id*="apply"]',
    'a[class*="apply-button"]',
    '.jobs-apply a',
  ],
};
