import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../../src/db/schema';
import * as repo from '../../src/db/repositories/userProfile';

const baseProfile = () => ({
  firstName: 'Jane', lastName: 'Smith',
  email: 'jane@example.com', phone: '+1 555 0000',
  address: '123 Main St', city: 'San Francisco', country: 'US',
  linkedinUrl: 'https://linkedin.com/in/jane',
  website: 'https://jane.dev', github: 'https://github.com/jane',
  summary: 'Software engineer.',
  skills: ['TypeScript', 'React'],
  education: [],
  experience: [],
});

beforeEach(async () => {
  await db.userProfile.clear();
});

describe('userProfileRepository', () => {
  it('get returns undefined when no profile is saved', async () => {
    expect(await repo.get()).toBeUndefined();
  });

  it('save persists the profile', async () => {
    await repo.save(baseProfile());
    const saved = await repo.get();
    expect(saved?.firstName).toBe('Jane');
    expect(saved?.email).toBe('jane@example.com');
  });

  it('save overwrites the existing profile', async () => {
    await repo.save(baseProfile());
    await repo.save({ ...baseProfile(), firstName: 'John' });
    const saved = await repo.get();
    expect(saved?.firstName).toBe('John');
  });

  it('clear removes the profile', async () => {
    await repo.save(baseProfile());
    await repo.clear();
    expect(await repo.get()).toBeUndefined();
  });

  it('save persists education and experience arrays', async () => {
    const profile = {
      ...baseProfile(),
      education: [{ institution: 'MIT', degree: 'B.S.', field: 'CS', startYear: '2016', endYear: '2020' }],
      experience: [{ company: 'Acme', title: 'SWE', startDate: 'Jan 2021', endDate: '', current: true, description: 'Built things.' }],
    };
    await repo.save(profile);
    const saved = await repo.get();
    expect(saved?.education[0]?.institution).toBe('MIT');
    expect(saved?.experience[0]?.current).toBe(true);
  });

  it('emptyProfile returns a profile with all required keys', () => {
    const empty = repo.emptyProfile();
    expect(empty.firstName).toBe('');
    expect(Array.isArray(empty.skills)).toBe(true);
    expect(Array.isArray(empty.education)).toBe(true);
    expect(Array.isArray(empty.experience)).toBe(true);
  });
});
