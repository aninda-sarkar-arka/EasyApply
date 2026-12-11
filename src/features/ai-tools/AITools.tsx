import { useState, useEffect, useContext, createContext, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { generateText, generateJSON } from '../../ai/index';
import type { AIConfig, AIProvider, AITier } from '../../ai/types';
import { AICallError } from '../../ai/types';
import { buildResumeReviewPrompt, buildResumeTweaksPrompt, resumeTweaksSchema } from '../../ai/prompts/resumeReview';
import type { ResumeTweaksResult } from '../../ai/prompts/resumeReview';
import { buildATSScorePrompt, atsScoreSchema } from '../../ai/prompts/atsScore';
import type { ATSScoreResult } from '../../ai/prompts/atsScore';
import { buildJobMatchPrompt } from '../../ai/prompts/jobMatch';
import { buildBulletImprovePrompt, bulletImproveSchema } from '../../ai/prompts/bulletImprove';
import { buildCoverLetterPrompt } from '../../ai/prompts/coverLetter';
import {
  buildInterviewQuestionsPrompt,
  interviewQuestionsSchema,
} from '../../ai/prompts/interviewQuestions';
import type { InterviewQuestionsResult, InterviewDifficulty } from '../../ai/prompts/interviewQuestions';
import { downloadResumePDF } from '../../lib/pdfExport';
import { getJobFromCurrentTab } from '../../lib/currentPageJob';
import * as settingsRepo from '../../db/repositories/settings';
import { useUserCv } from '../../hooks/useUserCv';
import { useFileUpload } from '../../hooks/useFileUpload';
import SavedJobPicker from '../../components/SavedJobPicker';

type Tab = 'resume-review' | 'ats-score' | 'job-match' | 'bullet' | 'cover-letter' | 'interview';

const TABS: { id: Tab; label: string }[] = [
  { id: 'resume-review', label: 'Resume Review' },
  { id: 'ats-score', label: 'ATS Score' },
  { id: 'job-match', label: 'Job Match' },
  { id: 'bullet', label: 'Bullet Improve' },
  { id: 'cover-letter', label: 'Cover Letter' },
  { id: 'interview', label: 'Interview Prep' },
];

const CvContext = createContext({ cvText: '', cvFilename: '' });

async function loadConfig(): Promise<AIConfig | null> {
  const [provider, apiKey, tier] = await Promise.all([
    settingsRepo.get('ai.provider'),
    settingsRepo.get('ai.apiKey'),
    settingsRepo.get('ai.tier'),
  ]);
  if (!provider || !apiKey) return null;
  return {
    provider: provider as AIProvider,
    apiKey,
    tier: (tier ?? 'fast') as AITier,
  };
}

export default function AITools() {
  const [tab, setTab] = useState<Tab>('resume-review');
  const [hasConfig, setHasConfig] = useState<boolean | null>(null);
  const { cvText, cvFilename } = useUserCv();

  useEffect(() => {
    void loadConfig().then((c) => setHasConfig(c !== null));
  }, []);

  if (hasConfig === null) return <section className="page page-content"><div className="notice">Loading...</div></section>;

  if (!hasConfig) {
    return (
      <section className="page page-content">
        <div className="page-header"><h1>AI Tools</h1></div>
        <div className="panel empty-state">
          <h3>No API key configured</h3>
          <p>Go to <strong>Settings</strong> to add your OpenAI, Anthropic, or Gemini API key to unlock AI features.</p>
        </div>
      </section>
    );
  }

  return (
    <CvContext.Provider value={{ cvText, cvFilename }}>
      <section className="page page-content">
        <div className="page-header">
          <h1>AI Tools</h1>
          <p>Career tools powered by your own API key.</p>
        </div>

        <div className="tabs" style={{ marginBottom: '1.5rem' }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`tab-btn${tab === t.id ? ' active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'resume-review' && <ResumeReviewTool />}
        {tab === 'ats-score' && <ATSScoringTool />}
        {tab === 'job-match' && <JobMatchTool />}
        {tab === 'bullet' && <BulletImproveTool />}
        {tab === 'cover-letter' && <CoverLetterTool />}
        {tab === 'interview' && <InterviewPrepTool />}
      </section>
    </CvContext.Provider>
  );
}

/* ── shared helpers ── */

function ResultBox({ text }: { text: string }) {
  return (
    <div className="ai-result" style={{ marginTop: '1rem' }}>
      <ReactMarkdown>{text}</ReactMarkdown>
    </div>
  );
}

function useAI() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function run<T>(fn: (config: AIConfig) => Promise<T>, onSuccess: (result: T) => void) {
    setError('');
    setLoading(true);
    try {
      const config = await loadConfig();
      if (!config) { setError('No API key configured. Go to Settings.'); return; }
      const result = await fn(config);
      onSuccess(result);
    } catch (err) {
      if (err instanceof AICallError) {
        setError(err.aiError.message);
      } else {
        setError('An unexpected error occurred.');
      }
    } finally {
      setLoading(false);
    }
  }

  return { loading, error, run };
}

/* ── ResumeInput: upload / paste / saved CV ── */

type ResumeMode = 'upload' | 'paste' | 'saved';

function ResumeInput({ onTextChange }: { onTextChange: (text: string) => void }) {
  const { cvText, cvFilename } = useContext(CvContext);
  const [mode, setMode] = useState<ResumeMode>('upload');
  const [pasteText, setPasteText] = useState('');
  const upload = useFileUpload();

  const effectiveText =
    mode === 'saved' ? cvText :
    mode === 'paste' ? pasteText :
    upload.resumeText;

  const onTextChangeRef = useRef(onTextChange);
  useEffect(() => { onTextChangeRef.current = onTextChange; });
  useEffect(() => {
    onTextChangeRef.current(effectiveText);
  }, [effectiveText]);

  return (
    <div className="form-group">
      <label>Resume</label>
      <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.5rem' }}>
        <button
          type="button"
          className={`tab-btn${mode === 'upload' ? ' active' : ''}`}
          style={{ fontSize: '0.8rem', padding: '0.35rem 0.7rem' }}
          onClick={() => setMode('upload')}
        >
          Upload File
        </button>
        <button
          type="button"
          className={`tab-btn${mode === 'paste' ? ' active' : ''}`}
          style={{ fontSize: '0.8rem', padding: '0.35rem 0.7rem' }}
          onClick={() => setMode('paste')}
        >
          Paste Text
        </button>
        <button
          type="button"
          className={`tab-btn${mode === 'saved' ? ' active' : ''}`}
          style={{ fontSize: '0.8rem', padding: '0.35rem 0.7rem' }}
          onClick={() => setMode('saved')}
        >
          Saved CV
        </button>
      </div>

      {mode === 'upload' && (
        <>
          {upload.fileName ? (
            <div className="file-upload-zone file-upload-zone--loaded">
              <span className="file-upload-check">✓</span>
              <span className="file-upload-name">{upload.fileName}</span>
              <button
                type="button"
                className="file-upload-clear"
                onClick={upload.clear}
                aria-label="Remove file"
              >
                ✕
              </button>
            </div>
          ) : (
            <div
              {...upload.getRootProps()}
              className={`file-upload-zone${upload.isDragActive ? ' file-upload-zone--drag' : ''}`}
            >
              <input {...upload.getInputProps()} />
              <div className="file-upload-icon">📄</div>
              {upload.extracting ? (
                <p>Extracting text…</p>
              ) : (
                <>
                  <p><strong>Drop your resume here</strong>, or click to browse</p>
                  <p className="file-upload-hint">PDF, DOCX, or TXT</p>
                </>
              )}
            </div>
          )}
          {upload.extractError && (
            <div className="notice error" style={{ marginTop: '0.4rem' }}>{upload.extractError}</div>
          )}
        </>
      )}

      {mode === 'paste' && (
        <textarea
          rows={8}
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          placeholder="Paste your resume here…"
        />
      )}

      {mode === 'saved' && (
        cvFilename ? (
          <div className="file-upload-zone file-upload-zone--loaded">
            <span className="file-upload-check">✓</span>
            <span className="file-upload-name">{cvFilename}</span>
            <span className="muted" style={{ marginLeft: 'auto', fontSize: '0.75rem' }}>
              {cvText.length.toLocaleString()} chars
            </span>
          </div>
        ) : (
          <div className="panel" style={{ padding: '0.9rem', background: '#0d1a2a' }}>
            <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
              No CV saved yet. Go to <strong>Settings → My CV</strong> to upload your resume once and reuse it here.
            </p>
          </div>
        )
      )}
    </div>
  );
}

/* ── JDInput: textarea with saved-job picker and current-page button ── */

interface JDInputProps {
  value: string;
  onChange: (value: string) => void;
  onJobContext?: (role: string, company: string) => void;
  rows?: number;
  placeholder?: string;
}

function JDInput({ value, onChange, onJobContext, rows = 6, placeholder }: JDInputProps) {
  const [extracting, setExtracting] = useState(false);
  const [pickMsg, setPickMsg] = useState('');

  const handleJobSelect = (jobDescription: string, role: string, company: string) => {
    onChange(jobDescription);
    onJobContext?.(role, company);
    setPickMsg(jobDescription ? '' : 'No description stored for this job. Enter it manually or use the current page button.');
  };

  const handleCurrentPage = async () => {
    setExtracting(true);
    setPickMsg('');
    try {
      const job = await getJobFromCurrentTab();
      if (!job) {
        setPickMsg('Open a specific LinkedIn job listing to use this feature.');
        return;
      }
      onChange(job.jobDescription);
      onJobContext?.(job.role, job.company);
      if (!job.jobDescription) {
        setPickMsg('Job found but description could not be extracted. Paste it manually.');
      }
    } catch {
      setPickMsg('Could not read the current page.');
    } finally {
      setExtracting(false);
    }
  };

  return (
    <div className="form-group">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.4rem' }}>
        <label style={{ margin: 0 }}>Job description</label>
        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          <SavedJobPicker onSelect={handleJobSelect} />
          <button
            type="button"
            className="tab-btn"
            style={{ fontSize: '0.75rem', padding: '0.28rem 0.55rem' }}
            onClick={() => void handleCurrentPage()}
            disabled={extracting}
          >
            {extracting ? 'Reading…' : '⤴ Current page'}
          </button>
        </div>
      </div>
      {pickMsg && (
        <div className="notice" style={{ marginBottom: '0.4rem', fontSize: '0.8rem' }}>{pickMsg}</div>
      )}
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? 'Paste the job description here…'}
      />
    </div>
  );
}

/* ── individual tool panels ── */

function ResumeReviewTool() {
  const [resumeText, setResumeText] = useState('');
  const [jd, setJd] = useState('');
  const [reviewResult, setReviewResult] = useState('');
  const [tweaksResult, setTweaksResult] = useState<ResumeTweaksResult | null>(null);
  const { loading, error, run } = useAI();

  const submitReview = () => void run(
    (cfg) => generateText(buildResumeReviewPrompt(resumeText, jd), cfg),
    (r) => { setReviewResult(r); setTweaksResult(null); },
  );

  const submitTweaks = () => void run(
    (cfg) => generateJSON(buildResumeTweaksPrompt(resumeText, jd), resumeTweaksSchema, cfg),
    (r) => { setTweaksResult(r); setReviewResult(''); },
  );

  const canSubmit = !!resumeText.trim() && !!jd.trim();

  return (
    <div className="form-stack">
      <ResumeInput onTextChange={setResumeText} />
      <JDInput value={jd} onChange={setJd} />

      {error && <div className="notice error">{error}</div>}

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        <button className="nav-cta ghost" disabled={loading || !canSubmit} onClick={submitReview}>
          {loading ? 'Reviewing…' : 'Review Resume'}
        </button>
        <button className="nav-cta" disabled={loading || !canSubmit} onClick={submitTweaks}>
          {loading ? 'Generating…' : 'Get Tailored Tweaks'}
        </button>
      </div>

      {reviewResult && <ResultBox text={reviewResult} />}
      {tweaksResult && <ResumeTweaksDisplay tweaks={tweaksResult} />}
    </div>
  );
}

function ResumeTweaksDisplay({ tweaks }: { tweaks: ResumeTweaksResult }) {
  const downloadTxt = () => {
    const blob = new Blob([tweaks.modifiedResume], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modified-resume.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPdf = () => downloadResumePDF(tweaks.modifiedResume, 'modified-resume.pdf');

  return (
    <div style={{ marginTop: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <p className="muted" style={{ margin: 0, fontWeight: 600 }}>
          {tweaks.tweaks.length} Suggested Tweaks
        </p>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button className="nav-cta ghost small" onClick={downloadTxt}>
            Download .txt
          </button>
          <button className="nav-cta small" onClick={downloadPdf}>
            Download PDF
          </button>
        </div>
      </div>
      {tweaks.tweaks.map((tweak, i) => (
        <div key={i} className="resume-tweak-card">
          <div className="resume-tweak-header">
            <span className="resume-tweak-section">{tweak.section}</span>
            <span className="resume-tweak-reason">{tweak.reason}</span>
          </div>
          <div className="resume-tweak-body">
            <div className="resume-tweak-col resume-tweak-col--before">
              <div className="resume-tweak-col-label">Before</div>
              <p>{tweak.original}</p>
            </div>
            <div className="resume-tweak-col resume-tweak-col--after">
              <div className="resume-tweak-col-label">After</div>
              <p>{tweak.suggested}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function ATSScoringTool() {
  const [resumeText, setResumeText] = useState('');
  const [jd, setJd] = useState('');
  const [result, setResult] = useState<ATSScoreResult | null>(null);
  const { loading, error, run } = useAI();

  const canSubmit = !!resumeText.trim() && !!jd.trim();

  const submit = () => void run(
    (cfg) => generateJSON(buildATSScorePrompt(resumeText, jd), atsScoreSchema, cfg),
    setResult,
  );

  return (
    <div className="form-stack">
      <ResumeInput onTextChange={setResumeText} />
      <JDInput value={jd} onChange={setJd} />

      {error && <div className="notice error">{error}</div>}
      <button className="nav-cta" disabled={loading || !canSubmit} onClick={submit}>
        {loading ? 'Scoring…' : 'Check ATS Score'}
      </button>

      {result && <ATSScoreDisplay result={result} />}
    </div>
  );
}

function ScoreRing({ score }: { score: number }) {
  const r = 54;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - score / 100);
  const color = score >= 75 ? '#22c55e' : score >= 50 ? '#f59e0b' : '#ef4444';
  return (
    <div className="ats-score-ring">
      <svg width="130" height="130" viewBox="0 0 130 130">
        <circle cx="65" cy="65" r={r} fill="none" stroke="#1f2b3b" strokeWidth="10" />
        <circle
          cx="65" cy="65" r={r} fill="none"
          stroke={color} strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform="rotate(-90 65 65)"
        />
      </svg>
      <div className="ats-score-value" style={{ color }}>{score}<span className="ats-score-pct">%</span></div>
    </div>
  );
}

const BREAKDOWN_LABELS: Record<keyof ATSScoreResult['breakdown'], string> = {
  keywords: 'Keywords',
  skills: 'Skills',
  experience: 'Experience',
  format: 'Format',
};

function ATSScoreDisplay({ result }: { result: ATSScoreResult }) {
  return (
    <div className="ats-result" style={{ marginTop: '1rem' }}>
      <div className="ats-header">
        <ScoreRing score={result.score} />
        <div className="ats-breakdown-grid">
          {(Object.keys(result.breakdown) as (keyof ATSScoreResult['breakdown'])[]).map((key) => {
            const val = result.breakdown[key];
            const color = val >= 75 ? '#22c55e' : val >= 50 ? '#f59e0b' : '#ef4444';
            return (
              <div key={key} className="ats-breakdown-item">
                <div className="ats-breakdown-label">{BREAKDOWN_LABELS[key]}</div>
                <div className="ats-breakdown-bar">
                  <div className="ats-breakdown-fill" style={{ width: `${val}%`, background: color }} />
                </div>
                <div className="ats-breakdown-val" style={{ color }}>{val}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="ats-keywords-section">
        <div className="ats-keyword-group">
          <div className="ats-keyword-label ats-keyword-label--matched">Matched Keywords</div>
          <div className="ats-chips">
            {result.matchedKeywords.map((kw) => (
              <span key={kw} className="keyword-chip keyword-chip--matched">{kw}</span>
            ))}
          </div>
        </div>
        <div className="ats-keyword-group">
          <div className="ats-keyword-label ats-keyword-label--missing">Missing Keywords</div>
          <div className="ats-chips">
            {result.missingKeywords.map((kw) => (
              <span key={kw} className="keyword-chip keyword-chip--missing">{kw}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="ats-suggestions">
        <div className="ats-suggestions-label">How to improve</div>
        {result.suggestions.map((s, i) => (
          <div key={i} className="ats-suggestion-item">
            <span className="ats-suggestion-num">{i + 1}</span>
            <p>{s}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function JobMatchTool() {
  const [resumeText, setResumeText] = useState('');
  const [jd, setJd] = useState('');
  const [result, setResult] = useState('');
  const { loading, error, run } = useAI();

  const submit = () => void run(
    (cfg) => generateText(buildJobMatchPrompt(resumeText, jd), cfg),
    setResult,
  );

  return (
    <div className="form-stack">
      <ResumeInput onTextChange={setResumeText} />
      <JDInput value={jd} onChange={setJd} />
      {error && <div className="notice error">{error}</div>}
      <button className="nav-cta" disabled={loading || !resumeText || !jd} onClick={submit}>
        {loading ? 'Analyzing…' : 'Analyze Match'}
      </button>
      {result && <ResultBox text={result} />}
    </div>
  );
}

function BulletImproveTool() {
  const [bullet, setBullet] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const { loading, error, run } = useAI();

  const submit = () => void run(
    (cfg) => generateJSON(buildBulletImprovePrompt(bullet), bulletImproveSchema, cfg),
    (r) => setSuggestions(r.suggestions),
  );

  return (
    <div className="form-stack">
      <div className="form-group">
        <label>Resume bullet point</label>
        <input
          type="text"
          value={bullet}
          onChange={(e) => setBullet(e.target.value)}
          placeholder='e.g. "Worked on backend systems"'
        />
      </div>
      {error && <div className="notice error">{error}</div>}
      <button className="nav-cta" disabled={loading || !bullet.trim()} onClick={submit}>
        {loading ? 'Improving…' : 'Improve Bullet'}
      </button>
      {suggestions.length > 0 && (
        <div className="panel" style={{ marginTop: '1rem' }}>
          <p className="muted" style={{ marginBottom: '0.75rem', fontWeight: 600 }}>3 Improved Versions</p>
          {suggestions.map((s, i) => (
            <div key={i} className="note-card" style={{ marginBottom: '0.75rem' }}>
              <p style={{ margin: 0 }}><strong style={{ color: '#6ea8fe' }}>{i + 1}.</strong> {s}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CoverLetterTool() {
  const { cvText } = useContext(CvContext);
  const [jd, setJd] = useState('');
  const [profile, setProfile] = useState('');
  const [result, setResult] = useState('');
  const { loading, error, run } = useAI();

  const submit = () => void run(
    (cfg) => generateText(buildCoverLetterPrompt(jd, profile), cfg),
    setResult,
  );

  return (
    <div className="form-stack">
      <JDInput value={jd} onChange={setJd} />

      <div className="form-group">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
          <label style={{ margin: 0 }}>Your profile / experience summary</label>
          {cvText && (
            <button
              type="button"
              className="tab-btn"
              style={{ fontSize: '0.75rem', padding: '0.28rem 0.55rem' }}
              onClick={() => setProfile(cvText)}
            >
              Use saved CV
            </button>
          )}
        </div>
        <textarea
          rows={6}
          value={profile}
          onChange={(e) => setProfile(e.target.value)}
          placeholder="Brief summary of your background, skills, and relevant experience…"
        />
      </div>

      {error && <div className="notice error">{error}</div>}
      <button className="nav-cta" disabled={loading || !jd || !profile} onClick={submit}>
        {loading ? 'Writing…' : 'Generate Cover Letter'}
      </button>
      {result && <ResultBox text={result} />}
    </div>
  );
}

const DIFFICULTY_OPTIONS: { value: InterviewDifficulty; label: string; desc: string }[] = [
  { value: 'easy', label: 'Easy', desc: 'Entry-level · Fundamentals' },
  { value: 'medium', label: 'Medium', desc: 'Mid-level · Real scenarios' },
  { value: 'hard', label: 'Hard', desc: 'Senior · Deep expertise' },
];

function InterviewPrepTool() {
  const [role, setRole] = useState('');
  const [jd, setJd] = useState('');
  const [difficulty, setDifficulty] = useState<InterviewDifficulty>('medium');
  const [autoContext, setAutoContext] = useState<{ role: string; company: string } | null>(null);
  const [questions, setQuestions] = useState<InterviewQuestionsResult | null>(null);
  const [category, setCategory] = useState<'technical' | 'behavioral'>('technical');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const { loading, error, run } = useAI();

  const handleJobContext = (jobRole: string, company: string) => {
    setRole(jobRole);
    setAutoContext({ role: jobRole, company });
  };

  const submit = () => void run(
    (cfg) => generateJSON(buildInterviewQuestionsPrompt(role, jd, difficulty), interviewQuestionsSchema, cfg),
    (q) => {
      setQuestions(q);
      setCurrentIndex(0);
      setCategory('technical');
      setRevealed(new Set());
    },
  );

  const switchCategory = (cat: 'technical' | 'behavioral') => {
    setCategory(cat);
    setCurrentIndex(0);
  };

  const list = questions ? questions[category] : [];
  const total = list.length;
  const current = list[currentIndex];
  const answerKey = `${category[0]}-${currentIndex}`;
  const isRevealed = revealed.has(answerKey);

  const toggleReveal = () => {
    setRevealed((prev) => {
      const next = new Set(prev);
      if (next.has(answerKey)) next.delete(answerKey);
      else next.add(answerKey);
      return next;
    });
  };

  const goTo = (i: number) => setCurrentIndex(i);

  return (
    <div className="form-stack">
      <div className="form-group">
        <label>Role title</label>
        <input
          type="text"
          value={role}
          onChange={(e) => { setRole(e.target.value); setAutoContext(null); }}
          placeholder='e.g. "Senior Software Engineer"'
        />
      </div>

      <JDInput value={jd} onChange={setJd} onJobContext={handleJobContext} rows={5} />

      {autoContext && (
        <div className="notice" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Ready to prep for <strong>{autoContext.role}</strong> at <strong>{autoContext.company}</strong></span>
          <button
            type="button"
            onClick={() => setAutoContext(null)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: '0 0.2rem', fontSize: '1rem' }}
            aria-label="Dismiss"
          >
            ✕
          </button>
        </div>
      )}

      <div className="form-group">
        <label>Difficulty level</label>
        <div className="difficulty-select">
          {DIFFICULTY_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`difficulty-btn difficulty-btn--${opt.value}${difficulty === opt.value ? ' difficulty-btn--active' : ''}`}
              onClick={() => setDifficulty(opt.value)}
            >
              <span className="difficulty-btn-label">{opt.label}</span>
              <span className="difficulty-btn-desc">{opt.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {error && <div className="notice error">{error}</div>}
      <button className="nav-cta" disabled={loading || !role || !jd} onClick={submit}>
        {loading ? 'Generating…' : 'Generate Questions'}
      </button>

      {questions && current && (
        <div className="interview-results">
          <div className="interview-cat-tabs">
            <button
              type="button"
              className={`interview-cat-btn${category === 'technical' ? ' interview-cat-btn--active interview-cat-btn--tech' : ''}`}
              onClick={() => switchCategory('technical')}
            >
              Technical
            </button>
            <button
              type="button"
              className={`interview-cat-btn${category === 'behavioral' ? ' interview-cat-btn--active interview-cat-btn--beh' : ''}`}
              onClick={() => switchCategory('behavioral')}
            >
              Behavioral
            </button>
            <span className="interview-difficulty-tag interview-difficulty-tag--{difficulty}">
              {difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}
            </span>
          </div>

          <div className="interview-qa-card">
            <div className="interview-qa-header">
              <div className={`interview-q-num interview-q-num--${category === 'technical' ? 'tech' : 'beh'}`}>
                {currentIndex + 1}
              </div>
              <p className="interview-q-text">{current.question}</p>
            </div>

            <div className="interview-qa-actions">
              <button
                type="button"
                className={`nav-cta small${isRevealed ? '' : ' ghost'}`}
                onClick={toggleReveal}
              >
                {isRevealed ? 'Hide Answer' : 'Show Answer'}
              </button>
            </div>

            {isRevealed && (
              <div className="interview-answer-reveal">
                <div className="interview-answer-label">Model Answer</div>
                <p>{current.answer}</p>
              </div>
            )}
          </div>

          <div className="interview-nav">
            <button
              type="button"
              className="nav-cta ghost small"
              disabled={currentIndex === 0}
              onClick={() => goTo(currentIndex - 1)}
            >
              ← Prev
            </button>

            <div className="interview-dots">
              {list.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  className={`interview-dot${i === currentIndex ? ' interview-dot--active' : ''}${revealed.has(`${category[0]}-${i}`) ? ' interview-dot--done' : ''}`}
                  onClick={() => goTo(i)}
                  aria-label={`Question ${i + 1}`}
                />
              ))}
            </div>

            <button
              type="button"
              className="nav-cta ghost small"
              disabled={currentIndex === total - 1}
              onClick={() => goTo(currentIndex + 1)}
            >
              Next →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
