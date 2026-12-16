import { Feature } from './Board';
import { ALL_DIFFICULTIES, DifficultyLevel } from './Difficulty';
import { Stars } from './GameSession';

export interface LevelRecord {
    /** Fewest taps used to clear the level. */
    bestTaps: number;
    /** Most stars earned on the level. */
    stars: Stars;
}

export interface DifficultyProgress {
    /** Highest level the player may start. */
    unlocked: number;
    levels: Record<number, LevelRecord>;
}

export interface ProgressData {
    difficulties: Record<DifficultyLevel, DifficultyProgress>;
    muted: boolean;
    /** Features the player has been introduced to. */
    seen: Feature[];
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

function emptyProgress(): ProgressData {
    const difficulties = {} as Record<DifficultyLevel, DifficultyProgress>;
    for (const d of ALL_DIFFICULTIES) difficulties[d] = { unlocked: 1, levels: {} };
    return { difficulties, muted: false, seen: [] };
}

export class Progress {

    private data: ProgressData;

    constructor(private readonly store: KeyValueStore | null) {
        this.data = this.load();
    }

    get(difficulty: DifficultyLevel): DifficultyProgress {
        return this.data.difficulties[difficulty];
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

    hasSeen(feature: Feature) {
        return this.data.seen.includes(feature);
    }

    markSeen(features: readonly Feature[]) {
        const fresh = features.filter(f => !this.hasSeen(f));
        if (fresh.length === 0) return;
        this.data.seen.push(...fresh);
        this.save();
    }

    /** Records a cleared level, unlocking the next one. */
    recordWin(difficulty: DifficultyLevel, level: number, tapsUsed: number, stars: Stars): WinRecord {
        const progress = this.data.difficulties[difficulty];
        progress.unlocked = Math.max(progress.unlocked, level + 1);
        const previous = progress.levels[level] ?? null;
        const result: WinRecord = {
            newBestTaps: previous === null || tapsUsed < previous.bestTaps,
            newBestStars: previous === null || stars > previous.stars,
            previous: previous && { ...previous },
        };
        progress.levels[level] = {
            bestTaps: Math.min(tapsUsed, previous?.bestTaps ?? Infinity),
            stars: Math.max(stars, previous?.stars ?? 0) as Stars,
        };
        this.save();
        return result;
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
                    const levels: Record<number, LevelRecord> = {};
                    for (const [n, record] of Object.entries(saved.levels ?? {})) {
                        if (typeof record?.bestTaps !== 'number') continue;
                        // Records saved before stars existed count as one star.
                        levels[Number(n)] = { bestTaps: record.bestTaps, stars: record.stars ?? 1 };
                    }
                    fresh.difficulties[d] = { unlocked: Math.max(1, saved.unlocked), levels };
                }
            }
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
