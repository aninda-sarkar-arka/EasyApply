import type { PortalExtractor, PortalJob } from './index';
import { queryText } from './index';

function getJobId(): string | undefined {
  const jk = new URLSearchParams(window.location.search).get('jk');
  return jk ?? undefined;
}

function extractJob(): PortalJob | null {
  const role = queryText([
    'h1.jobsearch-JobInfoHeader-title',
    'h1[class*="jobTitle"]',
    'h1[data-testid="jobsearch-JobInfoHeader-title"]',
    'h1',
  ]);
  if (!role) return null;

  const company = queryText([
    '[data-company-name]',
    '[class*="companyName"]',
    '[data-testid="inlineHeader-companyName"] span',
    '[class*="EmployerProfile"]',
  ]);

  const location = queryText([
    '[data-testid="inlineHeader-companyLocation"]',
    '[class*="companyLocation"]',
  ]);

  const descriptionEl = document.querySelector('#jobDescriptionText') ??
    document.querySelector('[class*="jobsearch-jobDescriptionText"]');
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

export const indeedExtractor: PortalExtractor = {
  name: 'Indeed',
  extractJob,
  applyButtonSelectors: [
    'button[data-tn-element="jobsearch-JapplyButton"]',
    '[class*="ia-IndeedApplyButton"]',
    'button[id*="indeedApplyButton"]',
    'a[class*="IndeedApplyButton"]',
  ],
};
