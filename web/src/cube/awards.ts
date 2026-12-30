/**
 * What a finished lesson, solve or examination is worth: points, badges and,
 * with enough points, a new title. Pure functions over the shared profile and
 * the cube's own record; the three `finish...` wrappers at the end store them.
 */
import { getActiveProfile, saveProfile } from "../core/profileStore";
import { rankFor, recordLesson, type Badge, type Profile, type Reward } from "../core/progress";
import { CUBE_BADGES } from "./badges";
import { LESSON_IDS } from "./lessons";
import { GRADES, getRecord, saveRecord, sizeRecord, withCertificate, withSolve, type Certificate, type CubeRecord } from "./store";

/** Points for a solve without hints; one with hints earns half, rounded down. */
export const SOLVE_POINTS: Record<number, number> = { 2: 4, 3: 8, 4: 16, 5: 28, 6: 44, 7: 64, 12: 40, 1: 30, 33: 12 };
/** A size solved for the first time earns this on top. */
export const FIRST_SOLVE_POINTS = 10;
export const CERTIFICATE_POINTS = { bronze: 20, silver: 35, gold: 50 } as const;

/** Gives every badge that is now due and was not held. */
export function settle(profile: Profile, record: CubeRecord, today = new Date().toISOString()): { profile: Profile; badges: Badge[] } {
  const badges: Badge[] = [];
  const held = { ...profile.badges };
  for (const badge of CUBE_BADGES) {
    if (held[badge.id] || !badge.earned(profile, record)) continue;
    held[badge.id] = today;
    badges.push(badge);
  }
  return { profile: badges.length > 0 ? { ...profile, badges: held } : profile, badges };
}

function rewarded(before: Profile, after: Profile, points: number, badges: Badge[]): Reward {
  const was = rankFor(before.points);
  const now = rankFor(after.points);
  return { profile: after, points, badges, promotedTo: now.id !== was.id ? now : null, counted: true };
}

export function lessonReward(profile: Profile, record: CubeRecord, lessonId: string, stars: number, today?: string): Reward {
  const lesson = recordLesson(profile, lessonId, stars, LESSON_IDS, today);
  const settled = settle(lesson.profile, record, today);
  return rewarded(profile, settled.profile, lesson.points, [...lesson.badges, ...settled.badges]);
}

export function solveReward(profile: Profile, record: CubeRecord, size: number, ms: number, hints: number, today?: string): { reward: Reward; record: CubeRecord } {
  const first = sizeRecord(record, size).solves === 0;
  const next = withSolve(record, size, ms, hints);
  const points = (hints === 0 ? SOLVE_POINTS[size] : Math.floor(SOLVE_POINTS[size] / 2)) + (first ? FIRST_SOLVE_POINTS : 0);
  const settled = settle({ ...profile, points: profile.points + points }, next, today);
  return { reward: rewarded(profile, settled.profile, points, settled.badges), record: next };
}

export function examReward(profile: Profile, record: CubeRecord, certificate: Certificate | null, today?: string): { reward: Reward; record: CubeRecord } {
  const held = certificate ? record.certificates[certificate.exam] : undefined;
  const next = withCertificate(record, certificate);
  // A better grade earns the difference; the same grade again earns nothing more.
  const points = certificate ? Math.max(0, CERTIFICATE_POINTS[certificate.grade] - (held ? CERTIFICATE_POINTS[held.grade] : 0)) : 0;
  const settled = settle({ ...profile, points: profile.points + points }, next, today);
  return { reward: rewarded(profile, settled.profile, points, settled.badges), record: next };
}

export { GRADES };

// ------------------------------------------------------------------- storing

export function finishLesson(lessonId: string, stars: number): Reward {
  const profile = getActiveProfile();
  const reward = lessonReward(profile, getRecord(profile.id), lessonId, stars);
  saveProfile(reward.profile);
  return reward;
}

export function finishSolve(size: number, ms: number, hints: number): Reward {
  const profile = getActiveProfile();
  const { reward, record } = solveReward(profile, getRecord(profile.id), size, ms, hints);
  saveRecord(profile.id, record);
  saveProfile(reward.profile);
  return reward;
}

export function finishExam(certificate: Certificate | null): Reward {
  const profile = getActiveProfile();
  const { reward, record } = examReward(profile, getRecord(profile.id), certificate);
  saveRecord(profile.id, record);
  saveProfile(reward.profile);
  return reward;
}
