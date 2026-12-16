import { Feature, Special } from './Board';

export enum DifficultyLevel {
    Easy = 'easy',
    Medium = 'medium',
    Hard = 'hard',
}

export const ALL_DIFFICULTIES: readonly DifficultyLevel[] = [DifficultyLevel.Easy, DifficultyLevel.Medium, DifficultyLevel.Hard];

export interface DifficultySettings {
    readonly label: string;
    /** Chance that a cell holds a bubble on the first generated level. */
    readonly density: number;
    /** Relative weights of Blue, Yellow, Green, Red on the first generated level. */
    readonly weights: readonly [number, number, number, number];
    /** Taps allowed beyond par. */
    readonly spareTaps: number;
    /** Mixed into level seeds so each difficulty has its own boards. */
    readonly seedSalt: number;
    /** The level from which each feature can appear in generated boards. */
    readonly featureFrom: Readonly<Record<Feature, number>>;
    /** Whether undo is offered. */
    readonly undo: boolean;
}

export const DIFFICULTY_SETTINGS: Record<DifficultyLevel, DifficultySettings> = {
    [DifficultyLevel.Easy]: {
        label: 'Easy', density: 0.45, weights: [1, 2, 3, 4], spareTaps: 2, seedSalt: 1_000, undo: true,
        featureFrom: { block: 8, [Special.Tough]: 9, [Special.Diagonal]: 14, [Special.Wrap]: 18 },
    },
    [DifficultyLevel.Medium]: {
        label: 'Medium', density: 0.55, weights: [2, 3, 3, 3], spareTaps: 1, seedSalt: 2_000, undo: false,
        featureFrom: { block: 3, [Special.Tough]: 6, [Special.Diagonal]: 9, [Special.Wrap]: 12 },
    },
    [DifficultyLevel.Hard]: {
        label: 'Hard', density: 0.6, weights: [3, 3, 3, 2], spareTaps: 0, seedSalt: 3_000, undo: false,
        featureFrom: { block: 2, [Special.Tough]: 4, [Special.Diagonal]: 6, [Special.Wrap]: 8 },
    },
};

export interface FeatureInfo {
    readonly name: string;
    readonly description: string;
}

export const FEATURE_INFO: Record<Feature, FeatureInfo> = {
    block: { name: 'Stone', description: 'Stones stop bullets. They can’t be popped and don’t need clearing.' },
    [Special.Tough]: { name: 'Tough bubble', description: 'A shell protects each stage: the first hit cracks it, the second grows the bubble.' },
    [Special.Diagonal]: { name: 'Diagonal bubble', description: 'When it pops, its bullets fly diagonally instead of straight.' },
    [Special.Wrap]: { name: 'Wrap bubble', description: 'Its bullets wrap around the edges of the board and come back in the other side.' },
};
