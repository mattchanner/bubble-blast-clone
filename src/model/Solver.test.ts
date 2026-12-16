import { describe, expect, it } from 'vitest';
import { Board } from './Board';
import { createRandom } from './Random';
import { beamSolution, bestSolution, findSolution, lowerBound, replay, solveExact } from './Solver';

function randomBoard(seed: number) {
    const random = createRandom(seed);
    const chars = ['.', '.', 'b', 'y', 'g', 'r', 'r', '#', 'rt', 'gx', 'yw'];
    const rows: string[] = [];
    for (let y = 0; y < 4; y++) {
        let row = '';
        for (let x = 0; x < 4; x++) row += chars[Math.floor(random() * chars.length)];
        rows.push(row);
    }
    return Board.parse(...rows);
}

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

describe('lowerBound', () => {
    it('counts bubbles that can never be hit by bullets on their own', () => {
        // The blue and the yellow share no row, column or diagonal line of fire.
        expect(lowerBound(Board.parse('b..', '..y'))).toBe(4 + 3);
    });

    it('needs only the cheapest bubble of a connected group', () => {
        expect(lowerBound(Board.parse('b.r', '...'))).toBe(1);
    });

    it('connects diagonal bubbles along diagonals', () => {
        expect(lowerBound(Board.parse('rx..', '.b.'))).toBe(1);
        expect(lowerBound(Board.parse('r.', '.b'))).toBe(1 + 4);
    });

    it('never exceeds the true minimum', { timeout: 60_000 }, () => {
        for (let seed = 1; seed <= 40; seed++) {
            const board = randomBoard(seed);
            const best = bestSolution(board, 50_000);
            if (best.exact) expect(lowerBound(board)).toBeLessThanOrEqual(best.taps.length);
        }
    });
});

describe('solveExact', () => {
    it('finds solutions no longer than the heuristic, which really clear the board', () => {
        let solved = 0;
        for (let seed = 1; seed <= 40; seed++) {
            const board = randomBoard(seed);
            const heuristic = findSolution(board);
            const exact = solveExact(board, heuristic.length, 50_000);
            expect(exact.kind).not.toBe('impossible');
            if (exact.kind !== 'solved') continue;
            solved++;
            expect(exact.taps.length).toBeLessThanOrEqual(heuristic.length);
            expect(replay(board, exact.taps).isEmpty()).toBe(true);
        }
        expect(solved).toBeGreaterThanOrEqual(20);
    }, 60_000);

    it('agrees with the beam search on small boards, never doing worse', () => {
        for (let seed = 100; seed <= 120; seed++) {
            const board = randomBoard(seed);
            const beam = beamSolution(board);
            expect(replay(board, beam).isEmpty()).toBe(true);
            const exact = solveExact(board, beam.length, 50_000);
            if (exact.kind === 'solved') expect(exact.taps.length).toBeLessThanOrEqual(beam.length);
        }
    }, 60_000);

    it('proves when a board cannot be cleared in time', () => {
        expect(solveExact(Board.parse('b'), 3)).toEqual({ kind: 'impossible' });
        expect(solveExact(Board.parse('b'), 4)).toMatchObject({ kind: 'solved' });
    });

    it('reports unknown when out of budget', () => {
        const board = Board.parse('bygr.', '.g.yb', 'r.b.g', 'yy..r', 'g.rb.', '.b.gy');
        expect(solveExact(board, 1, 1).kind).not.toBe('solved');
    });
});
