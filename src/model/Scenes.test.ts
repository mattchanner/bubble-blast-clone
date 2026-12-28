import { describe, expect, it } from 'vitest';
import { DifficultyLevel } from './Difficulty';
import { LEVELS_PER_SCENE, SCENES, sceneFor, sceneForLevel } from './Scenes';

describe('scenes', () => {
    it('move up one scene every twenty levels, starting in the deep', () => {
        expect(sceneForLevel(1).id).toBe('deep');
        expect(sceneForLevel(20).id).toBe('deep');
        expect(sceneForLevel(21).id).toBe('reef');
    });

    it('start again after the last one', () => {
        expect(sceneForLevel(SCENES.length * LEVELS_PER_SCENE + 1)).toBe(SCENES[0]);
    });

    it('change daily for the daily puzzle', () => {
        const scene = (date: string) => sceneFor({ kind: 'daily', date });
        expect(scene('2026-12-31')).not.toBe(scene('2027-01-01'));
        expect(scene('2026-12-31')).toBe(scene('2026-12-31'));
        expect(sceneFor({ kind: 'numbered', difficulty: DifficultyLevel.Hard, number: 21 }).id).toBe('reef');
    });
});
