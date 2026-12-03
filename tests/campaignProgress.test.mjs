import assert from 'node:assert/strict';
import test from 'node:test';
import { applyFirstRankMercy } from '../src/state/campaignProgress.ts';
import { createInitialState } from '../src/state/gameState.ts';

test('first-place nonviolent resolution interrupts massacre progress without deciding the later route', () => {
  const state = createInitialState();
  state.routeState = 'massacre_progress';
  state.routeHint = 'violent';

  const interrupted = applyFirstRankMercy(state);

  assert.equal(interrupted, true);
  assert.equal(state.routeState, 'massacre_broken');
  assert.equal(state.routeHint, 'violent');
  assert.equal(state.chapterId, 'old_building');
  assert.equal(state.sceneId, 'quiet_water');
  assert.ok(state.storyEvents.includes('v6_3_30_massacre_interrupted'));
  assert.ok(!state.storyEvents.some((event) => event.includes('ending')));
});

test('first-place nonviolent resolution does not interrupt other route states', () => {
  const state = createInitialState();
  const interrupted = applyFirstRankMercy(state);

  assert.equal(interrupted, false);
  assert.equal(state.routeState, 'basic');
  assert.equal(state.sceneId, 'quiet_water');
});
