import type { UserProfile } from '../../db/schema';

export type FillableElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

type ScalarProfileKey = keyof Omit<UserProfile, 'key' | 'skills' | 'education' | 'experience'>;

/** Keyword lists for each fillable profile field. Order matters: more specific first. */
const FIELD_KEYWORDS: Record<ScalarProfileKey, string[]> = {
  firstName:  ['first name', 'given name', 'forename', 'fname', 'first'],
  lastName:   ['last name', 'family name', 'surname', 'lname', 'last'],
  email:      ['email', 'e-mail'],
  phone:      ['phone', 'telephone', 'mobile', 'cell', 'contact number'],
  address:    ['street address', 'address line', 'street', 'address'],
  city:       ['city', 'suburb', 'town', 'locality'],
  country:    ['country'],
  linkedinUrl:['linkedin'],
  website:    ['website', 'personal site', 'portfolio', 'personal url'],
  github:     ['github'],
  summary:    ['summary', 'cover letter', 'tell us about yourself', 'about you', 'bio', 'introduction', 'additional information'],
};

/** Extract the best human-readable label for a form element. */
export function getFieldLabel(el: FillableElement): string {
  // 1. aria-label attribute
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel) return ariaLabel.toLowerCase().trim();

  // 2. aria-labelledby (find the referenced element's text)
  const labelledById = el.getAttribute('aria-labelledby');
  if (labelledById) {
    // May be space-separated list of IDs
    const text = labelledById.split(' ')
      .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
      .filter(Boolean)
      .join(' ');
    if (text) return text.toLowerCase();
  }

  // 3. Associated <label for="id"> — iterate to avoid CSS.escape dependency
  if (el.id) {
    const label = Array.from(document.querySelectorAll<HTMLLabelElement>('label[for]'))
      .find((l) => l.htmlFor === el.id);
    if (label?.textContent) return label.textContent.toLowerCase().trim();
  }

  // 4. Closest ancestor label
  const parentLabel = el.closest('label');
  if (parentLabel) {
    // Clone and remove the input from clone so we just get text
    const clone = parentLabel.cloneNode(true) as HTMLElement;
    clone.querySelector('input, textarea, select')?.remove();
    const text = clone.textContent?.trim();
    if (text) return text.toLowerCase();
  }

  // 5. placeholder
  const placeholder = el.getAttribute('placeholder');
  if (placeholder) return placeholder.toLowerCase().trim();

  // 6. name attribute (convert snake/kebab to spaces)
  const name = el.getAttribute('name');
  if (name) return name.toLowerCase().replace(/[_-]/g, ' ');

  return '';
}

/**
 * Returns the profile value that best matches a given form element.
 * Returns undefined when no match is found or the matched field is empty.
 */
export function matchField(el: FillableElement, profile: UserProfile): string | undefined {
  const label = getFieldLabel(el);
  if (!label) return undefined;

  for (const [field, keywords] of Object.entries(FIELD_KEYWORDS) as [ScalarProfileKey, string[]][]) {
    if (keywords.some((kw) => label.includes(kw))) {
      const value = profile[field];
      return typeof value === 'string' && value.trim() ? value.trim() : undefined;
    }
  }

  return undefined;
}

/**
 * Collect all visible, non-disabled fillable elements within a container.
 * Hidden inputs and file inputs are excluded.
 */
export function getFillableFields(container: Element): FillableElement[] {
  const all = Array.from(
    container.querySelectorAll<FillableElement>('input, textarea, select'),
  );
  return all.filter((el) => {
    if (el instanceof HTMLInputElement) {
      const t = el.type;
      if (t === 'hidden' || t === 'file' || t === 'submit' || t === 'button' || t === 'reset') return false;
    }
    if (el.disabled) return false;
    // Skip aria-hidden containers
    if (el.closest('[aria-hidden="true"]')) return false;
    return true;
  });
}
