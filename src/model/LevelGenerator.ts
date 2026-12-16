import { Board } from './Board';
import { BubbleType } from './BubbleType';
import { DIFFICULTY_SETTINGS, DifficultyLevel } from './Difficulty';
import { createRandom } from './Random';
import { findSolution, Tap } from './Solver';

export const BOARD_COLS = 5;
export const BOARD_ROWS = 6;
const MIN_BUBBLES = 4;
const CANDIDATES_PER_LEVEL = 12;
const MAX_TARGET_PAR = 9;

export interface Level {
    readonly difficulty: DifficultyLevel;
    /** 1-based. */
    readonly number: number;
    readonly board: Board;
    /** Taps the solver needed. */
    readonly par: number;
    /** Taps the player is given. */
    readonly taps: number;
    readonly solution: readonly Tap[];
}

/**
 * Builds level `number` for a difficulty. The same inputs always give the same level.
 * Later levels are denser and have fewer bubbles that are close to popping.
 */
export function generateLevel(difficulty: DifficultyLevel, number: number): Level {
    const settings = DIFFICULTY_SETTINGS[difficulty];
    const random = createRandom(settings.seedSalt + number * 7919);

    const progress = Math.min(number - 1, 20) / 20;
    const density = Math.min(0.85, settings.density + progress * 0.2);
    const [blue, yellow, green, red] = settings.weights;
    // Shift weight from Red towards Blue as levels go on.
    const weights = [blue + progress * 2, yellow + progress, green, Math.max(0.5, red - progress * 2)];

    // Several candidate boards; keep the one whose solution length is closest to the target,
    // so difficulty rises smoothly instead of jumping around with the dice.
    const targetPar = Math.min(MAX_TARGET_PAR, 2 + Math.floor((number + 1) / 3));
    let best: { board: Board; solution: Tap[] } | null = null;

    for (let attempt = 0; attempt < CANDIDATES_PER_LEVEL; attempt++) {
        const board = new Board(BOARD_COLS, BOARD_ROWS);
        for (let y = 0; y < BOARD_ROWS; y++) {
            for (let x = 0; x < BOARD_COLS; x++) {
                if (random() < density) board.set(x, y, pickType(weights, random()));
            }
        }
        if (board.count() < MIN_BUBBLES) continue;

        const solution = findSolution(board);
        if (best === null || Math.abs(solution.length - targetPar) < Math.abs(best.solution.length - targetPar)) {
            best = { board, solution };
        }
    }

    if (best === null) throw new Error('Could not generate a level');
    return {
        difficulty,
        number,
        board: best.board,
        par: best.solution.length,
        taps: best.solution.length + settings.spareTaps,
        solution: best.solution,
    };
}

function pickType(weights: readonly number[], roll: number): BubbleType {
    const total = weights.reduce((a, b) => a + b, 0);
    let threshold = roll * total;
    for (let type = BubbleType.Blue; type <= BubbleType.Red; type++) {
        threshold -= weights[type];
        if (threshold < 0) return type;
    }
    return BubbleType.Red;
}
