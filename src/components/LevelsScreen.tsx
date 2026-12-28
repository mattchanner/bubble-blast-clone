import { useEffect, useRef } from 'react';
import { DIFFICULTY_SETTINGS, DifficultyLevel } from '../model/Difficulty';
import { Progress } from '../model/Progress';
import { CLEARS_TO_OPEN_NEXT, JOURNEY_LEVELS, LEVELS_PER_SCENE, sceneForLevel } from '../model/Scenes';
import Stars from './Stars';
import './LevelsScreen.css';

interface Props {
    difficulty: DifficultyLevel;
    progress: Progress;
    onPlay(level: number): void;
    onMenu(): void;
}

/** The whole journey for a difficulty, scene by scene, with stars on the levels that are open. */
export default function LevelsScreen({ difficulty, progress, onPlay, onMenu }: Props) {
    const { unlocked, levels } = progress.get(difficulty);
    const open = progress.openLevels(difficulty);
    const total = Math.max(JOURNEY_LEVELS, open);
    const cleared = progress.clearedBetween(difficulty, 1, total);
    const stars = progress.totalStars(difficulty);
    const currentRef = useRef<HTMLElement>(null);

    // Start at the scene being played, not back at the beginning.
    useEffect(() => {
        if (unlocked > LEVELS_PER_SCENE) currentRef.current?.scrollIntoView();
    }, [unlocked]);

    return (
        <main className={`levels-screen levels-${difficulty}`}>
            <div className="levels-top">
                <header className="levels-header">
                    <button className="small" onClick={onMenu}>Menu</button>
                    <h1>{DIFFICULTY_SETTINGS[difficulty].label}</h1>
                    <div className="levels-progress" role="img" aria-label={`${cleared} of ${total} levels cleared, ${stars} stars`}>
                        <span>{cleared} of {total}</span>
                        <span>★ {stars}</span>
                    </div>
                </header>
                <button className="levels-next" onClick={() => onPlay(unlocked)}>Play level {unlocked}</button>
            </div>
            {Array.from({ length: total / LEVELS_PER_SCENE }, (_, i) => i * LEVELS_PER_SCENE + 1).map(first => {
                const last = first + LEVELS_PER_SCENE - 1;
                const { name } = sceneForLevel(first);
                if (first > open) {
                    return (
                        <section key={first} className="levels-locked">
                            <h2>{name}</h2>
                            <span>Levels {first} to {last}</span>
                            <p>
                                {first === open + 1
                                    ? `Clear ${CLEARS_TO_OPEN_NEXT - progress.clearedBetween(difficulty, first - LEVELS_PER_SCENE, first - 1)} more in ${sceneForLevel(open).name} to open`
                                    : `Opens after ${sceneForLevel(first - 1).name}`}
                            </p>
                        </section>
                    );
                }
                return (
                    <section key={first} className="levels-open" ref={first <= unlocked && unlocked <= last ? currentRef : undefined}>
                        <h2 className="levels-scene">
                            {name} <span>{progress.clearedBetween(difficulty, first, last)} of {LEVELS_PER_SCENE} cleared</span>
                        </h2>
                        <ul className="levels-grid">
                            {Array.from({ length: LEVELS_PER_SCENE }, (_, i) => first + i).map(number => {
                                const earned: number = levels[number]?.stars ?? 0;
                                return (
                                    <li key={number}>
                                        <button
                                            className={`level-tile ${earned === 3 ? 'perfect' : ''} ${number === unlocked ? 'next' : ''}`}
                                            aria-label={`Level ${number}, ${earned === 0 ? 'not cleared' : `${earned} of 3 stars`}`}
                                            onClick={() => onPlay(number)}
                                        >
                                            <span>{number}</span>
                                            <Stars count={earned} size="small" />
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                );
            })}
        </main>
    );
}
