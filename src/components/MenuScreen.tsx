import { CSSProperties, useEffect, useRef, useState } from 'react';
import { Sound } from '../game/Sound';
import { BubbleType } from '../model/BubbleType';
import { ALL_DIFFICULTIES, DIFFICULTY_SETTINGS, DifficultyLevel } from '../model/Difficulty';
import { DifficultyProgress, Progress } from '../model/Progress';
import BubbleFace from './BubbleFace';
import Stars from './Stars';
import './MenuScreen.css';

interface Props {
    progress: Progress;
    sound: Sound;
    muted: boolean;
    onToggleMute(): void;
    onPlay(difficulty: DifficultyLevel, level: number): void;
}

/** The bubble each difficulty is shown with: green for go, through to red. */
const MASCOTS: Record<DifficultyLevel, BubbleType> = {
    [DifficultyLevel.Easy]: BubbleType.Green,
    [DifficultyLevel.Medium]: BubbleType.Yellow,
    [DifficultyLevel.Hard]: BubbleType.Red,
};

export default function MenuScreen({ progress, sound, muted, onToggleMute, onPlay }: Props) {
    return (
        <main className="menu-screen">
            <header className="menu-hero">
                <h1 className="menu-title">Bubble Blast</h1>
                <GrowthLadder sound={sound} />
                <p className="menu-rule">Tap a bubble to grow it. Red ones pop and set off the bubbles around them.</p>
            </header>

            <section className="menu-difficulties" aria-label="Choose a level">
                {ALL_DIFFICULTIES.map(difficulty => (
                    <DifficultyRow
                        key={difficulty}
                        difficulty={difficulty}
                        progress={progress.get(difficulty)}
                        totalStars={progress.totalStars(difficulty)}
                        onPlay={level => onPlay(difficulty, level)}
                    />
                ))}
            </section>

            <button className="menu-sound" onClick={onToggleMute} aria-pressed={!muted}>
                {muted ? 'Sound off' : 'Sound on'}
            </button>
        </main>
    );
}

const POP_MS = 420;

/**
 * The four stages side by side, playable: tapping one grows it, and tapping
 * the red one pops it, after which a fresh blue bubble floats back in.
 */
function GrowthLadder({ sound }: { sound: Sound }) {
    const [stages, setStages] = useState<BubbleType[]>([BubbleType.Blue, BubbleType.Yellow, BubbleType.Green, BubbleType.Red]);
    // Bumped on every hit so the squash animation restarts.
    const [hits, setHits] = useState([0, 0, 0, 0]);
    const [popping, setPopping] = useState([false, false, false, false]);
    const timers = useRef<number[]>([]);

    useEffect(() => () => timers.current.forEach(t => window.clearTimeout(t)), []);

    const tap = (i: number) => {
        if (popping[i]) return;
        sound.unlock();
        if (stages[i] < BubbleType.Red) {
            const next = stages[i] + 1;
            sound.grow(next);
            setStages(s => s.map((stage, j) => (j === i ? next : stage)));
            setHits(h => h.map((n, j) => (j === i ? n + 1 : n)));
            return;
        }
        sound.pop(0);
        setPopping(p => p.map((v, j) => (j === i ? true : v)));
        timers.current.push(window.setTimeout(() => {
            setStages(s => s.map((stage, j) => (j === i ? BubbleType.Blue : stage)));
            setPopping(p => p.map((v, j) => (j === i ? false : v)));
            setHits(h => h.map((n, j) => (j === i ? n + 1 : n)));
        }, POP_MS));
    };

    const names = ['blue', 'yellow', 'green', 'red'];
    return (
        <div className="ladder">
            {stages.map((stage, i) => (
                <button
                    key={i}
                    className={`ladder-bubble ${popping[i] ? 'popping' : ''}`}
                    style={{ '--i': i } as CSSProperties}
                    aria-label={stage === BubbleType.Red ? `Pop the red bubble` : `Grow the ${names[stage]} bubble`}
                    onClick={() => tap(i)}
                >
                    <span key={hits[i]} className="ladder-squash">
                        <BubbleFace stage={stage} />
                    </span>
                </button>
            ))}
        </div>
    );
}

function DifficultyRow({ difficulty, progress, totalStars, onPlay }: {
    difficulty: DifficultyLevel;
    progress: DifficultyProgress;
    totalStars: number;
    onPlay(level: number): void;
}) {
    const { unlocked } = progress;
    const [level, setLevel] = useState(unlocked);
    const label = DIFFICULTY_SETTINGS[difficulty].label;
    const record = progress.levels[level];
    const cleared = Object.keys(progress.levels).length;

    return (
        <article className={`difficulty difficulty-${difficulty}`}>
            <BubbleFace stage={MASCOTS[difficulty]} className="difficulty-mascot" fixedSize />
            <div className="difficulty-heading">
                <h2>{label}</h2>
                <span className="difficulty-summary">
                    {cleared === 0 ? 'Not started yet' : `${cleared} ${cleared === 1 ? 'level' : 'levels'} cleared`}
                </span>
            </div>
            {totalStars > 0 && <span className="difficulty-stars" aria-label={`${totalStars} stars`}>★ {totalStars}</span>}
            <div className="difficulty-controls">
                <div className="level-stepper" role="group" aria-label={`${label} level`}>
                    <button aria-label="Previous level" disabled={level <= 1} onClick={() => setLevel(level - 1)}>‹</button>
                    <span className="level-stepper-value">
                        <span>Level {level}</span>
                        <Stars count={record?.stars ?? 0} size="small" />
                    </span>
                    <button aria-label="Next level" disabled={level >= unlocked} onClick={() => setLevel(level + 1)}>›</button>
                </div>
                <button className="difficulty-play" onClick={() => onPlay(level)}>Play</button>
            </div>
        </article>
    );
}
