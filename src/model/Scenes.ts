import type { LevelRef } from './LevelGenerator';

export interface Scene {
    /** Also the name of its colours in Backdrop.css. */
    readonly id: 'deep' | 'reef' | 'lagoon' | 'sunset' | 'clouds' | 'starlight';
    readonly name: string;
}

/** The backdrops, in the order a rising bubble would meet them. */
export const SCENES: readonly Scene[] = [
    { id: 'deep', name: 'The deep' },
    { id: 'reef', name: 'Coral reef' },
    { id: 'lagoon', name: 'Lagoon' },
    { id: 'sunset', name: 'Sunset' },
    { id: 'clouds', name: 'Above the clouds' },
    { id: 'starlight', name: 'Starlight' },
];

export const LEVELS_PER_SCENE = 20;

/** Clearing this many levels of a scene, in any order, opens the next. */
export const CLEARS_TO_OPEN_NEXT = 10;

/** Once through every scene. Levels carry on after this, starting again from the first scene. */
export const JOURNEY_LEVELS = LEVELS_PER_SCENE * SCENES.length;

export function sceneForLevel(number: number): Scene {
    return SCENES[Math.floor((number - 1) / LEVELS_PER_SCENE) % SCENES.length];
}

export function sceneFor(ref: LevelRef): Scene {
    if (ref.kind === 'numbered') return sceneForLevel(ref.number);
    const days = Math.round(Date.parse(`${ref.date}T00:00:00Z`) / 86_400_000);
    return SCENES[days % SCENES.length];
}
