import { Feature } from './Board';
import { previousDay } from './Daily';
import { ALL_DIFFICULTIES, DifficultyLevel } from './Difficulty';
import { Stars } from './GameSession';
import { LevelRef } from './LevelGenerator';
import { CLEARS_TO_OPEN_NEXT, LEVELS_PER_SCENE } from './Scenes';

export interface LevelRecord {
    /** Fewest taps used to clear the level. */
    bestTaps: number;
    /** Most stars earned on the level. */
    stars: Stars;
}

export interface DifficultyProgress {
    /** The level after the highest one cleared: where to carry on from. */
    unlocked: number;
    levels: Record<number, LevelRecord>;
}

export interface ProgressData {
    difficulties: Record<DifficultyLevel, DifficultyProgress>;
    /** Best result for each daily puzzle cleared, by date (YYYY-MM-DD). */
    daily: Record<string, LevelRecord>;
    muted: boolean;
    vibrate: boolean;
    music: boolean;
    lastPlayed: DifficultyLevel;
    /** Features the player has been introduced to. */
    seen: Feature[];
    /** The BOARDS_VERSION these scores were earned on. */
    boards: number;
}

export interface WinRecord {
    newBestTaps: boolean;
    newBestStars: boolean;
    previous: LevelRecord | null;
}

/** The subset of the Web Storage API that progress needs. */
export interface KeyValueStore {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

const STORAGE_KEY = 'bubble-blast:progress:v1';

/** Bump when published boards change, and set CHANGED_FROM to the first level that did. */
const BOARDS_VERSION = 2;

/** Scores from before BOARDS_VERSION are dropped from these levels on: they belong to other boards. */
const CHANGED_FROM: Record<DifficultyLevel, number> = {
    [DifficultyLevel.Easy]: 11,
    [DifficultyLevel.Medium]: 21,
    [DifficultyLevel.Hard]: 21,
};

function emptyProgress(): ProgressData {
    const difficulties = {} as Record<DifficultyLevel, DifficultyProgress>;
    for (const d of ALL_DIFFICULTIES) difficulties[d] = { unlocked: 1, levels: {} };
    return { difficulties, daily: {}, muted: false, vibrate: true, music: false, lastPlayed: DifficultyLevel.Easy, seen: [], boards: BOARDS_VERSION };
}

function readRecords(saved: Record<string, LevelRecord> | undefined): Record<string, LevelRecord> {
    const records: Record<string, LevelRecord> = {};
    for (const [id, record] of Object.entries(saved ?? {})) {
        if (typeof record?.bestTaps !== 'number') continue;
        // Records saved before stars existed count as one star.
        records[id] = { bestTaps: record.bestTaps, stars: record.stars ?? 1 };
    }
    return records;
}

export class Progress {

    private data: ProgressData;

    constructor(private readonly store: KeyValueStore | null) {
        this.data = this.load();
    }

    get(difficulty: DifficultyLevel): DifficultyProgress {
        return this.data.difficulties[difficulty];
    }

    /** Levels cleared from `from` to `to`, inclusive. */
    clearedBetween(difficulty: DifficultyLevel, from: number, to: number): number {
        return Object.keys(this.get(difficulty).levels).filter(n => Number(n) >= from && Number(n) <= to).length;
    }

    /** Levels 1 to this may be played. Whole scenes open at a time. */
    openLevels(difficulty: DifficultyLevel): number {
        let open = Math.ceil(this.get(difficulty).unlocked / LEVELS_PER_SCENE) * LEVELS_PER_SCENE;
        while (this.clearedBetween(difficulty, open - LEVELS_PER_SCENE + 1, open) >= CLEARS_TO_OPEN_NEXT) {
            open += LEVELS_PER_SCENE;
        }
        return open;
    }

    totalStars(difficulty: DifficultyLevel) {
        return Object.values(this.get(difficulty).levels).reduce((sum, level) => sum + level.stars, 0);
    }

    isMuted() {
        return this.data.muted;
    }

    setMuted(muted: boolean) {
        this.data.muted = muted;
        this.save();
    }

    vibrates() {
        return this.data.vibrate;
    }

    setVibrates(vibrate: boolean) {
        this.data.vibrate = vibrate;
        this.save();
    }

    playsMusic() {
        return this.data.music;
    }

    setPlaysMusic(music: boolean) {
        this.data.music = music;
        this.save();
    }

    /** The difficulty to carry on with. */
    lastPlayed() {
        return this.data.lastPlayed;
    }

    setLastPlayed(difficulty: DifficultyLevel) {
        if (difficulty === this.data.lastPlayed) return;
        this.data.lastPlayed = difficulty;
        this.save();
    }

    hasSeen(feature: Feature) {
        return this.data.seen.includes(feature);
    }

    markSeen(features: readonly Feature[]) {
        const fresh = features.filter(f => !this.hasSeen(f));
        if (fresh.length === 0) return;
        this.data.seen.push(...fresh);
        this.save();
    }

    /** The best result so far for a level, or null if it hasn't been cleared. */
    best(ref: LevelRef): LevelRecord | null {
        return (ref.kind === 'daily' ? this.data.daily[ref.date] : this.get(ref.difficulty).levels[ref.number]) ?? null;
    }

    /** Records a cleared level. Carries on from the level after. */
    record(ref: LevelRef, tapsUsed: number, stars: Stars): WinRecord {
        const previous = this.best(ref);
        const merged: LevelRecord = {
            bestTaps: Math.min(tapsUsed, previous?.bestTaps ?? Infinity),
            stars: Math.max(stars, previous?.stars ?? 0) as Stars,
        };
        if (ref.kind === 'daily') {
            this.data.daily[ref.date] = merged;
        } else {
            const progress = this.get(ref.difficulty);
            progress.unlocked = Math.max(progress.unlocked, ref.number + 1);
            progress.levels[ref.number] = merged;
        }
        this.save();
        return {
            newBestTaps: previous === null || tapsUsed < previous.bestTaps,
            newBestStars: previous === null || stars > previous.stars,
            previous,
        };
    }

    recordWin(difficulty: DifficultyLevel, level: number, tapsUsed: number, stars: Stars): WinRecord {
        return this.record({ kind: 'numbered', difficulty, number: level }, tapsUsed, stars);
    }

    /** Daily puzzles cleared on consecutive dates, up to today. Today's needn't be cleared yet. */
    dailyStreak(today: string): number {
        let date = this.data.daily[today] ? today : previousDay(today);
        let streak = 0;
        while (this.data.daily[date]) {
            streak++;
            date = previousDay(date);
        }
        return streak;
    }

    private load(): ProgressData {
        const fresh = emptyProgress();
        try {
            const raw = this.store?.getItem(STORAGE_KEY);
            if (!raw) return fresh;
            const parsed = JSON.parse(raw) as Partial<ProgressData>;
            const boardsChanged = parsed.boards !== BOARDS_VERSION;
            for (const d of ALL_DIFFICULTIES) {
                const saved = parsed.difficulties?.[d];
                if (saved && typeof saved.unlocked === 'number') {
                    const levels: Record<number, LevelRecord> = {};
                    for (const [n, record] of Object.entries(readRecords(saved.levels))) {
                        if (boardsChanged && Number(n) >= CHANGED_FROM[d]) continue;
                        levels[Number(n)] = record;
                    }
                    fresh.difficulties[d] = { unlocked: Math.max(1, saved.unlocked), levels };
                }
            }
            fresh.daily = readRecords(parsed.daily);
            fresh.vibrate = parsed.vibrate !== false;
            fresh.music = parsed.music === true;
            fresh.lastPlayed = ALL_DIFFICULTIES.find(d => d === parsed.lastPlayed) ?? fresh.lastPlayed;
            fresh.muted = parsed.muted === true;
            fresh.seen = Array.isArray(parsed.seen) ? parsed.seen : [];
        } catch {
            // Corrupt or unavailable storage: start fresh.
        }
        return fresh;
    }

    private save() {
        try {
            this.store?.setItem(STORAGE_KEY, JSON.stringify(this.data));
        } catch {
            // Storage full or blocked (e.g. private mode): progress just won't persist.
        }
    }
}
