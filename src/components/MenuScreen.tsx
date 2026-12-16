import { useState } from 'react';
import { ALL_DIFFICULTIES, DIFFICULTY_SETTINGS, DifficultyLevel } from '../model/Difficulty';
import { DifficultyProgress, Progress } from '../model/Progress';
import Stars from './Stars';
import './MenuScreen.css';

interface Props {
    progress: Progress;
    muted: boolean;
    onToggleMute(): void;
    onPlay(difficulty: DifficultyLevel, level: number): void;
}

export default function MenuScreen({ progress, muted, onToggleMute, onPlay }: Props) {
    return (
        <main className="menu-screen">
            <div className="title">
                <h1>Bubble Blast</h1>
                <p>Tap a bubble to grow it. Tap a red one to pop it and set off a chain reaction. Clear the board before your taps run out.</p>
            </div>
            <div className="difficulties">
                {ALL_DIFFICULTIES.map((difficulty, i) => (
                    <DifficultyRow
                        key={difficulty}
                        difficulty={difficulty}
                        progress={progress.get(difficulty)}
                        totalStars={progress.totalStars(difficulty)}
                        spin={i % 2 === 0 ? 'spin-left' : 'spin-right'}
                        onPlay={level => onPlay(difficulty, level)}
                    />
                ))}
            </div>
            <button className="small mute" onClick={onToggleMute}>
                {muted ? 'Sound off' : 'Sound on'}
            </button>
        </main>
    );
}

function DifficultyRow({ difficulty, progress, totalStars, spin, onPlay }: {
    difficulty: DifficultyLevel;
    progress: DifficultyProgress;
    totalStars: number;
    spin: string;
    onPlay(level: number): void;
}) {
    const { unlocked } = progress;
    const [level, setLevel] = useState(unlocked);
    const label = DIFFICULTY_SETTINGS[difficulty].label;
    const record = progress.levels[level];
    return (
        <div className="difficulty-row">
            <button className={`play ${spin}`} onClick={() => onPlay(level)}>
                {label}
                <span className="star-total" aria-label={`${totalStars} stars`}>★ {totalStars}</span>
            </button>
            <div className="level-picker" aria-label={`${label} level`}>
                <button className="small" aria-label="Previous level" disabled={level <= 1} onClick={() => setLevel(level - 1)}>‹</button>
                <span className="level-picker-label">
                    <span>Level {level}</span>
                    <Stars count={record?.stars ?? 0} size="small" />
                </span>
                <button className="small" aria-label="Next level" disabled={level >= unlocked} onClick={() => setLevel(level + 1)}>›</button>
            </div>
        </div>
    );
}
