import { useState, useEffect, useCallback } from 'react';
import { exportToJson, importFromJson } from '../../lib/export';
import { validateKey } from '../../ai/index';
import type { AIProvider, AITier } from '../../ai/types';
import * as settingsRepo from '../../db/repositories/settings';
import * as userProfileRepo from '../../db/repositories/userProfile';
import type { UserProfile, EducationEntry, ExperienceEntry } from '../../db/schema';
import { useUserCv } from '../../hooks/useUserCv';
import { useFileUpload } from '../../hooks/useFileUpload';

const PROVIDERS: { value: AIProvider; label: string }[] = [
  { value: 'openai', label: 'OpenAI (GPT-4o)' },
  { value: 'anthropic', label: 'Anthropic (Claude)' },
  { value: 'gemini', label: 'Google Gemini' },
];

const TIERS: { value: AITier; label: string; description: string }[] = [
  { value: 'fast', label: 'Fast', description: 'Faster and cheaper. Recommended for most tasks.' },
  { value: 'smart', label: 'Smart', description: 'Most capable model. Better for complex analysis.' },
];

interface ImportResult {
  ok: boolean;
  message: string;
}

function emptyEdu(): EducationEntry {
  return { institution: '', degree: '', field: '', startYear: '', endYear: '' };
}
function emptyExp(): ExperienceEntry {
  return { company: '', title: '', startDate: '', endDate: '', current: false, description: '' };
}

function ProfileEditor() {
  const [profile, setProfile] = useState<Omit<UserProfile, 'key'>>(userProfileRepo.emptyProfile());
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    void userProfileRepo.get().then((p) => {
      if (p) setProfile(p);
      setLoaded(true);
    });
  }, []);

  const set = useCallback(<K extends keyof typeof profile>(key: K, value: typeof profile[K]) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setResult(null);
    try {
      await userProfileRepo.save(profile);
      setResult({ ok: true, message: 'Profile saved. AI form-fill will use it on job applications.' });
    } catch {
      setResult({ ok: false, message: 'Failed to save profile.' });
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    if (!window.confirm('Delete your saved profile? This cannot be undone.')) return;
    await userProfileRepo.clear();
    setProfile(userProfileRepo.emptyProfile());
    setResult({ ok: true, message: 'Profile cleared.' });
  };

  const addEdu = () => set('education', [...profile.education, emptyEdu()]);
  const removeEdu = (i: number) => set('education', profile.education.filter((_, idx) => idx !== i));
  const updateEdu = (i: number, field: keyof EducationEntry, value: string) => {
    const updated = profile.education.map((e, idx) => idx === i ? { ...e, [field]: value } : e);
    set('education', updated);
  };

  const addExp = () => set('experience', [...profile.experience, emptyExp()]);
  const removeExp = (i: number) => set('experience', profile.experience.filter((_, idx) => idx !== i));
  const updateExp = (i: number, field: keyof ExperienceEntry, value: string | boolean) => {
    const updated = profile.experience.map((e, idx) => idx === i ? { ...e, [field]: value } : e);
    set('experience', updated);
  };

  if (!loaded) return null;

  return (
    <section className="panel" style={{ marginBottom: '1.5rem' }}>
      <div className="panel-title">
        <h2>My Profile</h2>
      </div>
      <p className="muted" style={{ marginBottom: '1.25rem' }}>
        Save your contact details once. The extension uses them to auto-fill job application forms on LinkedIn Easy Apply, Greenhouse, and Lever.
      </p>

      <div className="form-stack">
        {/* Personal info */}
        <div className="form-row">
          <div className="form-group">
            <label>First name</label>
            <input value={profile.firstName} onChange={(e) => set('firstName', e.target.value)} placeholder="Jane" />
          </div>
          <div className="form-group">
            <label>Last name</label>
            <input value={profile.lastName} onChange={(e) => set('lastName', e.target.value)} placeholder="Smith" />
          </div>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>Email</label>
            <input type="email" value={profile.email} onChange={(e) => set('email', e.target.value)} placeholder="jane@example.com" />
          </div>
          <div className="form-group">
            <label>Phone</label>
            <input type="tel" value={profile.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+1 555 000 0000" />
          </div>
        </div>

        {/* Location */}
        <div className="form-group">
          <label>Street address</label>
          <input value={profile.address} onChange={(e) => set('address', e.target.value)} placeholder="123 Main St" />
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>City</label>
            <input value={profile.city} onChange={(e) => set('city', e.target.value)} placeholder="San Francisco" />
          </div>
          <div className="form-group">
            <label>Country</label>
            <input value={profile.country} onChange={(e) => set('country', e.target.value)} placeholder="United States" />
          </div>
        </div>

        {/* Links */}
        <div className="form-row">
          <div className="form-group">
            <label>LinkedIn URL</label>
            <input value={profile.linkedinUrl} onChange={(e) => set('linkedinUrl', e.target.value)} placeholder="https://linkedin.com/in/jane" />
          </div>
          <div className="form-group">
            <label>GitHub</label>
            <input value={profile.github} onChange={(e) => set('github', e.target.value)} placeholder="https://github.com/jane" />
          </div>
        </div>
        <div className="form-group">
          <label>Personal website / portfolio</label>
          <input value={profile.website} onChange={(e) => set('website', e.target.value)} placeholder="https://jane.dev" />
        </div>

        {/* Summary */}
        <div className="form-group">
          <label>Summary / cover letter boilerplate</label>
          <textarea
            rows={4}
            value={profile.summary}
            onChange={(e) => set('summary', e.target.value)}
            placeholder="A short professional summary used to pre-fill cover letter and summary fields…"
          />
        </div>

        {/* Skills */}
        <div className="form-group">
          <label>Skills <span className="muted" style={{ fontWeight: 400 }}>(comma-separated)</span></label>
          <input
            value={profile.skills.join(', ')}
            onChange={(e) => set('skills', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))}
            placeholder="TypeScript, React, Node.js, SQL"
          />
        </div>

        {/* Education */}
        <div>
          <div className="list-card-header" style={{ marginBottom: '0.5rem' }}>
            <label style={{ color: '#b1c9e8', fontSize: '0.88rem', fontWeight: 500 }}>Education</label>
            <button className="copy-btn" onClick={addEdu}>+ Add</button>
          </div>
          {profile.education.map((edu, i) => (
            <div key={i} className="panel" style={{ marginBottom: '0.75rem', padding: '0.9rem 1rem' }}>
              <div className="form-row">
                <div className="form-group">
                  <label>Institution</label>
                  <input value={edu.institution} onChange={(e) => updateEdu(i, 'institution', e.target.value)} placeholder="Stanford University" />
                </div>
                <div className="form-group">
                  <label>Degree</label>
                  <input value={edu.degree} onChange={(e) => updateEdu(i, 'degree', e.target.value)} placeholder="B.S." />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Field of study</label>
                  <input value={edu.field} onChange={(e) => updateEdu(i, 'field', e.target.value)} placeholder="Computer Science" />
                </div>
                <div className="form-group">
                  <label>Years</label>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input value={edu.startYear} onChange={(e) => updateEdu(i, 'startYear', e.target.value)} placeholder="2016" style={{ flex: 1 }} />
                    <span className="muted">–</span>
                    <input value={edu.endYear} onChange={(e) => updateEdu(i, 'endYear', e.target.value)} placeholder="2020" style={{ flex: 1 }} />
                  </div>
                </div>
              </div>
              <button className="remove-btn" onClick={() => removeEdu(i)}>Remove</button>
            </div>
          ))}
          {profile.education.length === 0 && (
            <p className="muted" style={{ fontSize: '0.82rem', margin: '0 0 0.5rem' }}>No education entries yet.</p>
          )}
        </div>

        {/* Experience */}
        <div>
          <div className="list-card-header" style={{ marginBottom: '0.5rem' }}>
            <label style={{ color: '#b1c9e8', fontSize: '0.88rem', fontWeight: 500 }}>Experience</label>
            <button className="copy-btn" onClick={addExp}>+ Add</button>
          </div>
          {profile.experience.map((exp, i) => (
            <div key={i} className="panel" style={{ marginBottom: '0.75rem', padding: '0.9rem 1rem' }}>
              <div className="form-row">
                <div className="form-group">
                  <label>Company</label>
                  <input value={exp.company} onChange={(e) => updateExp(i, 'company', e.target.value)} placeholder="Acme Corp" />
                </div>
                <div className="form-group">
                  <label>Title</label>
                  <input value={exp.title} onChange={(e) => updateExp(i, 'title', e.target.value)} placeholder="Software Engineer" />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Start date</label>
                  <input value={exp.startDate} onChange={(e) => updateExp(i, 'startDate', e.target.value)} placeholder="Jan 2021" />
                </div>
                <div className="form-group">
                  <label>End date</label>
                  <input
                    value={exp.endDate}
                    disabled={exp.current}
                    onChange={(e) => updateExp(i, 'endDate', e.target.value)}
                    placeholder="Dec 2023"
                  />
                </div>
              </div>
              <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  id={`exp-current-${i}`}
                  checked={exp.current}
                  onChange={(e) => updateExp(i, 'current', e.target.checked)}
                  style={{ width: 'auto' }}
                />
                <label htmlFor={`exp-current-${i}`} style={{ marginBottom: 0 }}>Currently working here</label>
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea
                  rows={3}
                  value={exp.description}
                  onChange={(e) => updateExp(i, 'description', e.target.value)}
                  placeholder="Key responsibilities and achievements…"
                />
              </div>
              <button className="remove-btn" onClick={() => removeExp(i)}>Remove</button>
            </div>
          ))}
          {profile.experience.length === 0 && (
            <p className="muted" style={{ fontSize: '0.82rem', margin: '0 0 0.5rem' }}>No experience entries yet.</p>
          )}
        </div>

        {result && (
          <div className={`notice${result.ok ? '' : ' error'}`}>{result.message}</div>
        )}

        <div className="row-actions">
          <button className="nav-cta" onClick={() => void handleSave()} disabled={saving}>
            {saving ? 'Saving…' : 'Save Profile'}
          </button>
          <button className="nav-cta ghost nav-cta--danger" onClick={() => void handleClear()} style={{ color: '#ffb2b2', borderColor: '#5a2b2b' }}>
            Clear Profile
          </button>
        </div>
      </div>
    </section>
  );
}

export default function Settings() {
  const [importing, setImporting] = useState(false);
  const [dataResult, setDataResult] = useState<ImportResult | null>(null);

  const [provider, setProvider] = useState<AIProvider>('openai');

  const { cvText, cvFilename, saveCv, clearCv } = useUserCv();
  const cvUpload = useFileUpload();
  const [cvInputMode, setCvInputMode] = useState<'upload' | 'paste'>('upload');
  const [cvPasteText, setCvPasteText] = useState('');
  const [cvSaving, setCvSaving] = useState(false);
  const [cvResult, setCvResult] = useState<ImportResult | null>(null);

  const handleSaveCv = async () => {
    const text = cvInputMode === 'paste' ? cvPasteText.trim() : cvUpload.resumeText.trim();
    const name = cvInputMode === 'paste' ? 'pasted-cv.txt' : (cvUpload.fileName || 'resume.txt');
    if (!text) return;
    setCvSaving(true);
    setCvResult(null);
    try {
      await saveCv(text, name);
      setCvResult({ ok: true, message: 'CV saved. AI tools will use it automatically.' });
      cvUpload.clear();
      setCvPasteText('');
    } catch {
      setCvResult({ ok: false, message: 'Failed to save CV.' });
    } finally {
      setCvSaving(false);
    }
  };

  const handleClearCv = async () => {
    await clearCv();
    setCvResult(null);
  };
  const [apiKey, setApiKey] = useState('');
  const [tier, setTier] = useState<AITier>('fast');
  const [keyVisible, setKeyVisible] = useState(false);
  const [testing, setTesting] = useState(false);
  const [keyResult, setKeyResult] = useState<ImportResult | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      const [p, k, t] = await Promise.all([
        settingsRepo.get('ai.provider'),
        settingsRepo.get('ai.apiKey'),
        settingsRepo.get('ai.tier'),
      ]);
      if (p) setProvider(p as AIProvider);
      if (k) setApiKey(k);
      if (t) setTier(t as AITier);
    })();
  }, []);

  const saveAISettings = async () => {
    setSaving(true);
    setKeyResult(null);
    try {
      await Promise.all([
        settingsRepo.set('ai.provider', provider),
        settingsRepo.set('ai.apiKey', apiKey),
        settingsRepo.set('ai.tier', tier),
      ]);
      setKeyResult({ ok: true, message: 'Settings saved.' });
    } catch {
      setKeyResult({ ok: false, message: 'Failed to save settings.' });
    } finally {
      setSaving(false);
    }
  };

  const testKey = async () => {
    if (!apiKey.trim()) {
      setKeyResult({ ok: false, message: 'Enter an API key first.' });
      return;
    }
    setTesting(true);
    setKeyResult(null);
    try {
      const valid = await validateKey(provider, apiKey.trim());
      setKeyResult(valid
        ? { ok: true, message: `${provider} key is valid.` }
        : { ok: false, message: `${provider} key was rejected. Check the key and try again.` });
    } catch {
      setKeyResult({ ok: false, message: 'Could not reach the AI provider. Check your connection.' });
    } finally {
      setTesting(false);
    }
  };

  const handleExport = async () => {
    try {
      await exportToJson();
      setDataResult({ ok: true, message: 'Export downloaded successfully.' });
    } catch {
      setDataResult({ ok: false, message: 'Export failed. Please try again.' });
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!window.confirm('This will replace ALL existing applications, resumes, and settings with the data from the file. This cannot be undone. Continue?')) {
      e.target.value = '';
      return;
    }
    setImporting(true);
    setDataResult(null);
    try {
      const { applicationsImported, resumesImported, errors } = await importFromJson(file);
      setDataResult(errors.length > 0
        ? { ok: false, message: `Imported with errors: ${errors.join('; ')}` }
        : { ok: true, message: `Import complete: ${applicationsImported} application${applicationsImported !== 1 ? 's' : ''} and ${resumesImported} resume${resumesImported !== 1 ? 's' : ''} restored.` });
    } catch (err) {
      setDataResult({ ok: false, message: err instanceof Error ? err.message : 'Import failed.' });
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  return (
    <section className="page page-content">
      <div className="page-header">
        <h1>Settings</h1>
        <p>Configure AI tools and manage your data.</p>
      </div>

      {/* AI settings */}
      <section className="panel" style={{ marginBottom: '1.5rem' }}>
        <div className="panel-title">
          <h2>AI Tools</h2>
        </div>
        <p className="muted" style={{ marginBottom: '1.25rem' }}>
          EasyApply uses your own API key. Your key and data never leave this device (except calls you make to the chosen provider). Leave blank to use the app without AI features.
        </p>

        <div className="form-stack">
          <div className="form-row">
            <div className="form-group">
              <label>Provider</label>
              <select value={provider} onChange={(e) => setProvider(e.target.value as AIProvider)}>
                {PROVIDERS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Model tier</label>
              <select value={tier} onChange={(e) => setTier(e.target.value as AITier)}>
                {TIERS.map((t) => (
                  <option key={t.value} value={t.value}>{t.label} — {t.description}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>API Key</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type={keyVisible ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={`Paste your ${provider} API key here`}
                style={{ flex: 1 }}
                autoComplete="off"
              />
              <button
                type="button"
                className="copy-btn"
                onClick={() => setKeyVisible(!keyVisible)}
              >
                {keyVisible ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {keyResult && (
            <div className={`notice${keyResult.ok ? '' : ' error'}`}>{keyResult.message}</div>
          )}

          <div className="row-actions">
            <button className="nav-cta ghost" onClick={testKey} disabled={testing}>
              {testing ? 'Testing...' : 'Test Key'}
            </button>
            <button className="nav-cta" onClick={saveAISettings} disabled={saving}>
              {saving ? 'Saving...' : 'Save AI Settings'}
            </button>
          </div>
        </div>
      </section>

      {/* My CV */}
      <section className="panel" style={{ marginBottom: '1.5rem' }}>
        <div className="panel-title">
          <h2>My CV</h2>
        </div>
        <p className="muted" style={{ marginBottom: '1.25rem' }}>
          Save your resume once. Every AI tool will offer to use it automatically, so you never have to re-upload.
        </p>

        {cvFilename && (
          <div className="file-upload-zone file-upload-zone--loaded" style={{ marginBottom: '1rem' }}>
            <span className="file-upload-check">✓</span>
            <span className="file-upload-name">{cvFilename}</span>
            <span className="muted" style={{ marginLeft: '0.5rem', fontSize: '0.75rem' }}>
              {cvText.length.toLocaleString()} chars
            </span>
            <button
              type="button"
              className="file-upload-clear"
              onClick={() => void handleClearCv()}
              aria-label="Remove saved CV"
            >
              ✕
            </button>
          </div>
        )}

        <div className="form-stack">
          <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.5rem' }}>
            <button
              type="button"
              className={`tab-btn${cvInputMode === 'upload' ? ' active' : ''}`}
              style={{ fontSize: '0.8rem', padding: '0.35rem 0.7rem' }}
              onClick={() => setCvInputMode('upload')}
            >
              Upload File
            </button>
            <button
              type="button"
              className={`tab-btn${cvInputMode === 'paste' ? ' active' : ''}`}
              style={{ fontSize: '0.8rem', padding: '0.35rem 0.7rem' }}
              onClick={() => setCvInputMode('paste')}
            >
              Paste Text
            </button>
          </div>

          {cvInputMode === 'upload' ? (
            <>
              {cvUpload.fileName ? (
                <div className="file-upload-zone file-upload-zone--loaded">
                  <span className="file-upload-check">✓</span>
                  <span className="file-upload-name">{cvUpload.fileName}</span>
                  <button
                    type="button"
                    className="file-upload-clear"
                    onClick={cvUpload.clear}
                    aria-label="Remove file"
                  >
                    ✕
                  </button>
                </div>
              ) : (
                <div
                  {...cvUpload.getRootProps()}
                  className={`file-upload-zone${cvUpload.isDragActive ? ' file-upload-zone--drag' : ''}`}
                >
                  <input {...cvUpload.getInputProps()} />
                  <div className="file-upload-icon">📄</div>
                  {cvUpload.extracting ? (
                    <p>Extracting text…</p>
                  ) : (
                    <>
                      <p><strong>Drop your resume here</strong>, or click to browse</p>
                      <p className="file-upload-hint">PDF, DOCX, or TXT</p>
                    </>
                  )}
                </div>
              )}
              {cvUpload.extractError && (
                <div className="notice error" style={{ marginTop: '0.4rem' }}>{cvUpload.extractError}</div>
              )}
            </>
          ) : (
            <textarea
              rows={8}
              value={cvPasteText}
              onChange={(e) => setCvPasteText(e.target.value)}
              placeholder="Paste your resume text here…"
            />
          )}

          {cvResult && (
            <div className={`notice${cvResult.ok ? '' : ' error'}`}>{cvResult.message}</div>
          )}

          <div className="row-actions">
            <button
              className="nav-cta"
              disabled={cvSaving || (cvInputMode === 'upload' ? !cvUpload.resumeText : !cvPasteText.trim())}
              onClick={() => void handleSaveCv()}
            >
              {cvSaving ? 'Saving…' : cvFilename ? 'Update CV' : 'Save CV'}
            </button>
          </div>
        </div>
      </section>

      {/* My Profile */}
      <ProfileEditor />

      {/* Data backup */}
      <section className="panel">
        <div className="panel-title">
          <h2>Data backup and restore</h2>
        </div>
        <p className="muted" style={{ marginBottom: '1.25rem' }}>
          All your data is stored locally in this browser. Export regularly as a backup, or import to restore on a new device.
        </p>

        {dataResult && (
          <div className={`notice${dataResult.ok ? '' : ' error'}`} style={{ marginBottom: '1rem' }}>
            {dataResult.message}
          </div>
        )}

        <div className="row-actions">
          <button className="nav-cta" onClick={handleExport}>Export to JSON</button>
          <label className={`nav-cta ghost${importing ? ' disabled' : ''}`} style={{ cursor: importing ? 'not-allowed' : 'pointer' }}>
            {importing ? 'Importing...' : 'Import from JSON'}
            <input type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleImport} disabled={importing} />
          </label>
        </div>
      </section>
    </section>
  );
}
