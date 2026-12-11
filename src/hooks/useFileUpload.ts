import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { extractTextFromFile } from '../lib/fileExtract';

export interface FileUploadState {
  resumeText: string;
  setResumeText: (t: string) => void;
  fileName: string;
  extracting: boolean;
  extractError: string;
  clear: () => void;
  getRootProps: ReturnType<typeof useDropzone>['getRootProps'];
  getInputProps: ReturnType<typeof useDropzone>['getInputProps'];
  isDragActive: boolean;
}

export function useFileUpload(): FileUploadState {
  const [resumeText, setResumeText] = useState('');
  const [fileName, setFileName] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState('');

  const onDrop = useCallback(async (accepted: File[]) => {
    const file = accepted[0];
    if (!file) return;
    setFileName(file.name);
    setExtractError('');
    setExtracting(true);
    try {
      const text = await extractTextFromFile(file);
      setResumeText(text.trim());
    } catch {
      setExtractError('Could not read this file. Try a different PDF or paste the text instead.');
      setFileName('');
    } finally {
      setExtracting(false);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (files) => void onDrop(files),
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'text/plain': ['.txt'],
    },
    multiple: false,
  });

  const clear = () => {
    setResumeText('');
    setFileName('');
    setExtractError('');
  };

  return { resumeText, setResumeText, fileName, extracting, extractError, clear, getRootProps, getInputProps, isDragActive };
}
