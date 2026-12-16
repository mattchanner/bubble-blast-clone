import { BLOCK, Board, bubble, Feature, Special } from './Board';
import { BubbleType } from './BubbleType';
import { DIFFICULTY_SETTINGS, DifficultyLevel } from './Difficulty';
import { EASY_OPENING } from './HandmadeLevels';
import { createRandom } from './Random';
import { bestSolution, findSolution, Tap } from './Solver';

export const BOARD_COLS = 5;
export const BOARD_ROWS = 6;
const MIN_BUBBLES = 4;
const MAX_CANDIDATES = 40;
/** Simulated taps the exact solver may spend proving par. */
const EXACT_BUDGET = 10_000;
const MAX_TARGET_PAR = 9;

export interface Level {
    readonly difficulty: DifficultyLevel;
    /** 1-based. */
    readonly number: number;
    readonly board: Board;
    /** Taps in the shortest solution found (see parExact). */
    readonly par: number;
    /** True when par is proven to be the minimum; otherwise a player may beat it. */
    readonly parExact: boolean;
    /** Taps the player is given. */
    readonly taps: number;
    readonly solution: readonly Tap[];
    /** Stones and special bubbles on this board. */
    readonly features: readonly Feature[];
    readonly tip?: string;
    /** Highlight the first move of the solution as a tutorial. */
    readonly guided: boolean;
}

/**
 * Builds level `number` for a difficulty. The same inputs always give the same level.
 * Easy starts with hand-made teaching levels; the rest are generated, getting denser,
 * with fewer nearly-ripe bubbles and more special bubbles as they go on.
 */
export function generateLevel(difficulty: DifficultyLevel, number: number): Level {
    const { board, tip, guided } = generateBoard(difficulty, number);
    const { taps, exact } = bestSolution(board, EXACT_BUDGET);
    return {
        difficulty,
        number,
        board,
        par: taps.length,
        parExact: exact,
        taps: taps.length + DIFFICULTY_SETTINGS[difficulty].spareTaps,
        solution: taps,
        features: [...board.features()],
        tip,
        guided,
    };
}

/** The board for a level, without working out its par. */
export function generateBoard(difficulty: DifficultyLevel, number: number): { board: Board; tip?: string; guided: boolean } {
    const settings = DIFFICULTY_SETTINGS[difficulty];

    if (difficulty === DifficultyLevel.Easy && number <= EASY_OPENING.length) {
        const handmade = EASY_OPENING[number - 1];
        return { board: Board.parse(...handmade.rows), tip: handmade.tip, guided: handmade.guided ?? false };
    }

    const random = createRandom(settings.seedSalt + number * 7919);
    const progress = Math.min(number - 1, 20) / 20;
    const density = Math.min(0.75, settings.density + progress * 0.15);
    const [blue, yellow, green, red] = settings.weights;
    // Shift weight from Red towards Blue as levels go on.
    const weights = [blue + progress * 2, yellow + progress, green, Math.max(0.5, red - progress * 2)];
    const unlocked = (feature: Feature) => number >= settings.featureFrom[feature];

    // Several candidate boards; keep the one whose solution length is closest to the target,
    // so difficulty rises smoothly instead of jumping around with the dice.
    const targetPar = Math.min(MAX_TARGET_PAR, 2 + Math.floor((number + 1) / 3));
    let best: { board: Board; length: number } | null = null;

    for (let attempt = 0; attempt < MAX_CANDIDATES; attempt++) {
        if (best !== null && Math.abs(best.length - targetPar) <= 1) break;
        const board = new Board(BOARD_COLS, BOARD_ROWS);
        for (let y = 0; y < BOARD_ROWS; y++) {
            for (let x = 0; x < BOARD_COLS; x++) {
                const roll = random();
                if (roll < density) {
                    board.set(x, y, bubble(pickType(weights, random()), pickSpecial(random(), unlocked)));
                } else if (unlocked('block') && roll > 1 - 0.06) {
                    board.set(x, y, BLOCK);
                }
            }
        }
        if (board.count() < MIN_BUBBLES) continue;

        const length = findSolution(board).length;
        if (best === null || Math.abs(length - targetPar) < Math.abs(best.length - targetPar)) {
            best = { board, length };
        }
    }

    if (best === null) throw new Error('Could not generate a level');
    return { board: best.board, guided: false };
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

function pickSpecial(roll: number, unlocked: (feature: Feature) => boolean): Special {
    if (unlocked(Special.Wrap) && roll < 0.07) return Special.Wrap;
    if (unlocked(Special.Diagonal) && roll >= 0.07 && roll < 0.15) return Special.Diagonal;
    if (unlocked(Special.Tough) && roll >= 0.15 && roll < 0.23) return Special.Tough;
    return Special.None;
}
