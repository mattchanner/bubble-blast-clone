import { CSSProperties, useEffect, useRef, useState } from 'react';
import { Haptics } from '../game/Haptics';
import { Sound } from '../game/Sound';
import { BubbleType } from '../model/BubbleType';
import { dateKey, formatDate } from '../model/Daily';
import { ALL_DIFFICULTIES, DIFFICULTY_SETTINGS, DifficultyLevel } from '../model/Difficulty';
import { Progress } from '../model/Progress';
import { JOURNEY_LEVELS } from '../model/Scenes';
import BubbleFace from './BubbleFace';
import Icon from './Icon';
import Stars from './Stars';
import './MenuScreen.css';

interface Props {
    progress: Progress;
    sound: Sound;
    muted: boolean;
    onToggleMute(): void;
    music: boolean;
    onToggleMusic(): void;
    vibrates: boolean;
    onToggleVibrate(): void;
    onPlay(difficulty: DifficultyLevel, level: number): void;
    onPlayDaily(): void;
    onLevels(difficulty: DifficultyLevel): void;
}

/** The bubble each difficulty is shown with: green for go, through to red. */
const MASCOTS: Record<DifficultyLevel, BubbleType> = {
    [DifficultyLevel.Easy]: BubbleType.Green,
    [DifficultyLevel.Medium]: BubbleType.Yellow,
    [DifficultyLevel.Hard]: BubbleType.Red,
};

export default function MenuScreen(props: Props) {
    const { progress, sound, muted, music, vibrates, onPlay, onLevels } = props;
    const heroRef = useRef<HTMLElement>(null);
    const current = progress.lastPlayed();
    const { unlocked } = progress.get(current);
    const isNew = ALL_DIFFICULTIES.every(d => progress.get(d).unlocked === 1);

    // The bubbles watch the pointer, wherever it is on the page.
    useEffect(() => {
        const look = (event: PointerEvent) => {
            const hero = heroRef.current;
            if (!hero) return;
            const box = hero.getBoundingClientRect();
            const dx = event.clientX - (box.left + box.width / 2);
            const dy = event.clientY - (box.top + box.height * 0.75);
            const reach = Math.max(120, Math.hypot(dx, dy));
            hero.style.setProperty('--look-x', `${(dx / reach * 5).toFixed(1)}px`);
            hero.style.setProperty('--look-y', `${(dy / reach * 5).toFixed(1)}px`);
        };
        window.addEventListener('pointermove', look);
        window.addEventListener('pointerdown', look);
        return () => {
            window.removeEventListener('pointermove', look);
            window.removeEventListener('pointerdown', look);
        };
    }, []);

    return (
        <main className="menu-screen">
            <header className="menu-hero" ref={heroRef}>
                <h1 className="menu-title">Bubble Blast</h1>
                <GrowthLadder sound={sound} />
                {isNew && <p className="menu-rule">Tap a bubble to grow it. Red ones pop and set off the bubbles around them.</p>}
            </header>

            <button className="menu-continue" onClick={() => onPlay(current, unlocked)}>
                <span className="menu-continue-label">{isNew ? 'Play' : 'Continue'}</span>
                <span>{DIFFICULTY_SETTINGS[current].label} level {unlocked}</span>
            </button>

            <DailyRow progress={progress} onPlay={props.onPlayDaily} />

            <section className="menu-difficulties" aria-label="Levels">
                {ALL_DIFFICULTIES.map(difficulty => {
                    const { label } = DIFFICULTY_SETTINGS[difficulty];
                    const total = Math.max(JOURNEY_LEVELS, progress.openLevels(difficulty));
                    const cleared = progress.clearedBetween(difficulty, 1, total);
                    const stars = progress.totalStars(difficulty);
                    return (
                        <button
                            key={difficulty}
                            className={`difficulty difficulty-${difficulty}`}
                            aria-label={`${label} levels. ${cleared} of ${total} cleared, ${stars} stars`}
                            onClick={() => onLevels(difficulty)}
                        >
                            <BubbleFace stage={MASCOTS[difficulty]} className="difficulty-mascot" fixedSize />
                            <span className="difficulty-name">{label}</span>
                            <span>{cleared} of {total}</span>
                            <span className="difficulty-stars">★ {stars}</span>
                        </button>
                    );
                })}
            </section>

            <div className="menu-settings">
                <button onClick={props.onToggleMute} aria-pressed={!muted}>
                    <Icon name={muted ? 'muted' : 'sound'} />{muted ? 'Sound off' : 'Sound on'}
                </button>
                <button onClick={props.onToggleMusic} aria-pressed={music && !muted}>
                    <Icon name="music" />{music && !muted ? 'Music on' : 'Music off'}
                </button>
                {Haptics.supported() && (
                    <button onClick={props.onToggleVibrate} aria-pressed={vibrates}>
                        <Icon name="vibrate" />{vibrates ? 'Vibration on' : 'Vibration off'}
                    </button>
                )}
            </div>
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
    const [blinking, setBlinking] = useState(-1);
    const timers = useRef<number[]>([]);

    useEffect(() => () => timers.current.forEach(t => window.clearTimeout(t)), []);

    // Now and then one of them blinks.
    useEffect(() => {
        let timer = 0;
        const wait = () => {
            timer = window.setTimeout(() => {
                setBlinking(Math.floor(Math.random() * 4));
                timer = window.setTimeout(() => {
                    setBlinking(-1);
                    wait();
                }, 140);
            }, 1200 + Math.random() * 2000);
        };
        wait();
        return () => window.clearTimeout(timer);
    }, []);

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
                    className={`ladder-bubble ${popping[i] ? 'popping' : ''} ${blinking === i ? 'blinking' : ''}`}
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

function DailyRow({ progress, onPlay }: { progress: Progress; onPlay(): void }) {
    const today = dateKey(new Date());
    const best = progress.best({ kind: 'daily', date: today });
    const streak = progress.dailyStreak(today);
    return (
        <section className="daily" aria-label="Daily puzzle">
            <div>
                <h2>Daily puzzle</h2>
                <span className="daily-date">
                    {formatDate(today)}{streak > 0 && ` · ${streak}-day streak`}
                </span>
            </div>
            {best && <Stars count={best.stars} size="medium" />}
            <button className="daily-play" onClick={onPlay}>{best ? 'Replay' : 'Play'}</button>
        </section>
    );
}
