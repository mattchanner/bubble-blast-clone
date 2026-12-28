import { DIFFICULTY_SETTINGS, DifficultyLevel } from '../model/Difficulty';
import { DifficultyProgress } from '../model/Progress';
import { LEVELS_PER_SCENE, sceneForLevel } from '../model/Scenes';
import Stars from './Stars';
import './LevelsScreen.css';

interface Props {
    difficulty: DifficultyLevel;
    progress: DifficultyProgress;
    totalStars: number;
    onPlay(level: number): void;
    onMenu(): void;
}

/** Every unlocked level of a difficulty with its stars, grouped by scene, newest first so the next one is on top. */
export default function LevelsScreen({ difficulty, progress, totalStars, onPlay, onMenu }: Props) {
    const { unlocked, levels } = progress;
    const groups = Math.ceil(unlocked / LEVELS_PER_SCENE);
    return (
        <main className={`levels-screen levels-${difficulty}`}>
            <header className="levels-header">
                <button className="small" onClick={onMenu}>Menu</button>
                <h1>{DIFFICULTY_SETTINGS[difficulty].label}</h1>
                <span aria-label={`${totalStars} of ${unlocked * 3} stars`}>★ {totalStars}/{unlocked * 3}</span>
            </header>
            <button className="levels-next" onClick={() => onPlay(unlocked)}>Play level {unlocked}</button>
            {Array.from({ length: groups }, (_, i) => groups - 1 - i).map(group => {
                const first = group * LEVELS_PER_SCENE + 1;
                const last = Math.min(unlocked, first + LEVELS_PER_SCENE - 1);
                const numbers = Array.from({ length: last - first + 1 }, (_, i) => last - i);
                return (
                    <section key={group}>
                        <h2 className="levels-scene">{sceneForLevel(first).name}</h2>
                        <ul className="levels-grid">
                            {numbers.map(number => {
                                const stars: number = levels[number]?.stars ?? 0;
                                return (
                                    <li key={number}>
                                        <button
                                            className={`level-tile ${stars === 3 ? 'perfect' : ''} ${stars === 0 ? 'open' : ''}`}
                                            aria-label={`Level ${number}, ${stars === 0 ? 'not cleared' : `${stars} of 3 stars`}`}
                                            onClick={() => onPlay(number)}
                                        >
                                            <span>{number}</span>
                                            <Stars count={stars} size="small" />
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
