import { describe, expect, it } from 'vitest';
import type { Clock } from '../lib/id';
import { addMark, leaveTally, createTally, joinTally, leadFor, peopleOf, renameTally, tallyLead, liveMarks, noteLast, noteMark, removeMark, settle, struckMarks, tallyCount, undoMark } from './tally';

function clock(): Clock { let n = 0, t = Date.UTC(2026, 0, 1); return { uid: () => 'id' + (++n), now: () => new Date(t += 1000).toISOString() }; }

describe('Strichliste', () => {
  it('zählt Striche je Seite, Notiz am letzten, Rückgängig, Ausgleichen behält den Verlauf', () => {
    const c = clock();
    let t = createTally(['a', 'b'], ' Wetten ', c);
    expect(t.name).toBe('Wetten');
    t = addMark(t, 0, c); t = addMark(t, 0, c); t = addMark(t, 1, c);
    t = noteLast(t, 'Ben trifft nicht', c);
    expect(tallyCount(t)).toEqual([2, 1]);
    expect(liveMarks(t).slice(-1)[0].note).toBe('Ben trifft nicht');
    expect(leadFor(t, 'a')).toBe(1); expect(leadFor(t, 'b')).toBe(-1);
    t = undoMark(t, c);
    expect(tallyCount(t)).toEqual([2, 0]);
    t = settle(t, c);
    expect(tallyCount(t)).toEqual([0, 0]);
    expect(t.marks).toHaveLength(3);   // nichts geht verloren
    t = addMark(t, 1, c);
    expect(tallyCount(t)).toEqual([0, 1]);
  });
  it('Notiz beim Anlegen und Grund beim Streichen; gestrichene bleiben sichtbar', () => {
    const c = clock();
    let t = createTally(['a', 'b'], null, c);
    t = addMark(t, 0, c, 'Wette Kniffel');
    const id = t.marks[0].id;
    t = addMark(t, 1, c); t = noteMark(t, t.marks[1].id, 'Runde Bier', c);
    expect(liveMarks(t).map(m => m.note)).toEqual(['Wette Kniffel', 'Runde Bier']);
    t = removeMark(t, id, 'bezahlt', c);
    expect(tallyCount(t)).toEqual([0, 1]);
    expect(struckMarks(t)).toMatchObject([{ id, note: 'Wette Kniffel', deleteNote: 'bezahlt' }]);
    expect(removeMark(t, id, 'nochmal', c)).toBe(t);
  });
  it('mehrere Personen, später dazukommen, Name ändern', () => {
    const c = clock();
    let t = createTally(['a', 'b', 'c'], null, c);
    expect(peopleOf(t)).toEqual(['a', 'b', 'c']);
    t = addMark(t, 2, c); t = addMark(t, 2, c); t = addMark(t, 0, c);
    expect(tallyCount(t)).toEqual([1, 0, 2]);
    expect(tallyLead(t)).toEqual({ index: 2, by: 1 });
    expect(leadFor(t, 'c')).toBe(1); expect(leadFor(t, 'b')).toBe(-2);
    t = joinTally(t, 'd', c);
    expect(tallyCount(t)).toEqual([1, 0, 2, 0]);
    t = addMark(t, 0, c);
    expect(tallyLead(t)).toBeNull();
    t = renameTally(t, '  Bierkonto ', c);
    expect(t.name).toBe('Bierkonto');
    expect(renameTally(t, 'Bierkonto', c)).toBe(t);
    const old = createTally(['x', 'y'], null, c);
    expect(peopleOf(joinTally(old, 'z', c))).toEqual(['x', 'y', 'z']);
  });
});

describe('Person herausnehmen', () => {
  it('nimmt ihre Striche mit, die anderen rücken nach', () => {
    const clk = clock(); let t = createTally(["a", "b", "c"], null, clk);
    t = addMark(t, 0, clk); t = addMark(t, 1, clk); t = addMark(t, 2, clk); t = addMark(t, 2, clk);
    const n = leaveTally(t, 'b', clk);
    expect(peopleOf(n)).toEqual(['a', 'c']);
    expect(tallyCount(n)).toEqual([1, 2]);
    expect(leaveTally(n, 'a', clk)).toBe(n);
  });
});
