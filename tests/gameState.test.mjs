import assert from 'node:assert/strict';
import test from 'node:test';
import { loadGameState, saveGameState } from '../src/state/gameState.ts';

const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');

function setGlobal(name, value) {
  Object.defineProperty(globalThis, name, {
    configurable: true,
    value,
  });
}

function restoreGlobal(name, descriptor) {
  if (descriptor) Object.defineProperty(globalThis, name, descriptor);
  else delete globalThis[name];
}

test('loadGameState sanitizes fields while preserving valid save progress', () => {
  setGlobal('localStorage', {
    getItem: () => JSON.stringify({
      schemaVersion: 1,
      sceneId: 'welfare',
      playerName: 'TOOLONGNAME',
      prologueIndex: 99,
      recordRisk: -2,
      routeHint: 'unknown',
      checkpoint: { sceneId: 'rest', x: 360, y: 278 },
      previousPosition: { sceneId: 'welfare', x: 'bad', y: 300 },
      puzzleProgress: 8,
      flags: { puzzleSolved: true, invalidValue: 'yes' },
    }),
  });

  try {
    const state = loadGameState();
    assert.equal(state.sceneId, 'welfare');
    assert.equal(state.playerName, 'TOOLON');
    assert.equal(state.prologueIndex, 4);
    assert.equal(state.recordRisk, 0);
    assert.equal(state.routeHint, 'peace');
    assert.deepEqual(state.checkpoint, { sceneId: 'rest', x: 360, y: 278 });
    assert.equal(state.previousPosition, undefined);
    assert.equal(state.puzzleProgress, 2);
    assert.deepEqual(state.flags, { puzzleSolved: true });
    assert.equal(state.schemaVersion, 2);
    assert.equal(state.routeState, 'basic');
    assert.equal(state.hp, 20);
    assert.deepEqual(state.inventory, []);
    assert.deepEqual(state.storyEvents, []);
  } finally {
    restoreGlobal('localStorage', originalLocalStorage);
  }
});

test('loadGameState sanitizes version 2 campaign progress', () => {
  setGlobal('localStorage', {
    getItem: () => JSON.stringify({
      schemaVersion: 2,
      chapterId: 'old_building',
      sceneId: 'chamber_gate',
      routeState: 'massacre_broken',
      hp: 100,
      inventory: ['candy', 'candy', 5],
      storyEvents: ['v6_1_12', 'v6_1_12'],
      relationships: {
        dormitoriel: ['exit_attempted', 'exit_attempted'],
        ['__proto__']: ['unsafe'],
      },
    }),
  });

  try {
    const state = loadGameState();
    assert.equal(state.chapterId, 'old_building');
    assert.equal(state.routeState, 'massacre_broken');
    assert.equal(state.hp, 20);
    assert.deepEqual(state.inventory, ['candy']);
    assert.deepEqual(state.storyEvents, ['v6_1_12']);
    assert.deepEqual(state.relationships, {
      dormitoriel: ['exit_attempted'],
    });
  } finally {
    restoreGlobal('localStorage', originalLocalStorage);
  }
});

test('saveGameState reports storage failures to the UI', () => {
  const dispatchedEvents = [];
  setGlobal('localStorage', {
    setItem: () => {
      throw new Error('storage unavailable');
    },
  });
  setGlobal('window', {
    dispatchEvent: (event) => dispatchedEvents.push(event.type),
  });
  const originalConsoleError = console.error;
  console.error = () => {};

  try {
    assert.equal(saveGameState({
      schemaVersion: 1,
      chapterId: 'opening',
      sceneId: 'title',
      playerName: '',
      prologueIndex: 0,
      recordRisk: 0,
      routeHint: 'peace',
      flags: {},
    }), false);
    assert.deepEqual(dispatchedEvents, ['underfail-save-error']);
  } finally {
    console.error = originalConsoleError;
    restoreGlobal('localStorage', originalLocalStorage);
    restoreGlobal('window', originalWindow);
  }
});
