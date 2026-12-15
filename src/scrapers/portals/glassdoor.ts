import type { PortalExtractor, PortalJob } from './index';
import { queryText } from './index';

function getJobId(): string | undefined {
  const match = /jobListingId=(\d+)/.exec(window.location.search) ??
    /\/job-listing\/[^?]+-JV_(\w+)/.exec(window.location.pathname);
  return match?.[1];
}

function extractJob(): PortalJob | null {
  const role = queryText([
    'h1[data-test="job-title"]',
    'h1[class*="job-title"]',
    '[class*="JobDetails_jobTitle"]',
    'h1',
  ]);
  if (!role) return null;

  const company = queryText([
    '[data-test="employer-name"]',
    '[class*="EmployerProfile_name"]',
    '[class*="employer-name"]',
  ]);

  const location = queryText([
    '[data-test="job-location"]',
    '[class*="JobDetails_location"]',
    '[class*="job-location"]',
  ]);

  const descriptionEl =
    document.querySelector('[class*="JobDetails_jobDescription"]') ??
    document.querySelector('[id="job-desc"]') ??
    document.querySelector('[class*="job-desc"]');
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

export const glassdoorExtractor: PortalExtractor = {
  name: 'Glassdoor',
  extractJob,
  applyButtonSelectors: [
    'button[data-test="job-apply-btn"]',
    'a[data-test="job-apply-link"]',
    '[class*="applyButton"]',
    '[data-test="applyButton"]',
  ],
};
