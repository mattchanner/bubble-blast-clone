export enum DifficultyLevel {
    Easy = 'easy',
    Medium = 'medium',
    Hard = 'hard',
}

export const ALL_DIFFICULTIES: readonly DifficultyLevel[] = [DifficultyLevel.Easy, DifficultyLevel.Medium, DifficultyLevel.Hard];

export interface DifficultySettings {
    readonly label: string;
    /** Chance that a cell holds a bubble on level 1. */
    readonly density: number;
    /** Relative weights of Blue, Yellow, Green, Red on level 1. */
    readonly weights: readonly [number, number, number, number];
    /** Taps allowed beyond the solver's solution. */
    readonly spareTaps: number;
    /** Mixed into level seeds so each difficulty has its own boards. */
    readonly seedSalt: number;
}

export const DIFFICULTY_SETTINGS: Record<DifficultyLevel, DifficultySettings> = {
    [DifficultyLevel.Easy]: { label: 'Easy', density: 0.45, weights: [1, 2, 3, 4], spareTaps: 2, seedSalt: 1_000 },
    [DifficultyLevel.Medium]: { label: 'Medium', density: 0.55, weights: [2, 3, 3, 3], spareTaps: 1, seedSalt: 2_000 },
    [DifficultyLevel.Hard]: { label: 'Hard', density: 0.65, weights: [3, 3, 3, 2], spareTaps: 0, seedSalt: 3_000 },
};
