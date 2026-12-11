import { useState, useEffect } from 'react';
import * as settingsRepo from '../db/repositories/settings';

export interface UserCvState {
  cvText: string;
  cvFilename: string;
  loading: boolean;
  saveCv: (text: string, filename: string) => Promise<void>;
  clearCv: () => Promise<void>;
}

export function useUserCv(): UserCvState {
  const [cvText, setCvText] = useState('');
  const [cvFilename, setCvFilename] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      const [text, name] = await Promise.all([
        settingsRepo.get('user.cv.text'),
        settingsRepo.get('user.cv.filename'),
      ]);
      setCvText(text ?? '');
      setCvFilename(name ?? '');
      setLoading(false);
    })();
  }, []);

  const saveCv = async (text: string, filename: string) => {
    await Promise.all([
      settingsRepo.set('user.cv.text', text),
      settingsRepo.set('user.cv.filename', filename),
    ]);
    setCvText(text);
    setCvFilename(filename);
  };

  const clearCv = async () => {
    await Promise.all([
      settingsRepo.remove('user.cv.text'),
      settingsRepo.remove('user.cv.filename'),
    ]);
    setCvText('');
    setCvFilename('');
  };

  return { cvText, cvFilename, loading, saveCv, clearCv };
}
