import { Board, Bubble, hitsToClear, Special } from './Board';
import { resolveTap } from './Simulation';

export type Tap = [col: number, row: number];

interface Candidate {
    tap: Tap;
    board: Board;
    score: number;
    /** True if the tap popped a bubble (and so may have started a chain). */
    popped: boolean;
    /** Row-major index of the tapped cell. */
    index: number;
}

/** Distinct boards reachable with one tap, each with the tap that makes it. */
function candidates(board: Board): Candidate[] {
    const seen = new Set<string>();
    const result: Candidate[] = [];
    for (const [col, row] of board.occupied()) {
        const { board: after, events } = resolveTap(board, col, row);
        const key = after.key();
        if (seen.has(key)) continue;
        seen.add(key);
        result.push({
            tap: [col, row],
            board: after,
            score: after.totalHitsToClear(),
            popped: events[0]?.kind === 'pop',
            index: row * board.cols + col,
        });
    }
    return result;
}

/** True if a bullet fired from `from` could ever reach `to`, ignoring what is in between. */
function canReach(from: Bubble, fx: number, fy: number, tx: number, ty: number) {
    if (from.special === Special.Diagonal) return Math.abs(fx - tx) === Math.abs(fy - ty);
    return fx === tx || fy === ty;
}

/**
 * A lower bound on the taps needed to clear the board.
 *
 * Bubbles that could ever hit each other form groups; bullets never cross between groups,
 * and groups only split as bubbles pop. So the first pop in each group must come from taps
 * alone, and each group costs at least the fewest hits any of its bubbles needs.
 */
export function lowerBound(board: Board): number {
    const cells = board.occupied().map(([x, y]) => ({ x, y, bubble: board.bubbleAt(x, y)! }));
    const parent = cells.map((_, i) => i);
    const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));

    for (let i = 0; i < cells.length; i++) {
        for (let j = i + 1; j < cells.length; j++) {
            const a = cells[i];
            const b = cells[j];
            if (canReach(a.bubble, a.x, a.y, b.x, b.y) || canReach(b.bubble, b.x, b.y, a.x, a.y)) {
                parent[find(i)] = find(j);
            }
        }
    }

    const cheapest = new Map<number, number>();
    cells.forEach((cell, i) => {
        const root = find(i);
        cheapest.set(root, Math.min(cheapest.get(root) ?? Infinity, hitsToClear(cell.bubble)));
    });
    let total = 0;
    for (const hits of cheapest.values()) total += hits;
    return total;
}

/**
 * Finds a sequence of taps that clears the board. It looks two taps ahead from the
 * most promising first taps, so the answer is short but not always the shortest.
 * The result is always a real solution.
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

/**
 * Beam search: explores many tap sequences side by side, keeping the `width` most
 * promising boards at each depth. Usually shorter than findSolution; always a real solution.
 */
export function beamSolution(board: Board, width = 24): Tap[] {
    interface Node { board: Board; taps: Tap[]; bound: number; score: number }
    let beam: Node[] = [{ board: board.clone(), taps: [], bound: 0, score: 0 }];
    const limit = board.totalHitsToClear();

    for (let depth = 0; depth <= limit; depth++) {
        const next = new Map<string, Node>();
        for (const node of beam) {
            if (node.board.isEmpty()) return node.taps;
            for (const option of candidates(node.board)) {
                const key = option.board.key();
                if (next.has(key)) continue;
                next.set(key, {
                    board: option.board,
                    taps: [...node.taps, option.tap],
                    bound: lowerBound(option.board),
                    score: option.score,
                });
            }
        }
        const ranked = [...next.values()].sort((a, b) => a.score - b.score || a.bound - b.bound);
        const done = ranked.find(n => n.board.isEmpty());
        if (done) return done.taps;
        beam = ranked.slice(0, width);
    }
    return findSolution(board);
}

class BudgetExceeded extends Error {}

export type ExactResult =
    | { kind: 'solved'; taps: Tap[] }
    /** Proven: no solution within the tap limit. */
    | { kind: 'impossible' }
    /** The search ran out of budget before finding an answer. */
    | { kind: 'unknown' };

/**
 * Finds the shortest solution of at most `maxTaps` taps, by iterative deepening with the
 * lower bound above. `budget` caps the number of taps simulated.
 */
export function solveExact(board: Board, maxTaps: number, budget = 60_000): ExactResult {
    let simulated = 0;
    // Board key -> the largest number of taps proven not to be enough from that board.
    const notEnough = new Map<string, number>();
    const path: Tap[] = [];

    /**
     * Taps that don't pop only change the tapped bubble, so consecutive ones give the same
     * board in any order. We only try them in increasing cell order: `minQuiet` is the
     * lowest cell index the next non-popping tap may use.
     */
    const search = (current: Board, remaining: number, minQuiet: number): boolean => {
        if (current.isEmpty()) return true;
        if (remaining <= 0 || lowerBound(current) > remaining) return false;
        const key = `${current.key()}|${minQuiet}`;
        if ((notEnough.get(key) ?? -1) >= remaining) return false;

        const options = candidates(current);
        simulated += options.length;
        if (simulated > budget) throw new BudgetExceeded();

        const ordered = options
            .filter(o => o.popped || o.index >= minQuiet)
            .map(o => ({ ...o, bound: lowerBound(o.board) }))
            .filter(o => o.bound <= remaining - 1)
            .sort((a, b) => a.bound - b.bound || a.score - b.score);

        for (const option of ordered) {
            path.push(option.tap);
            if (search(option.board, remaining - 1, option.popped ? 0 : option.index)) return true;
            path.pop();
        }
        notEnough.set(key, remaining);
        return false;
    };

    try {
        for (let limit = lowerBound(board); limit <= maxTaps; limit++) {
            if (search(board, limit, 0)) return { kind: 'solved', taps: [...path] };
        }
        return { kind: 'impossible' };
    } catch (e) {
        if (e instanceof BudgetExceeded) return { kind: 'unknown' };
        throw e;
    }
}

/**
 * The best solution we can find: the exact shortest one when the search finishes within
 * budget, otherwise the shorter of the greedy and beam solutions. `exact` says whether it
 * is proven shortest.
 */
export function bestSolution(board: Board, budget = 60_000): { taps: Tap[]; exact: boolean } {
    const greedy = findSolution(board);
    const beam = beamSolution(board);
    const heuristic = beam.length < greedy.length ? beam : greedy;
    if (heuristic.length <= lowerBound(board)) return { taps: heuristic, exact: true };
    const exact = solveExact(board, heuristic.length - 1, budget);
    switch (exact.kind) {
        case 'solved': return { taps: exact.taps, exact: true };
        case 'impossible': return { taps: heuristic, exact: true };
        case 'unknown': return { taps: heuristic, exact: false };
    }
}

/** Replays taps on a copy of the board and returns what is left. */
export function replay(board: Board, taps: readonly Tap[]): Board {
    let current = board.clone();
    for (const [col, row] of taps) {
        current = resolveTap(current, col, row).board;
    }
    return current;
}
