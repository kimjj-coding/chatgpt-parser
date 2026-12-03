import type { GameState } from './gameState';

export function recordStoryEvent(state: GameState, eventId: string): void {
  if (!state.storyEvents.includes(eventId)) state.storyEvents.push(eventId);
}

export function recordRelationshipEvent(
  state: GameState,
  characterId: string,
  eventId: string,
): void {
  const events = state.relationships[characterId] ?? [];
  if (!events.includes(eventId)) state.relationships[characterId] = [...events, eventId];
}

export function applyFirstRankMercy(state: GameState): boolean {
  state.flags.rankedFirstBossResolved = true;
  state.chapterId = 'old_building';
  state.sceneId = 'quiet_water';
  state.spawnPosition = { sceneId: 'quiet_water', x: 74, y: 350 };
  recordStoryEvent(state, 'v6_3_29_nerd_intervention');
  recordRelationshipEvent(state, 'ranked_first', 'conflict_resolved_without_attack');
  recordRelationshipEvent(state, 'nerd', 'intervened_with_manga_talk');
  const interruptedMassacre = state.routeState === 'massacre_progress';
  if (interruptedMassacre) {
    state.routeState = 'massacre_broken';
    recordStoryEvent(state, 'v6_3_30_massacre_interrupted');
  }
  return interruptedMassacre;
}
