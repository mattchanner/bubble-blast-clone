import { ALL_DIFFICULTIES, DifficultyLevel } from './Difficulty';

export interface LevelRecord {
    /** Fewest taps used to clear the level. */
    bestTaps: number;
}

export interface DifficultyProgress {
    /** Highest level the player may start. */
    unlocked: number;
    levels: Record<number, LevelRecord>;
}

export interface ProgressData {
    difficulties: Record<DifficultyLevel, DifficultyProgress>;
    muted: boolean;
}

/** The subset of the Web Storage API that progress needs. */
export interface KeyValueStore {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

const STORAGE_KEY = 'bubble-blast:progress:v1';

function emptyProgress(): ProgressData {
    const difficulties = {} as Record<DifficultyLevel, DifficultyProgress>;
    for (const d of ALL_DIFFICULTIES) difficulties[d] = { unlocked: 1, levels: {} };
    return { difficulties, muted: false };
}

export class Progress {

    private data: ProgressData;

    constructor(private readonly store: KeyValueStore | null) {
        this.data = this.load();
    }

    get(difficulty: DifficultyLevel): DifficultyProgress {
        return this.data.difficulties[difficulty];
    }

    isMuted() {
        return this.data.muted;
    }

    setMuted(muted: boolean) {
        this.data.muted = muted;
        this.save();
    }

    /** Records a cleared level. Returns true if it beat the previous best. */
    recordWin(difficulty: DifficultyLevel, level: number, tapsUsed: number): boolean {
        const progress = this.data.difficulties[difficulty];
        progress.unlocked = Math.max(progress.unlocked, level + 1);
        const previous = progress.levels[level];
        const isBest = previous === undefined || tapsUsed < previous.bestTaps;
        if (isBest) progress.levels[level] = { bestTaps: tapsUsed };
        this.save();
        return isBest;
    }

    private load(): ProgressData {
        const fresh = emptyProgress();
        try {
            const raw = this.store?.getItem(STORAGE_KEY);
            if (!raw) return fresh;
            const parsed = JSON.parse(raw) as Partial<ProgressData>;
            for (const d of ALL_DIFFICULTIES) {
                const saved = parsed.difficulties?.[d];
                if (saved && typeof saved.unlocked === 'number') {
                    fresh.difficulties[d] = { unlocked: Math.max(1, saved.unlocked), levels: saved.levels ?? {} };
                }
            }
            fresh.muted = parsed.muted === true;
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
