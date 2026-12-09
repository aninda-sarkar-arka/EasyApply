import { z } from 'zod';

export function buildResumeReviewPrompt(resumeText: string, jobDescription: string): string {
  return `You are an expert career coach and resume reviewer. Analyze the following resume against the provided job description. Provide structured feedback covering:

1. **Overall Impression** — Brief summary of the resume quality.
2. **Strengths** — What the resume does well.
3. **Areas for Improvement** — Specific suggestions.
4. **Keyword Optimization** — Missing keywords from the job description.
5. **Formatting & Clarity** — Readability and structure feedback.

Job Description:
${jobDescription}

Resume:
${resumeText}`;
}

export function buildResumeTweaksPrompt(resumeText: string, jobDescription: string): string {
  return `You are an expert resume editor. Tailor the following resume for the specific job description.

Job Description:
${jobDescription}

Current Resume:
${resumeText}

Return a JSON object with exactly these two keys:
1. "tweaks": an array of 5-8 specific text changes, each with:
   - "section": which part of the resume (e.g., "Summary", "Experience – Engineer at Acme", "Skills")
   - "original": the existing text to replace (keep it brief, 1-2 sentences max)
   - "suggested": the improved replacement text
   - "reason": one sentence explaining why this change helps for this specific job
2. "modifiedResume": the complete resume text with all tweaks applied, maintaining the original structure and formatting as plain text

Focus on: adding missing keywords, quantifying achievements, matching the job's language, and highlighting the most relevant experience.`;
}

export const resumeTweaksSchema = z.object({
  tweaks: z.array(
    z.object({
      section: z.string(),
      original: z.string(),
      suggested: z.string(),
      reason: z.string(),
    }),
  ).min(3).max(10),
  modifiedResume: z.string(),
});

export type ResumeTweaksResult = z.infer<typeof resumeTweaksSchema>;
