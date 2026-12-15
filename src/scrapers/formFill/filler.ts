import type { UserProfile } from '../../db/schema';
import { getFillableFields, matchField } from './fieldMatcher';

/**
 * Fill a single text input or textarea.
 *
 * React intercepts `element.value = ...` assignments via its own synthetic
 * event system, so the change never reaches the React state. The workaround
 * is to call the native HTMLInputElement/HTMLTextAreaElement prototype setter
 * directly, then fire 'input' and 'change' events so React (and other
 * frameworks) reconcile the new value.
 */
export function fillInput(el: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const proto = el instanceof HTMLTextAreaElement
    ? HTMLTextAreaElement.prototype
    : HTMLInputElement.prototype;
  const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (nativeSetter) {
    nativeSetter.call(el, value);
  } else {
    el.value = value;
  }
  el.dispatchEvent(new Event('input',  { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/**
 * Fill a <select> by matching value or visible option text.
 * Tries exact match first, then case-insensitive partial match.
 */
export function fillSelect(el: HTMLSelectElement, value: string): void {
  const options = Array.from(el.options);
  const match =
    options.find((o) => o.value === value) ??
    options.find((o) => o.text.trim().toLowerCase() === value.toLowerCase()) ??
    options.find((o) => o.text.trim().toLowerCase().includes(value.toLowerCase()));
  if (!match) return;
  el.value = match.value;
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/**
 * Fill all matching fields inside `container` with values from `profile`.
 * Returns the number of fields that were filled.
 */
export function fillForm(container: Element, profile: UserProfile): number {
  const fields = getFillableFields(container);
  let filled = 0;

  for (const el of fields) {
    const value = matchField(el, profile);
    if (!value) continue;

    if (el instanceof HTMLSelectElement) {
      fillSelect(el, value);
    } else {
      fillInput(el as HTMLInputElement | HTMLTextAreaElement, value);
    }
    filled++;
  }

  return filled;
}
