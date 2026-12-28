import { describe, expect, it } from 'vitest';
import { chainNote } from './Scale';

describe('chainNote', () => {
    it('climbs a five-note scale, an octave every five pops', () => {
        const notes = Array.from({ length: 11 }, (_, i) => chainNote(i));
        expect(notes[5]).toBeCloseTo(notes[0] * 2);
        for (let i = 1; i < notes.length; i++) expect(notes[i]).toBeGreaterThan(notes[i - 1]);
    });

    it('stops climbing before it gets shrill', () => {
        expect(chainNote(100)).toBe(chainNote(14));
        expect(chainNote(100)).toBeLessThan(4000);
    });
});
