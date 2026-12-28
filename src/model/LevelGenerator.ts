import { BLOCK, Board, bubble, Feature, Special } from './Board';
import { BubbleType } from './BubbleType';
import { DIFFICULTY_SETTINGS, DifficultyLevel } from './Difficulty';
import { EASY_OPENING } from './HandmadeLevels';
import { CLASSIC, Layout, LAYOUTS, VARIETY_FROM } from './Layouts';
import { createRandom } from './Random';
import { bestSolution, findSolution, Tap } from './Solver';

const MIN_BUBBLES = 4;
const MAX_CANDIDATES = 40;
/** Simulated taps the exact solver may spend proving par. */
const EXACT_BUDGET = 10_000;

/** The daily puzzle plays by Medium's rules, whatever the date. */
export const DAILY_RULES = DifficultyLevel.Medium;
const DAILY_SEED_SALT = 4_000;

/** Which level this is: one of a difficulty's numbered levels, or the puzzle for a date. */
export type LevelRef =
    | { readonly kind: 'numbered'; readonly difficulty: DifficultyLevel; /** 1-based. */ readonly number: number }
    | { readonly kind: 'daily'; /** YYYY-MM-DD */ readonly date: string };

export function refKey(ref: LevelRef): string {
    return ref.kind === 'daily' ? `daily-${ref.date}` : `${ref.difficulty}-${ref.number}`;
}

export interface Level {
    readonly ref: LevelRef;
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
    /** Cells cut out of the board's shape. They stay empty, and bullets fly over them. */
    readonly gaps: readonly Tap[];
    readonly tip?: string;
    /** Highlight the first move of the solution as a tutorial. */
    readonly guided: boolean;
}

/** A level as plain data, for sending between threads. */
export type PackedLevel = Omit<Level, 'board'> & { readonly board: string };

export function packLevel(level: Level): PackedLevel {
    return { ...level, board: level.board.toString() };
}

export function unpackLevel(packed: PackedLevel): Level {
    return { ...packed, board: Board.parse(...packed.board.split('\n')) };
}

export function loadLevel(ref: LevelRef): Level {
    return ref.kind === 'daily' ? generateDaily(ref.date) : generateLevel(ref.difficulty, ref.number);
}

/**
 * Builds level `number` for a difficulty. The same inputs always give the same level.
 * Easy starts with hand-made teaching levels; the rest are generated, getting denser,
 * with fewer nearly-ripe bubbles and more special bubbles as they go on.
 */
export function generateLevel(difficulty: DifficultyLevel, number: number): Level {
    const { board, layout, tip, guided } = generateBoard(difficulty, number);
    return finishLevel({ kind: 'numbered', difficulty, number }, board, layout, DIFFICULTY_SETTINGS[difficulty].spareTaps, guided, tip);
}

/** The daily puzzle for a date (YYYY-MM-DD): the same for everyone. */
export function generateDaily(date: string): Level {
    const random = createRandom(DAILY_SEED_SALT + Number(date.replaceAll('-', '')) * 7919);
    const layout = LAYOUTS[Math.floor(random() * LAYOUTS.length)];
    const board = searchBoard(random, layout, { density: 0.55, weights: [2, 3, 3, 3], targetPar: 6 }, () => true);
    return finishLevel({ kind: 'daily', date }, board, layout.name, DIFFICULTY_SETTINGS[DAILY_RULES].spareTaps, false);
}

function finishLevel(ref: LevelRef, board: Board, layout: string, spareTaps: number, guided: boolean, tip?: string): Level {
    const { taps, exact } = bestSolution(board, EXACT_BUDGET);
    return {
        ref,
        board,
        par: taps.length,
        parExact: exact,
        taps: taps.length + spareTaps,
        solution: taps,
        features: [...board.features()],
        gaps: gapsIn(layout),
        tip,
        guided,
    };
}

function gapsIn(layout: string): Tap[] {
    const rows = LAYOUTS.find(l => l.name === layout)?.rows ?? [];
    return rows.flatMap((row, y) => [...row].flatMap((slot, x): Tap[] => (slot === '.' ? [[x, y]] : [])));
}

/** The board for a level, without working out its par. */
export function generateBoard(difficulty: DifficultyLevel, number: number): { board: Board; layout: string; tip?: string; guided: boolean } {
    const settings = DIFFICULTY_SETTINGS[difficulty];

    if (difficulty === DifficultyLevel.Easy && number <= EASY_OPENING.length) {
        const handmade = EASY_OPENING[number - 1];
        return { board: Board.parse(...handmade.rows), layout: 'handmade', tip: handmade.tip, guided: handmade.guided ?? false };
    }

    const layout = number < VARIETY_FROM ? CLASSIC : LAYOUTS[(number - VARIETY_FROM) % LAYOUTS.length];
    const random = createRandom(settings.seedSalt + number * 7919);
    const board = searchBoard(random, layout, mixFor(difficulty, number), feature => number >= settings.featureFrom[feature]);
    return { board, layout: layout.name, guided: false };
}

/** What goes on a generated board, and how many taps it should take. */
interface Mix {
    density: number;
    weights: readonly number[];
    targetPar: number;
}

function mixFor(difficulty: DifficultyLevel, number: number): Mix {
    const { density, weights: [blue, yellow, green, red], ramp } = DIFFICULTY_SETTINGS[difficulty];
    // Counted from the first generated level, so a ramp starts at its beginning.
    const step = number - ramp.from;
    const progress = Math.min(step, ramp.length) / ramp.length;
    let targetPar = Math.min(ramp.maxPar, ramp.par + Math.floor((step - ramp.firstRise) / ramp.levelsPerPar) + 1);
    // Past the ramp, par keeps creeping up so long runs don't go flat.
    if (number >= VARIETY_FROM) targetPar += Math.min(6, Math.floor((number - VARIETY_FROM) / 15));
    return {
        density: Math.min(0.75, density + progress * 0.15),
        // Shift weight from Red towards Blue as levels go on.
        weights: [blue + progress * 2, yellow + progress, green, Math.max(0.5, red - progress * 2)],
        targetPar,
    };
}

/**
 * Tries several candidate boards and keeps the one whose solution length is closest to the
 * target, so difficulty rises smoothly instead of jumping around with the dice.
 */
function searchBoard(random: () => number, layout: Layout, mix: Mix, unlocked: (feature: Feature) => boolean): Board {
    const rows = layout.rows.length;
    const cols = layout.rows[0].length;
    let best: { board: Board; length: number } | null = null;

    for (let attempt = 0; attempt < MAX_CANDIDATES; attempt++) {
        if (best !== null && Math.abs(best.length - mix.targetPar) <= 1) break;
        const board = new Board(cols, rows);
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                const slot = layout.rows[y][x];
                if (slot === '#') board.set(x, y, BLOCK);
                if (slot !== 'o') continue;
                const roll = random();
                if (roll < mix.density) {
                    board.set(x, y, bubble(pickType(mix.weights, random()), pickSpecial(random(), unlocked)));
                } else if (unlocked('block') && roll > 1 - 0.06) {
                    board.set(x, y, BLOCK);
                }
            }
        }
        if (board.count() < MIN_BUBBLES) continue;

        const length = findSolution(board).length;
        if (best === null || Math.abs(length - mix.targetPar) < Math.abs(best.length - mix.targetPar)) {
            best = { board, length };
        }
    }

    if (best === null) throw new Error('Could not generate a level');
    return best.board;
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
