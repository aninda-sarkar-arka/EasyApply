export interface CurrentPageJob {
  linkedInJobId: string;
  company: string;
  role: string;
  jobDescription: string;
  jobLink: string;
  location: string | null;
}

interface GetCurrentJobResponse {
  ok?: boolean;
  error?: string;
  linkedInJobId?: string;
  company?: string;
  role?: string;
  jobDescription?: string;
  jobLink?: string;
  location?: string | null;
}

export async function getJobFromCurrentTab(): Promise<CurrentPageJob | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tabs = await (browser as any).tabs.query({ active: true, currentWindow: true }) as Array<{ id?: number; url?: string }>;
    const tab = tabs[0];
    if (!tab?.id || !tab.url?.includes('linkedin.com/jobs')) return null;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const response = await (browser as any).tabs.sendMessage(tab.id, { type: 'GET_CURRENT_JOB' }) as GetCurrentJobResponse;
    if (!response?.ok) return null;

    return {
      linkedInJobId: response.linkedInJobId ?? '',
      company: response.company ?? '',
      role: response.role ?? '',
      jobDescription: response.jobDescription ?? '',
      jobLink: response.jobLink ?? '',
      location: response.location ?? null,
    };
  } catch {
    return null;
  }
}
