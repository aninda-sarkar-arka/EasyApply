import * as applicationsRepo from '../src/db/repositories/applications';
import type { ExtractedJob } from '../src/scrapers/linkedin/extractor';
import type { PortalJob } from '../src/scrapers/portals/index';
import { refreshRemoteSelectors } from '../src/scrapers/linkedin/remoteSelectors';

interface EasyApplyMessage {
  type: 'EASY_APPLY_SUCCESS';
  payload: ExtractedJob;
}

interface PortalApplyMessage {
  type: 'PORTAL_APPLY_SUCCESS';
  payload: PortalJob & { portal: string };
}

type KnownMessage = EasyApplyMessage | PortalApplyMessage;

export default defineBackground(() => {
  // Refresh the remote selector config once on startup (fails silently).
  void refreshRemoteSelectors();

  browser.runtime.onMessage.addListener(
    (message, _sender, sendResponse) => {
      const msg = message as Record<string, unknown>;

      if (msg['type'] === 'EASY_APPLY_SUCCESS') {
        handleEasyApplySuccess((message as EasyApplyMessage).payload)
          .then(() => sendResponse({ ok: true }))
          .catch((err: unknown) => sendResponse({ ok: false, error: String(err) }));
        return true;
      }

      if (msg['type'] === 'PORTAL_APPLY_SUCCESS') {
        handlePortalApplySuccess((message as PortalApplyMessage).payload)
          .then(() => sendResponse({ ok: true }))
          .catch((err: unknown) => sendResponse({ ok: false, error: String(err) }));
        return true;
      }

      return false;
    },
  );
});

async function handleEasyApplySuccess(job: ExtractedJob): Promise<void> {
  // Dedup: skip if we already have this LinkedIn job ID.
  const existing = await applicationsRepo.getByLinkedInJobId(job.linkedInJobId);
  if (existing) return;

  const now = new Date().toISOString();
  await applicationsRepo.create({
    linkedInJobId: job.linkedInJobId,
    company: job.company || 'Unknown',
    role: job.role || 'Unknown',
    jobLink: job.jobLink,
    jobDescription: job.jobDescription,
    status: 'applied',
    appliedDate: now,
    activityLog: [{ action: 'Applied via LinkedIn Easy Apply', timestamp: now }],
    interviewNotes: [],
  });
}

async function handlePortalApplySuccess(
  job: PortalJob & { portal: string },
): Promise<void> {
  // Dedup: if we already tracked this portal job ID, skip.
  if (job.portalJobId) {
    const all = await applicationsRepo.getAll();
    const dup = all.find(
      (a) => a.jobLink === job.jobLink || (job.portalJobId && a.notes?.includes(job.portalJobId)),
    );
    if (dup) return;
  }

  const now = new Date().toISOString();
  await applicationsRepo.create({
    company: job.company || 'Unknown',
    role: job.role || 'Unknown',
    jobLink: job.jobLink,
    jobDescription: job.jobDescription ?? undefined,
    status: 'applied',
    appliedDate: now,
    activityLog: [{ action: `Applied via ${job.portal}`, timestamp: now }],
    interviewNotes: [],
    // Store portal job ID in notes for dedup on future saves
    notes: job.portalJobId ? `portalJobId:${job.portalJobId}` : undefined,
  });
}

// Keep the type export for external type-checks
export type { KnownMessage };
