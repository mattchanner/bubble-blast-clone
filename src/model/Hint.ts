import { Board } from './Board';
import { beamSolution, bestSolution, solveExact, Tap } from './Solver';

export type HintResult =
    /** Taps that clear the board within the taps left. */
    | { readonly kind: 'tap'; readonly taps: readonly Tap[] }
    /** Proven: the board can no longer be cleared with the taps left. */
    | { readonly kind: 'stuck' }
    /** The search ran out of budget without finding a way or proving there is none. */
    | { readonly kind: 'unsure' };

/** Simulated taps the exact solver may spend on a hint. */
const HINT_BUDGET = 40_000;
/** Boards kept per depth in the last-resort search. */
const WIDE_BEAM = 80;

/** Looks for a way to clear the board in at most `tapsLeft` taps. */
export function findHint(board: Board, tapsLeft: number, budget = HINT_BUDGET): HintResult {
    const exact = solveExact(board, tapsLeft, budget);
    if (exact.kind === 'solved') return { kind: 'tap', taps: exact.taps };
    if (exact.kind === 'impossible') return { kind: 'stuck' };
    for (const search of [() => bestSolution(board, 0).taps, () => beamSolution(board, WIDE_BEAM)]) {
        const taps = search();
        if (taps.length <= tapsLeft) return { kind: 'tap', taps };
    }
    return { kind: 'unsure' };
}
