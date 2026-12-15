import type { PortalExtractor, PortalJob } from './index';
import { queryText } from './index';

function getJobId(): string | undefined {
  // URL typically ends with /<JobReqId>
  const match = /\/([A-Z0-9_-]+)$/.exec(window.location.pathname.replace(/\/$/, ''));
  return match?.[1];
}

function extractCompanyFromSubdomain(): string | null {
  // <company>.wd1.myworkdayjobs.com
  const match = /^([^.]+)\./.exec(window.location.hostname);
  const slug = match?.[1];
  return slug ? slug.replace(/-/g, ' ') : null;
}

function extractJob(): PortalJob | null {
  const role = queryText([
    'h2[data-automation-id="jobPostingHeader"]',
    '[data-automation-id="jobPostingHeader"]',
    'h1[data-automation-id="jobPostingTitle"]',
    'h2.job-posting-name',
    'h1',
  ]);
  if (!role) return null;

  const company = extractCompanyFromSubdomain();

  const location = queryText([
    '[data-automation-id="locations"]',
    '[data-automation-id="job-posting-location"]',
    '[class*="location"]',
  ]);

  const descriptionEl =
    document.querySelector('[data-automation-id="job-posting-description"]') ??
    document.querySelector('[data-automation-id="jobPostingDescription"]') ??
    document.querySelector('.job-description');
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

export const workdayExtractor: PortalExtractor = {
  name: 'Workday',
  extractJob,
  applyButtonSelectors: [
    'button[data-automation-id="applyButton"]',
    'a[data-automation-id="applyButton"]',
    '[data-automation-id="job-apply-button"]',
    'button[class*="applyButton"]',
  ],
};
