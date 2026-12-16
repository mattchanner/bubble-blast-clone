import { useState } from 'react';
import { ALL_DIFFICULTIES, DIFFICULTY_SETTINGS, DifficultyLevel } from '../model/Difficulty';
import { Progress } from '../model/Progress';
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
                        unlocked={progress.get(difficulty).unlocked}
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

function DifficultyRow({ difficulty, unlocked, spin, onPlay }: {
    difficulty: DifficultyLevel;
    unlocked: number;
    spin: string;
    onPlay(level: number): void;
}) {
    const [level, setLevel] = useState(unlocked);
    return (
        <div className="difficulty-row">
            <button className={`play ${spin}`} onClick={() => onPlay(level)}>
                {DIFFICULTY_SETTINGS[difficulty].label}
            </button>
            <div className="level-picker" aria-label={`${DIFFICULTY_SETTINGS[difficulty].label} level`}>
                <button className="small" aria-label="Previous level" disabled={level <= 1} onClick={() => setLevel(level - 1)}>‹</button>
                <span>Level {level}</span>
                <button className="small" aria-label="Next level" disabled={level >= unlocked} onClick={() => setLevel(level + 1)}>›</button>
            </div>
        </div>
    );
}
