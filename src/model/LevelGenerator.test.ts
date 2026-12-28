import { describe, expect, it } from 'vitest';
import { Special } from './Board';
import { ALL_DIFFICULTIES, DIFFICULTY_SETTINGS, DifficultyLevel } from './Difficulty';
import { EASY_OPENING } from './HandmadeLevels';
import { LAYOUTS, VARIETY_FROM } from './Layouts';
import { generateBoard, generateDaily, generateLevel, loadLevel, packLevel, unpackLevel } from './LevelGenerator';
import { findSolution, replay } from './Solver';

describe('generateLevel', () => {
    it('is deterministic for a difficulty and level number', () => {
        const a = generateLevel(DifficultyLevel.Medium, 3);
        const b = generateLevel(DifficultyLevel.Medium, 3);
        expect(a.board.toString()).toBe(b.board.toString());
        expect(a.taps).toBe(b.taps);
    });

    it('gives different boards for different levels', () => {
        expect(generateLevel(DifficultyLevel.Hard, 1).board.toString())
            .not.toBe(generateLevel(DifficultyLevel.Hard, 2).board.toString());
    });

    it('only produces levels that can be cleared at par within the tap budget', () => {
        for (const difficulty of ALL_DIFFICULTIES) {
            for (let n = 1; n <= 12; n++) {
                const level = generateLevel(difficulty, n);
                expect(level.solution).toHaveLength(level.par);
                expect(level.taps).toBe(level.par + DIFFICULTY_SETTINGS[difficulty].spareTaps);
                expect(replay(level.board, level.solution).isEmpty()).toBe(true);
                expect(level.par).toBeLessThanOrEqual(findSolution(level.board).length);
            }
        }
    }, 60_000);

    it('introduces special cells from their configured level', () => {
        for (const difficulty of ALL_DIFFICULTIES) {
            const from = DIFFICULTY_SETTINGS[difficulty].featureFrom;
            for (let n = 1; n <= 30; n++) {
                if (difficulty === DifficultyLevel.Easy && n <= EASY_OPENING.length) continue;
                for (const feature of generateBoard(difficulty, n).board.features()) {
                    expect(n).toBeGreaterThanOrEqual(from[feature]);
                }
            }
            const later = Array.from({ length: 10 }, (_, i) => [...generateBoard(difficulty, 30 + i).board.features()]).flat();
            expect(new Set(later)).toEqual(new Set(['block', Special.Tough, Special.Diagonal, Special.Wrap]));
        }
    }, 60_000);
});

describe('Easy opening levels', () => {
    it('are the hand-made boards with tips, and teach with small pars', () => {
        const pars = EASY_OPENING.map((_, i) => generateLevel(DifficultyLevel.Easy, i + 1));
        pars.forEach(level => {
            expect(level.tip).toBeTruthy();
            expect(level.parExact).toBe(true);
            expect(level.par).toBeLessThanOrEqual(3);
        });
        expect(pars.map(l => l.par)).toEqual([1, 2, 1, 1, 2, 3, 3, 1, 2, 3]);
        expect(pars[0].guided).toBe(true);
        expect(pars[2].guided).toBe(false);
    });

    it('move on to generated levels afterwards', () => {
        expect(generateLevel(DifficultyLevel.Easy, EASY_OPENING.length + 1).tip).toBeUndefined();
    });
});

/** Small text hash, enough to notice any change to a set of boards. */
function fingerprint(difficulty: DifficultyLevel, count: number) {
    const text = Array.from({ length: count }, (_, i) => generateBoard(difficulty, i + 1).board.toString()).join('\n\n');
    let hash = 0;
    for (const ch of text) hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) | 0;
    return hash;
}

describe('published boards', () => {
    // Players' saved scores belong to these boards. If one of these fails, either restore the
    // boards or bump BOARDS_VERSION in Progress.ts so the old scores are dropped.
    it('have not changed', () => {
        expect({
            easy: fingerprint(DifficultyLevel.Easy, 10),
            medium: fingerprint(DifficultyLevel.Medium, 20),
            hard: fingerprint(DifficultyLevel.Hard, 20),
        }).toEqual({ easy: -1611668082, medium: 29083869, hard: 1948431781 });
    }, 60_000);
});

describe('the Easy difficulty curve', () => {
    it('carries on gently from the hand-made levels', () => {
        const last = generateLevel(DifficultyLevel.Easy, 10);
        const next = generateLevel(DifficultyLevel.Easy, 11);
        expect(next.par).toBeLessThanOrEqual(last.par + 1);
        expect(next.board.totalHitsToClear()).toBeLessThanOrEqual(last.board.totalHitsToClear() * 1.5);
    });

    it('rises gradually', () => {
        const averagePar = (from: number) =>
            Array.from({ length: 5 }, (_, i) => generateLevel(DifficultyLevel.Easy, from + i).par).reduce((a, b) => a + b) / 5;
        const [early, middle, late] = [averagePar(11), averagePar(18), averagePar(36)];
        expect(early).toBeLessThanOrEqual(4.5);
        expect(middle).toBeGreaterThan(early);
        expect(late).toBeGreaterThan(middle);
    }, 60_000);
});

describe('board variety', () => {
    it('never uses the same layout twice in a row, and visits them all', () => {
        const names = LAYOUTS.map((_, i) => generateBoard(DifficultyLevel.Medium, VARIETY_FROM + i).layout);
        expect(new Set(names).size).toBe(LAYOUTS.length);
    }, 60_000);

    it('only puts bubbles where the layout allows, and always places its stones', () => {
        LAYOUTS.forEach((_, i) => {
            const { board, layout } = generateBoard(DifficultyLevel.Medium, VARIETY_FROM + i);
            const { rows } = LAYOUTS.find(l => l.name === layout)!;
            expect([board.cols, board.rows]).toEqual([rows[0].length, rows.length]);
            rows.forEach((row, y) => [...row].forEach((slot, x) => {
                if (slot === '.') expect(board.get(x, y)).toBeNull();
                if (slot === '#') expect(board.get(x, y)?.kind).toBe('block');
            }));
        });
    }, 60_000);

    it('makes boards that can be cleared', () => {
        for (let i = 0; i < LAYOUTS.length; i++) {
            const level = generateLevel(DifficultyLevel.Medium, VARIETY_FROM + i);
            expect(replay(level.board, level.solution).isEmpty()).toBe(true);
        }
    }, 60_000);
});

describe('a shaped level', () => {
    it('lists the cells cut out of its shape, so they can be drawn as gaps', () => {
        const ring = LAYOUTS.findIndex(l => l.name === 'ring');
        expect(generateLevel(DifficultyLevel.Easy, VARIETY_FROM + ring).gaps).toEqual([[2, 2], [3, 2], [2, 3], [3, 3]]);
        expect(generateLevel(DifficultyLevel.Easy, 1).gaps).toEqual([]);
    });
});

describe('generateDaily', () => {
    it('gives the same board for a date and a different one the next day', () => {
        const a = generateDaily('2026-12-28');
        expect(generateDaily('2026-12-28').board.toString()).toBe(a.board.toString());
        expect(generateDaily('2026-12-29').board.toString()).not.toBe(a.board.toString());
        expect(replay(a.board, a.solution).isEmpty()).toBe(true);
        expect(a.taps).toBe(a.par + 1);
    }, 60_000);
});

describe('packLevel', () => {
    it('survives being sent between threads', () => {
        const level = loadLevel({ kind: 'numbered', difficulty: DifficultyLevel.Medium, number: 14 });
        const copy = unpackLevel(structuredClone(packLevel(level)));
        expect(copy.board.toString()).toBe(level.board.toString());
        expect(copy).toEqual(level);
    });
});
