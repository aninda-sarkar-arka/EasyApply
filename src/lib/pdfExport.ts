import { jsPDF } from 'jspdf';

const PAGE_WIDTH_PT = 612;   // US Letter
const PAGE_HEIGHT_PT = 792;
const MARGIN = 50;
const TEXT_WIDTH = PAGE_WIDTH_PT - MARGIN * 2;

function isHeading(line: string): boolean {
  const t = line.trim();
  if (!t || t.length < 2 || t.length > 60) return false;
  // All-caps line or ends with a colon and has no lowercase letters
  return t === t.toUpperCase() && /[A-Z]/.test(t);
}

/** Download the resume text as a formatted PDF. */
export function downloadResumePDF(resumeText: string, filename = 'resume.pdf') {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  let y = MARGIN;

  const lines = resumeText.split('\n');

  for (const raw of lines) {
    const trimmed = raw.trim();

    if (isHeading(trimmed)) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
    } else if (trimmed.startsWith('•') || trimmed.startsWith('-') || trimmed.startsWith('*')) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
    } else if (trimmed === '') {
      y += 6; // blank line = small gap
      continue;
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
    }

    const wrapped: string[] = doc.splitTextToSize(raw, TEXT_WIDTH) as string[];
    const blockHeight = wrapped.length * 14;

    if (y + blockHeight > PAGE_HEIGHT_PT - MARGIN) {
      doc.addPage();
      y = MARGIN;
    }

    doc.text(wrapped, MARGIN, y);
    y += blockHeight;

    if (isHeading(trimmed)) y += 4; // extra space after section headings
  }

  doc.save(filename);
}
