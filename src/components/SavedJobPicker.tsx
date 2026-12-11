import { useState, useEffect } from 'react';
import * as applicationsRepo from '../db/repositories/applications';
import type { Application } from '../db/schema';

interface Props {
  onSelect: (jobDescription: string, role: string, company: string) => void;
}

export default function SavedJobPicker({ onSelect }: Props) {
  const [apps, setApps] = useState<Application[]>([]);
  const [value, setValue] = useState('');

  useEffect(() => {
    void applicationsRepo.getAll().then(setApps);
  }, []);

  if (apps.length === 0) return null;

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = Number(e.target.value);
    if (!id) return;
    const app = apps.find((a) => a.id === id);
    if (!app) return;
    onSelect(app.jobDescription ?? '', app.role, app.company);
    setValue('');
  };

  return (
    <select
      value={value}
      onChange={handleChange}
      style={{
        fontSize: '0.78rem',
        padding: '0.28rem 0.5rem',
        borderRadius: 6,
        border: '1px solid #2a3a52',
        background: '#0f1c2e',
        color: '#c8d8e8',
        cursor: 'pointer',
        maxWidth: 220,
      }}
    >
      <option value="">Saved jobs…</option>
      {apps.map((app) => (
        <option key={app.id} value={app.id}>
          {app.company} — {app.role}
        </option>
      ))}
    </select>
  );
}
