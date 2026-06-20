import { describe, expect, it } from 'vitest';
import { addWeirdInput, applyIntervention, createTour, replayTour, runScenario, stateSummary } from './court';

describe('aftermath room tour', () => {
  it('is deterministic for the same seed', () => {
    expect(createTour('morning-ryo', 2)).toEqual(createTour('morning-ryo', 2));
  });

  it('changes important actors across different seeds', () => {
    const a = createTour('morning-ryo', 1);
    const b = createTour('another-morning', 1);
    expect([a.plaintiff.name, a.defendant.name, a.witness.name, a.headline].join('|')).not.toEqual(
      [b.plaintiff.name, b.defendant.name, b.witness.name, b.headline].join('|'),
    );
  });

  it('never duplicates plaintiff, defendant, and witness ids', () => {
    for (const seed of ['a', 'b', 'c', 'morning-ryo']) {
      const tour = createTour(seed, 3);
      const ids = new Set([tour.plaintiff.id, tour.defendant.id, tour.witness.id]);
      expect(ids.size).toBe(3);
      expect(new Set(tour.gossip.map((t) => t.id)).size).toBe(tour.gossip.length);
      expect(new Set(tour.rooms.map((room) => room.id)).size).toBe(tour.rooms.length);
    }
  });

  it('sanitizes weird input into quarantined room label', () => {
    const tour = addWeirdInput(createTour('x'), '<svg onload=alert(1)> DROP TABLE room; 𓂀');
    expect(tour.quarantined[0]).not.toContain('<');
    expect(tour.privateStory.at(-1)).toContain('svg event=alert');
    expect(tour.rooms.some((room) => room.artifact.includes('sealed weird label'))).toBe(true);
  });

  it('intervention changes visible room state and resident line', () => {
    const before = createTour('morning-ryo');
    const after = applyIntervention(before, 'renovate');
    const room = after.rooms.find((r) => r.name === after.defendant.room);
    expect(after.intervention).toBe('renovate');
    expect(room?.artifact).toContain('fresh paint');
    expect(after.defendant.line).toContain('furniture');
  });

  it('replay carries the previous visible scar into the next loop', () => {
    const judged = applyIntervention(createTour('morning-ryo'), 'apologize');
    const replayed = replayTour(judged, 2);
    expect(replayed.loop).toBe(2);
    expect(replayed.aftermath[0]).toContain('昨日の傷跡');
    expect(replayed.log.join(' ')).toContain('carried-scar');
  });

  it('scenario summary exposes inspectable evidence', () => {
    const summary = stateSummary(runScenario('morning-ryo', 2, 'quarantine', 'hello'));
    expect(summary.rooms.length).toBeGreaterThan(3);
    expect(summary.quarantined).toEqual(['hello']);
    expect(summary.log.join(' ')).toContain('visual-scar');
  });
});
