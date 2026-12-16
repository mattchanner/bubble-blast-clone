import { describe, expect, it } from 'vitest';
import { ALL_DIFFICULTIES, DifficultyLevel } from './Difficulty';
import { generateLevel } from './LevelGenerator';
import { replay } from './Solver';

describe('generateLevel', () => {
    it('is deterministic for a difficulty and level number', () => {
        const a = generateLevel(DifficultyLevel.Medium, 3);
        const b = generateLevel(DifficultyLevel.Medium, 3);
        expect(a.board.toString()).toBe(b.board.toString());
        expect(a.taps).toBe(b.taps);
    });

    it('gives different boards for different levels', () => {
        expect(generateLevel(DifficultyLevel.Easy, 1).board.toString())
            .not.toBe(generateLevel(DifficultyLevel.Easy, 2).board.toString());
    });

    it('only produces levels that can be cleared within the tap budget', () => {
        for (const difficulty of ALL_DIFFICULTIES) {
            for (let n = 1; n <= 15; n++) {
                const level = generateLevel(difficulty, n);
                expect(level.solution.length).toBeLessThanOrEqual(level.taps);
                expect(replay(level.board, level.solution).isEmpty()).toBe(true);
            }
        }
    });

    it('gives fewer spare taps on harder difficulties', () => {
        const easy = generateLevel(DifficultyLevel.Easy, 1);
        const hard = generateLevel(DifficultyLevel.Hard, 1);
        expect(easy.taps - easy.par).toBeGreaterThan(hard.taps - hard.par);
    });
});
