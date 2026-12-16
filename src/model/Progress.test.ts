import { describe, expect, it } from 'vitest';
import { Special } from './Board';
import { DifficultyLevel } from './Difficulty';
import { KeyValueStore, Progress } from './Progress';

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
    const data = new Map<string, string>();
    return { data, getItem: k => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

describe('Progress', () => {
    it('starts with level 1 unlocked', () => {
        expect(new Progress(memoryStore()).get(DifficultyLevel.Hard).unlocked).toBe(1);
    });

    it('unlocks the next level and keeps the best tap count across reloads', () => {
        const store = memoryStore();
        const progress = new Progress(store);
        expect(progress.recordWin(DifficultyLevel.Easy, 1, 5, 1)).toMatchObject({ newBestTaps: true, previous: null });
        expect(progress.recordWin(DifficultyLevel.Easy, 1, 7, 2)).toMatchObject({ newBestTaps: false, newBestStars: true });
        expect(progress.recordWin(DifficultyLevel.Easy, 1, 4, 1)).toMatchObject({ newBestTaps: true, newBestStars: false });

        const reloaded = new Progress(store);
        expect(reloaded.get(DifficultyLevel.Easy).unlocked).toBe(2);
        expect(reloaded.get(DifficultyLevel.Easy).levels[1].bestTaps).toBe(4);
        expect(reloaded.get(DifficultyLevel.Easy).levels[1].stars).toBe(2);
        expect(reloaded.totalStars(DifficultyLevel.Easy)).toBe(2);
        expect(reloaded.get(DifficultyLevel.Medium).unlocked).toBe(1);
    });

    it('survives corrupt storage', () => {
        const store = memoryStore();
        store.data.set('bubble-blast:progress:v1', '{nope');
        expect(new Progress(store).get(DifficultyLevel.Easy).unlocked).toBe(1);
    });

    it('remembers which features the player has seen', () => {
        const store = memoryStore();
        new Progress(store).markSeen(['block']);
        const reloaded = new Progress(store);
        expect(reloaded.hasSeen('block')).toBe(true);
        expect(reloaded.hasSeen(Special.Wrap)).toBe(false);
    });

    it('gives one star to records saved before stars existed', () => {
        const store = memoryStore();
        store.data.set('bubble-blast:progress:v1', JSON.stringify({
            difficulties: { easy: { unlocked: 3, levels: { 1: { bestTaps: 2 } } } },
        }));
        expect(new Progress(store).get(DifficultyLevel.Easy).levels[1]).toEqual({ bestTaps: 2, stars: 1 });
    });
});
