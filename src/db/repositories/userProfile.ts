import { db } from '../schema';
import type { UserProfile } from '../schema';

const PROFILE_KEY = 'profile' as const;

export function emptyProfile(): Omit<UserProfile, 'key'> {
  return {
    firstName: '', lastName: '', email: '', phone: '',
    address: '', city: '', country: '',
    linkedinUrl: '', website: '', github: '',
    summary: '', skills: [], education: [], experience: [],
  };
}

/** Retrieve the saved user profile. Returns undefined if none has been saved. */
export async function get(): Promise<UserProfile | undefined> {
  return db.userProfile.get(PROFILE_KEY);
}

/** Save or overwrite the user profile. */
export async function save(profile: Omit<UserProfile, 'key'>): Promise<void> {
  await db.userProfile.put({ key: PROFILE_KEY, ...profile });
}

/** Delete the saved profile entirely. */
export async function clear(): Promise<void> {
  await db.userProfile.delete(PROFILE_KEY);
}
