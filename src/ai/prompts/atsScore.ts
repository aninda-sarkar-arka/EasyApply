import { z } from 'zod';

export function buildATSScorePrompt(resumeText: string, jobDescription: string): string {
  return `You are an ATS (Applicant Tracking System) expert. Score the following resume against the job description.

Job Description:
${jobDescription}

Resume:
${resumeText}

Return a JSON object with exactly these keys:
- "score": integer 0-100 representing overall ATS match percentage
- "breakdown": object with four integer scores (0-100 each):
  - "keywords": how well resume keywords match the JD
  - "skills": technical skills alignment
  - "experience": experience level and relevance match
  - "format": resume structure and formatting quality for ATS parsing
- "matchedKeywords": array of up to 15 important keywords/skills found in both the resume and JD
- "missingKeywords": array of up to 15 important keywords/skills from the JD that are absent from the resume
- "suggestions": array of exactly 4 specific, actionable improvements to increase the ATS score (one sentence each)`;
}

export const atsScoreSchema = z.object({
  score: z.number().int().min(0).max(100),
  breakdown: z.object({
    keywords: z.number().int().min(0).max(100),
    skills: z.number().int().min(0).max(100),
    experience: z.number().int().min(0).max(100),
    format: z.number().int().min(0).max(100),
  }),
  matchedKeywords: z.array(z.string()).max(15),
  missingKeywords: z.array(z.string()).max(15),
  suggestions: z.array(z.string()).min(2).max(6),
});

export type ATSScoreResult = z.infer<typeof atsScoreSchema>;
