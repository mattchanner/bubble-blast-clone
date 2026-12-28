import { describe, expect, it } from 'vitest';
import { Board } from './Board';
import { findHint } from './Hint';
import { replay } from './Solver';

describe('findHint', () => {
    it('gives taps that clear the board within the taps left', () => {
        const board = Board.parse('.....', '.r.g.', '.....', '.r...');
        const hint = findHint(board, 2);
        expect(hint.kind).toBe('tap');
        if (hint.kind !== 'tap') return;
        expect(hint.taps.length).toBeLessThanOrEqual(2);
        expect(replay(board, hint.taps).isEmpty()).toBe(true);
    });

    it('says the board is stuck only when that is proven', () => {
        expect(findHint(Board.parse('b'), 3)).toEqual({ kind: 'stuck' });
    });

    it('admits it is unsure when the search runs out of budget', () => {
        // Solvable in 4 taps at best; with 3 left and no search budget nothing is proven.
        const board = Board.parse('ggg', 'ggg', 'ggg');
        expect(findHint(board, 3, 0)).toEqual({ kind: 'unsure' });
    });
});
