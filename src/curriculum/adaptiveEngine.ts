import type { MonthId, PlayerProfile, PlayableWorldId, SkillProgress } from '../core/types';
import { TROPHY_CATALOG } from './syllabus';

export interface OutcomeReport {
  scaffoldLevel: 0 | 1 | 2;
  promotedMonth: MonthId | null;
  unlockedTrophy: string | null;
}

export function getSkillKey(world: PlayableWorldId, month: MonthId): string {
  return `${world}:m${month}`;
}

export function getSkillProgress(
  profile: PlayerProfile,
  world: PlayableWorldId,
  month: MonthId
): SkillProgress {
  const key = getSkillKey(world, month);
  if (!profile.skills[key]) {
    profile.skills[key] = {
      skillKey: key,
      recentOutcomes: [],
      consecutiveMisses: 0,
      scaffoldLevel: profile.settings.alwaysScaffold ? 1 : 0,
      totalSolved: 0,
    };
  }
  return profile.skills[key];
}

/**
 * Records a physicalized miss (never punitive):
 * - 2 consecutive misses -> scaffoldLevel 1 (visual ten-frame dots & dotted jump arc)
 * - 3+ consecutive misses -> scaffoldLevel 2 (guided glow on best next step)
 */
export function recordMiss(
  profile: PlayerProfile,
  world: PlayableWorldId,
  month: MonthId
): OutcomeReport {
  const skill = getSkillProgress(profile, world, month);
  skill.consecutiveMisses += 1;
  skill.recentOutcomes = [...skill.recentOutcomes, false].slice(-5);

  if (skill.consecutiveMisses >= 3) {
    skill.scaffoldLevel = 2;
  } else if (skill.consecutiveMisses >= 2 || profile.settings.alwaysScaffold) {
    skill.scaffoldLevel = 1;
  }

  return {
    scaffoldLevel: skill.scaffoldLevel,
    promotedMonth: null,
    unlockedTrophy: null,
  };
}

/**
 * Records a solved round:
 * - Resets consecutive misses
 * - Awards a star and unlocks a new dino trophy every 2 stars
 * - Promotes activeMonth when 4 of last 5 rounds succeed cleanly
 */
export function recordWin(
  profile: PlayerProfile,
  world: PlayableWorldId,
  month: MonthId
): OutcomeReport {
  const skill = getSkillProgress(profile, world, month);
  const solvedWithoutHeavyGuide = skill.scaffoldLevel === 0;
  skill.consecutiveMisses = 0;
  skill.totalSolved += 1;
  skill.recentOutcomes = [...skill.recentOutcomes, true].slice(-5);
  skill.scaffoldLevel = profile.settings.alwaysScaffold ? 1 : 0;

  profile.stars += 1;

  let unlockedTrophy: string | null = null;
  const desiredCount = Math.min(TROPHY_CATALOG.length, 1 + Math.floor(profile.stars / 2));
  if (profile.trophies.length < desiredCount) {
    const nextTrophy = TROPHY_CATALOG[profile.trophies.length];
    if (nextTrophy) {
      profile.trophies.push(nextTrophy);
      unlockedTrophy = nextTrophy;
    }
  }

  let promotedMonth: MonthId | null = null;
  const winsInWindow = skill.recentOutcomes.filter(Boolean).length;
  if (
    solvedWithoutHeavyGuide &&
    skill.recentOutcomes.length >= 5 &&
    winsInWindow >= 4 &&
    profile.settings.activeMonth === month &&
    month < 6
  ) {
    const nextMonth = (month + 1) as MonthId;
    profile.settings.activeMonth = nextMonth;
    promotedMonth = nextMonth;
  }

  return {
    scaffoldLevel: skill.scaffoldLevel,
    promotedMonth,
    unlockedTrophy,
  };
}
