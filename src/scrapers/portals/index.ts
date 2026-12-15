/** Normalised job data returned by any portal extractor. */
export interface PortalJob {
  company: string;
  role: string;
  location: string | null;
  jobDescription: string | null;
  jobLink: string;
  /** Portal-specific job ID used for deduplication. May be absent for portals with no stable ID. */
  portalJobId?: string;
}

export interface PortalExtractor {
  /** Human-readable portal name shown in UI. */
  name: string;
  /** Extract job details from the current page. Returns null if not on a job detail page. */
  extractJob(): PortalJob | null;
  /** CSS selectors for the Apply button on this portal. */
  applyButtonSelectors: string[];
}

/** Try each selector in order and return trimmed text of the first matching element. */
export function queryText(selectors: string[]): string | null {
  for (const sel of selectors) {
    const text = document.querySelector(sel)?.textContent?.trim();
    if (text) return text;
  }
  return null;
}

/** Return the first matching element from a selector list. */
export function queryEl(selectors: string[]): Element | null {
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el) return el;
  }
  return null;
}

/** Detect which portal the current page is on based on hostname. Returns null if unrecognised. */
export function detectPortalName(hostname: string): string | null {
  if (/indeed\.com/.test(hostname))      return 'indeed';
  if (/seek\.com\.au/.test(hostname))    return 'seek';
  if (/glassdoor\.com/.test(hostname))   return 'glassdoor';
  if (/greenhouse\.io/.test(hostname))   return 'greenhouse';
  if (/lever\.co/.test(hostname))        return 'lever';
  if (/myworkday\.com|myworkdayjobs\.com/.test(hostname)) return 'workday';
  return null;
}
