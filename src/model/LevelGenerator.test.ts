import { describe, expect, it } from 'vitest';
import { Special } from './Board';
import { ALL_DIFFICULTIES, DIFFICULTY_SETTINGS, DifficultyLevel } from './Difficulty';
import { EASY_OPENING } from './HandmadeLevels';
import { generateBoard, generateLevel } from './LevelGenerator';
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
