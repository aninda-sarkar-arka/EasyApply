import type { UserProfile } from '../../../db/schema';
import { fillForm } from '../filler';

const STEP_SELECTORS = [
  '.artdeco-modal__content',
  '.jobs-easy-apply-modal__content',
  '[class*="modal__content"]',
  '[class*="modal-body"]',
];

/**
 * Fill all matching fields in the currently visible step of the LinkedIn
 * Easy Apply modal. Returns the number of fields filled, or 0 if the step
 * container could not be found.
 */
export function fillLinkedInEasyApplyStep(modal: Element, profile: UserProfile): number {
  // Find the scrollable content area that holds the current step's form fields.
  let stepContainer: Element | null = null;
  for (const sel of STEP_SELECTORS) {
    stepContainer = modal.querySelector(sel);
    if (stepContainer) break;
  }
  // Fall back to the element after the dialog header (LinkedIn native <dialog>)
  if (!stepContainer) {
    const dialogHeader = modal.querySelector('#dialog-header');
    stepContainer = dialogHeader?.nextElementSibling ?? null;
  }
  if (!stepContainer) stepContainer = modal;

  return fillForm(stepContainer, profile);
}
