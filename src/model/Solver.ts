import { Board } from './Board';
import { resolveTap } from './Simulation';

export type Tap = [col: number, row: number];

/** Lower is better: the hits still needed if no more chain reactions happened. */
function estimate(board: Board) {
    return board.totalHitsToClear();
}

interface Candidate {
    tap: Tap;
    board: Board;
    score: number;
}

function candidates(board: Board): Candidate[] {
    return board.occupied().map(([col, row]) => {
        const after = resolveTap(board, col, row).board;
        return { tap: [col, row] as Tap, board: after, score: estimate(after) };
    });
}

/**
 * Finds a sequence of taps that clears the board. It looks two taps ahead from the
 * most promising first taps, so the answer is short but not always the shortest.
 * The result is always a real solution, so its length is a safe tap budget.
 */
export function findSolution(board: Board, lookahead = 12): Tap[] {
    const taps: Tap[] = [];
    let current = board.clone();
    const limit = current.totalHitsToClear();

    while (!current.isEmpty()) {
        if (taps.length > limit) throw new Error('Solver failed to make progress');

        const first = candidates(current).sort((a, b) => a.score - b.score);
        let best = first[0];
        let bestScore = best.board.isEmpty() ? -1 : Infinity;

        if (bestScore !== -1) {
            for (const option of first.slice(0, lookahead)) {
                const second = option.board.isEmpty()
                    ? -1
                    : Math.min(...candidates(option.board).map(c => c.score));
                if (second < bestScore) {
                    bestScore = second;
                    best = option;
                }
            }
        }

        taps.push(best.tap);
        current = best.board;
    }

    return taps;
}

/** Replays taps on a copy of the board and returns what is left. */
export function replay(board: Board, taps: readonly Tap[]): Board {
    let current = board.clone();
    for (const [col, row] of taps) {
        current = resolveTap(current, col, row).board;
    }
    return current;
}
