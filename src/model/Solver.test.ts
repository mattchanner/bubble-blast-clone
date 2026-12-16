import { describe, expect, it } from 'vitest';
import { Board } from './Board';
import { findSolution, replay } from './Solver';

describe('findSolution', () => {
    it('uses one tap when a single chain clears everything', () => {
        expect(findSolution(Board.parse('r.r.r', '....r'))).toHaveLength(1);
    });

    it('returns taps that clear the board', () => {
        const board = Board.parse('bygr.', '.g.yb', 'r.b.g', 'yy..r', 'g.rb.', '.b.gy');
        const taps = findSolution(board);
        expect(replay(board, taps).isEmpty()).toBe(true);
        expect(taps.length).toBeLessThanOrEqual(board.totalHitsToClear());
    });
});
