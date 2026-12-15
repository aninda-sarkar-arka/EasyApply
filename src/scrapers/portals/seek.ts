import type { PortalExtractor, PortalJob } from './index';
import { queryText } from './index';

function getJobId(): string | undefined {
  // URL: seek.com.au/job/<id>/<slug>
  const match = /\/job\/(\d+)/.exec(window.location.pathname);
  return match?.[1];
}

function extractJob(): PortalJob | null {
  const role = queryText([
    'h1[data-automation="job-detail-title"]',
    'h1[class*="job-detail-title"]',
    'h1',
  ]);
  if (!role) return null;

  const company = queryText([
    '[data-automation="advertiser-name"]',
    'span[class*="CompanyName"]',
    '[class*="advertiser-name"]',
  ]);

  const location = queryText([
    '[data-automation="job-detail-location"]',
    '[class*="job-detail-location"]',
  ]);

  const descriptionEl =
    document.querySelector('[data-automation="jobAdDetails"]') ??
    document.querySelector('[class*="job-ad-details"]');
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

export const seekExtractor: PortalExtractor = {
  name: 'Seek',
  extractJob,
  applyButtonSelectors: [
    'a[data-automation="job-detail-apply"]',
    'button[data-automation="job-detail-apply"]',
    '[data-automation="apply-button"]',
  ],
};
