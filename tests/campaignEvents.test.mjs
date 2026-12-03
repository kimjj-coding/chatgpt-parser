import assert from 'node:assert/strict';
import test from 'node:test';
import { campaignEventIds, campaignRooms } from '../src/data/campaignEvents.ts';

test('campaign rooms form one reversible route to the chamber encounter', () => {
  const rooms = Object.values(campaignRooms);
  const roomIds = new Set(rooms.map((room) => room.id));
  assert.equal(roomIds.size, rooms.length);

  for (const room of rooms) {
    for (const [direction, destination] of Object.entries(room.exits)) {
      assert.ok(roomIds.has(destination), `${room.id} points to a missing ${destination}`);
      const returnDirection = direction === 'east' ? 'west' : 'east';
      assert.equal(campaignRooms[destination].exits[returnDirection], room.id);
    }
    for (const element of [...room.props, ...room.characters]) {
      assert.ok(campaignEventIds.includes(element.eventId), `${element.eventId} is untracked`);
    }
  }

  const visited = new Set(['dorm_room']);
  const pending = ['dorm_room'];
  while (pending.length) {
    const current = pending.pop();
    for (const next of Object.values(campaignRooms[current].exits)) {
      if (!visited.has(next)) {
        visited.add(next);
        pending.push(next);
      }
    }
  }
  assert.ok(visited.has('chamber_gate'));
});
