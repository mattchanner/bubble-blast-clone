import { describe, expect, it } from 'vitest';
import { Special } from './Board';
import { ALL_DIFFICULTIES, DifficultyLevel } from './Difficulty';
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

describe('Progress when boards have changed', () => {
    it('drops scores only for changed boards, once, and keeps levels unlocked', () => {
        const store = memoryStore();
        const record = { bestTaps: 5, stars: 3 };
        store.data.set('bubble-blast:progress:v1', JSON.stringify({
            difficulties: {
                easy: { unlocked: 13, levels: { 10: record, 11: record, 12: record } },
                medium: { unlocked: 23, levels: { 20: record, 21: record, 22: record } },
            },
        }));
        const progress = new Progress(store);
        expect(Object.keys(progress.get(DifficultyLevel.Easy).levels)).toEqual(['10']);
        expect(progress.get(DifficultyLevel.Easy).unlocked).toBe(13);
        expect(Object.keys(progress.get(DifficultyLevel.Medium).levels)).toEqual(['20']);

        progress.recordWin(DifficultyLevel.Easy, 11, 4, 3);
        expect(new Progress(store).get(DifficultyLevel.Easy).levels[11]).toEqual({ bestTaps: 4, stars: 3 });
    });
});

describe('daily puzzle progress', () => {
    it('keeps the best result per date and counts the streak', () => {
        const store = memoryStore();
        const progress = new Progress(store);
        progress.record({ kind: 'daily', date: '2026-12-31' }, 7, 1);
        expect(progress.record({ kind: 'daily', date: '2027-01-01' }, 6, 2)).toMatchObject({ previous: null });
        progress.record({ kind: 'daily', date: '2027-01-01' }, 5, 3);

        const reloaded = new Progress(store);
        expect(reloaded.best({ kind: 'daily', date: '2027-01-01' })).toEqual({ bestTaps: 5, stars: 3 });
        expect(reloaded.dailyStreak('2027-01-01')).toBe(2);
        expect(reloaded.dailyStreak('2027-01-02')).toBe(2);
        expect(reloaded.dailyStreak('2027-01-03')).toBe(0);
    });
});

describe('vibration setting', () => {
    it('is on by default and remembered', () => {
        const store = memoryStore();
        const progress = new Progress(store);
        expect(progress.vibrates()).toBe(true);
        progress.setVibrates(false);
        expect(new Progress(store).vibrates()).toBe(false);
    });
});

describe('music setting', () => {
    it('is off until chosen, and remembered', () => {
        const store = memoryStore();
        const progress = new Progress(store);
        expect(progress.playsMusic()).toBe(false);
        progress.setPlaysMusic(true);
        expect(new Progress(store).playsMusic()).toBe(true);
    });
});

describe('last played difficulty', () => {
    it('starts on Easy and follows the player across reloads', () => {
        const store = memoryStore();
        const progress = new Progress(store);
        expect(progress.lastPlayed()).toBe(DifficultyLevel.Easy);
        progress.setLastPlayed(DifficultyLevel.Hard);
        expect(new Progress(store).lastPlayed()).toBe(DifficultyLevel.Hard);
    });

    it('ignores a saved difficulty that does not exist', () => {
        const store = memoryStore();
        store.data.set('bubble-blast:progress:v1', JSON.stringify({ lastPlayed: 'extreme' }));
        expect(new Progress(store).lastPlayed()).toBe(DifficultyLevel.Easy);
    });
});

describe('open levels', () => {
    const clear = (progress: Progress, from: number, to: number) => {
        for (let n = from; n <= to; n++) progress.recordWin(DifficultyLevel.Hard, n, 3, 1);
    };

    it('start with the whole first scene, on every difficulty', () => {
        const progress = new Progress(memoryStore());
        expect(ALL_DIFFICULTIES.map(d => progress.openLevels(d))).toEqual([20, 20, 20]);
    });

    it('grow by a scene once ten of its levels are cleared, in any order', () => {
        const progress = new Progress(memoryStore());
        clear(progress, 6, 14);
        expect(progress.openLevels(DifficultyLevel.Hard)).toBe(20);
        clear(progress, 2, 2);
        expect(progress.openLevels(DifficultyLevel.Hard)).toBe(40);
        clear(progress, 21, 30);
        expect(progress.openLevels(DifficultyLevel.Hard)).toBe(60);
    });

    it('never close again for players who had got further', () => {
        const store = memoryStore();
        store.data.set('bubble-blast:progress:v1', JSON.stringify({ difficulties: { hard: { unlocked: 47, levels: {} } } }));
        expect(new Progress(store).openLevels(DifficultyLevel.Hard)).toBe(60);
    });
});
