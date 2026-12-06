import { z } from 'zod';

export type InterviewDifficulty = 'easy' | 'medium' | 'hard';

const difficultyGuide: Record<InterviewDifficulty, string> = {
  easy: 'Entry-level (0-2 years). Test foundational knowledge and basic concepts. Keep scenarios simple.',
  medium: 'Mid-level (3-5 years). Include real-world scenarios, practical trade-offs, and intermediate design thinking.',
  hard: 'Senior/Staff level (5+ years). Expect deep expertise, complex architecture decisions, system-at-scale thinking, and leadership scenarios.',
};

export function buildInterviewQuestionsPrompt(
  role: string,
  jobDescription: string,
  difficulty: InterviewDifficulty,
): string {
  return `You are an experienced technical interviewer. Generate interview preparation questions AND model answers for the following role.

Role: ${role}
Job Description: ${jobDescription}
Difficulty: ${difficulty.toUpperCase()} — ${difficultyGuide[difficulty]}

Return a JSON object with exactly two keys:
- "technical": array of exactly 5 objects, each with:
  - "question": a technical question specific to the role and difficulty
  - "answer": a comprehensive model answer (3-5 sentences covering the key points a strong candidate would mention)
- "behavioral": array of exactly 5 objects, each with:
  - "question": a behavioral/HR question about teamwork, leadership, or problem-solving at the given difficulty level
  - "answer": a model answer using the STAR method (Situation, Task, Action, Result — 3-5 sentences)`;
}

const qaSchema = z.object({
  question: z.string(),
  answer: z.string(),
});

export const interviewQuestionsSchema = z.object({
  technical: z.array(qaSchema).length(5),
  behavioral: z.array(qaSchema).length(5),
});

export type InterviewQuestionsResult = z.infer<typeof interviewQuestionsSchema>;
