import { describe, it, expect } from 'vitest';
import { detectPortalName } from '../../../src/scrapers/portals/index';

describe('detectPortalName', () => {
  it('detects indeed.com', () => {
    expect(detectPortalName('www.indeed.com')).toBe('indeed');
    expect(detectPortalName('au.indeed.com')).toBe('indeed');
  });

  it('detects seek.com.au', () => {
    expect(detectPortalName('www.seek.com.au')).toBe('seek');
  });

  it('detects glassdoor.com', () => {
    expect(detectPortalName('www.glassdoor.com')).toBe('glassdoor');
    expect(detectPortalName('www.glassdoor.com.au')).toBe('glassdoor');
  });

  it('detects greenhouse.io', () => {
    expect(detectPortalName('boards.greenhouse.io')).toBe('greenhouse');
  });

  it('detects lever.co', () => {
    expect(detectPortalName('jobs.lever.co')).toBe('lever');
  });

  it('detects myworkdayjobs.com', () => {
    expect(detectPortalName('acme.wd1.myworkdayjobs.com')).toBe('workday');
  });

  it('detects myworkday.com', () => {
    expect(detectPortalName('acme.myworkday.com')).toBe('workday');
  });

  it('returns null for unrecognised hostname', () => {
    expect(detectPortalName('www.linkedin.com')).toBeNull();
    expect(detectPortalName('example.com')).toBeNull();
  });
});
