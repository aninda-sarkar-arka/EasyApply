import { describe, it, expect, beforeEach } from 'vitest';
import { getFieldLabel, matchField, getFillableFields } from '../../../src/scrapers/formFill/fieldMatcher';
import type { UserProfile } from '../../../src/db/schema';

// Vitest runs with environment: 'jsdom', so global document is available.
function setBody(html: string) {
  document.body.innerHTML = html;
}

const baseProfile = (): UserProfile => ({
  key: 'profile',
  firstName: 'Jane', lastName: 'Smith',
  email: 'jane@example.com', phone: '+1 555 0000',
  address: '123 Main St', city: 'San Francisco', country: 'US',
  linkedinUrl: 'https://linkedin.com/in/jane',
  website: 'https://jane.dev', github: 'https://github.com/jane',
  summary: 'Software engineer.',
  skills: ['TypeScript'],
  education: [], experience: [],
});

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('getFieldLabel', () => {
  it('returns aria-label when present', () => {
    setBody('<input id="f" aria-label="First name" />');
    const el = document.getElementById('f') as HTMLInputElement;
    expect(getFieldLabel(el)).toBe('first name');
  });

  it('returns associated label text via for attribute', () => {
    setBody('<label for="em">Email address</label><input id="em" />');
    const el = document.getElementById('em') as HTMLInputElement;
    expect(getFieldLabel(el)).toBe('email address');
  });

  it('returns placeholder when no label', () => {
    setBody('<input placeholder="Your phone number" />');
    const el = document.querySelector('input') as HTMLInputElement;
    expect(getFieldLabel(el)).toBe('your phone number');
  });

  it('returns name attribute converted to spaces', () => {
    setBody('<input name="last_name" />');
    const el = document.querySelector('input') as HTMLInputElement;
    expect(getFieldLabel(el)).toBe('last name');
  });

  it('returns empty string when no hints', () => {
    setBody('<input />');
    const el = document.querySelector('input') as HTMLInputElement;
    expect(getFieldLabel(el)).toBe('');
  });
});

describe('matchField', () => {
  it('matches first name', () => {
    setBody('<input aria-label="First name" />');
    const el = document.querySelector('input') as HTMLInputElement;
    expect(matchField(el, baseProfile())).toBe('Jane');
  });

  it('matches email', () => {
    setBody('<input aria-label="Email" />');
    const el = document.querySelector('input') as HTMLInputElement;
    expect(matchField(el, baseProfile())).toBe('jane@example.com');
  });

  it('matches phone via placeholder', () => {
    setBody('<input placeholder="Phone number" />');
    const el = document.querySelector('input') as HTMLInputElement;
    expect(matchField(el, baseProfile())).toBe('+1 555 0000');
  });

  it('returns undefined for unrecognised field', () => {
    setBody('<input aria-label="Desired salary" />');
    const el = document.querySelector('input') as HTMLInputElement;
    expect(matchField(el, baseProfile())).toBeUndefined();
  });

  it('returns undefined when matched profile field is empty', () => {
    setBody('<input aria-label="Website" />');
    const el = document.querySelector('input') as HTMLInputElement;
    const profile = { ...baseProfile(), website: '' };
    expect(matchField(el, profile)).toBeUndefined();
  });
});

describe('getFillableFields', () => {
  it('excludes file, hidden, and submit inputs', () => {
    setBody(`
      <form>
        <input type="text" aria-label="Name" />
        <input type="hidden" name="csrf" />
        <input type="file" />
        <input type="submit" value="Apply" />
        <textarea aria-label="Summary"></textarea>
        <select aria-label="Country"><option value="us">US</option></select>
      </form>
    `);
    const form = document.querySelector('form') as HTMLFormElement;
    const fields = getFillableFields(form);
    const types = fields.map((f) => f instanceof HTMLInputElement ? f.type : f.tagName.toLowerCase());
    expect(types).toContain('text');
    expect(types).toContain('textarea');
    expect(types).toContain('select');
    expect(types).not.toContain('hidden');
    expect(types).not.toContain('file');
    expect(types).not.toContain('submit');
  });

  it('excludes disabled inputs', () => {
    setBody('<input type="text" aria-label="Name" disabled />');
    const fields = getFillableFields(document.body);
    expect(fields.length).toBe(0);
  });
});
