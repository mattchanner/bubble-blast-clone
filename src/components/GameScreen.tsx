import { useEffect, useMemo, useRef, useState } from 'react';
import { GameRenderer } from '../game/GameRenderer';
import { Sound } from '../game/Sound';
import { Feature } from '../model/Board';
import { DIFFICULTY_SETTINGS, DifficultyLevel, FEATURE_INFO } from '../model/Difficulty';
import { GameSession, Stars as StarCount } from '../model/GameSession';
import { generateLevel } from '../model/LevelGenerator';
import { LevelRecord, Progress } from '../model/Progress';
import FeatureIcon from './FeatureIcon';
import Stars from './Stars';
import './GameScreen.css';

interface Props {
    difficulty: DifficultyLevel;
    levelNumber: number;
    progress: Progress;
    sound: Sound;
    muted: boolean;
    onToggleMute(): void;
    onPlayLevel(level: number): void;
    onMenu(): void;
}

interface Hud {
    tapsLeft: number;
    chainPops: number;
    bestChain: number;
    /** A chain reaction is still playing out. */
    busy: boolean;
    canUndo: boolean;
    usedHelp: boolean;
}

interface Result {
    won: boolean;
    tapsUsed: number;
    time: string;
    bestChain: number;
    stars: StarCount | null;
    usedHelp: boolean;
    newBestTaps: boolean;
    newBestStars: boolean;
    previous: LevelRecord | null;
}

function hudFor(session: GameSession, renderer: GameRenderer | null): Hud {
    const busy = renderer?.isBusy() ?? false;
    return {
        tapsLeft: session.tapsLeft,
        chainPops: session.chainPops,
        bestChain: session.bestChain,
        busy,
        canUndo: !busy && session.canUndo(),
        usedHelp: session.usedHelp(),
    };
}

export default function GameScreen(props: Props) {
    const { difficulty, levelNumber, progress, sound, muted } = props;
    const settings = DIFFICULTY_SETTINGS[difficulty];
    const level = useMemo(() => generateLevel(difficulty, levelNumber), [difficulty, levelNumber]);
    const boardRef = useRef<HTMLDivElement>(null);
    const sessionRef = useRef<GameSession | null>(null);
    const rendererRef = useRef<GameRenderer | null>(null);
    const [attempt, setAttempt] = useState(0);
    const [hud, setHud] = useState<Hud>({ tapsLeft: level.taps, chainPops: 0, bestChain: 0, busy: false, canUndo: false, usedHelp: false });
    const [result, setResult] = useState<Result | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    // Stones and special bubbles the player hasn't met yet are explained before the first try.
    const [intro, setIntro] = useState<Feature[]>(() => level.features.filter(f => !progress.hasSeen(f)));

    useEffect(() => {
        const container = boardRef.current!;
        const session = new GameSession(level);
        sessionRef.current = session;
        setResult(null);
        setMessage(null);

        const renderer = new GameRenderer(container, session, sound, {
            onChange: () => {
                setHud(hudFor(session, rendererRef.current));
                if (session.tapsUsed > 0) setMessage(null);
            },
            onFinished: () => {
                const won = session.status === 'won';
                const stars = session.stars();
                const record = won ? progress.recordWin(difficulty, levelNumber, session.tapsUsed, stars!) : null;
                setResult({
                    won,
                    tapsUsed: session.tapsUsed,
                    time: session.stopwatch.elapsed().toString(),
                    bestChain: session.bestChain,
                    stars,
                    usedHelp: session.usedHelp(),
                    newBestTaps: record?.newBestTaps ?? false,
                    newBestStars: record?.newBestStars ?? false,
                    previous: record ? record.previous : progress.get(difficulty).levels[levelNumber] ?? null,
                });
            },
        });
        rendererRef.current = renderer;
        setHud(hudFor(session, renderer));
        if (level.guided) renderer.showHint(level.solution[0]);

        return () => {
            renderer.destroy();
            rendererRef.current = null;
            sessionRef.current = null;
        };
    }, [level, attempt, sound, progress, difficulty, levelNumber]);

    const retry = () => setAttempt(a => a + 1);

    const undo = () => {
        const session = sessionRef.current;
        const renderer = rendererRef.current;
        if (!session || !renderer || renderer.isBusy() || !session.undo()) return;
        setResult(null);
        setMessage(null);
        renderer.sync();
    };

    const hint = () => {
        const session = sessionRef.current;
        const renderer = rendererRef.current;
        if (!session || !renderer || renderer.isBusy()) return;
        const answer = session.hint();
        if (answer === null) return;
        if (answer.kind === 'tap') {
            renderer.showHint(answer.tap);
            setMessage(null);
        } else {
            setMessage(settings.undo
                ? 'This board can’t be cleared with the taps left. Undo a tap or restart.'
                : 'This board can’t be cleared with the taps left. Restart to try again.');
        }
        setHud(hudFor(session, renderer));
    };

    const closeIntro = () => {
        progress.markSeen(intro);
        setIntro([]);
    };

    const playing = result === null && intro.length === 0;

    return (
        <main className="game-screen">
            <header className="hud">
                <div className="hud-level">
                    <div>{settings.label}</div>
                    <div>Level {levelNumber}</div>
                </div>
                <div className={`hud-taps ${hud.tapsLeft <= 1 ? 'low' : ''}`} aria-live="polite">
                    <span className="hud-number">{hud.tapsLeft}</span>
                    <span className="hud-caption">{hud.tapsLeft === 1 ? 'tap left' : 'taps left'}</span>
                </div>
                <div className="hud-stats">
                    <span>Par {level.par}</span>
                    <span>Chain pops {hud.chainPops}</span>
                    <span>Best chain {hud.bestChain}</span>
                </div>
            </header>

            {(message ?? level.tip) && (
                <p className={`tip ${message ? 'warning' : ''}`} aria-live="polite">{message ?? level.tip}</p>
            )}

            <div className="board-wrap">
                <div ref={boardRef} className="board-host" />

                {intro.length > 0 && (
                    <div className="panel intro" role="dialog" aria-label="Something new">
                        <div className="panel-title">{intro.length === 1 ? 'Something new' : 'New on this board'}</div>
                        <ul className="intro-list">
                            {intro.map(feature => (
                                <li key={feature}>
                                    <FeatureIcon feature={feature} />
                                    <div>
                                        <div className="intro-name">{FEATURE_INFO[feature].name}</div>
                                        <div className="intro-text">{FEATURE_INFO[feature].description}</div>
                                    </div>
                                </li>
                            ))}
                        </ul>
                        <div className="panel-actions">
                            <button className="spin-right" autoFocus onClick={closeIntro}>Got it</button>
                        </div>
                    </div>
                )}

                {result && (
                    <div className="panel result" role="dialog" aria-label={result.won ? 'Level complete' : 'Out of taps'}>
                        <div className="panel-title">{result.won ? 'Level complete!' : 'Out of taps'}</div>
                        {result.won ? (
                            <>
                                <Stars count={result.stars!} size="large" />
                                <ul className="result-stats">
                                    <li>
                                        Taps used: {result.tapsUsed} (par {level.par})
                                        {result.tapsUsed < level.par && <span className="new-best"> Under par!</span>}
                                    </li>
                                    <li>Time: {result.time}</li>
                                    <li>Best chain: {result.bestChain}</li>
                                    {result.usedHelp && result.stars === 2 && result.tapsUsed <= level.par && (
                                        <li className="result-note">Hints and undo cap a level at 2 stars.</li>
                                    )}
                                    {result.previous !== null && (result.newBestTaps || result.newBestStars) && (
                                        <li className="new-best">
                                            New best! (was {result.previous.bestTaps} {result.previous.bestTaps === 1 ? 'tap' : 'taps'}, {result.previous.stars}★)
                                        </li>
                                    )}
                                    {result.previous !== null && !result.newBestTaps && !result.newBestStars && (
                                        <li>Your best: {result.previous.bestTaps} {result.previous.bestTaps === 1 ? 'tap' : 'taps'}, {result.previous.stars}★</li>
                                    )}
                                </ul>
                            </>
                        ) : (
                            <p className="result-hint">
                                The level can be cleared in {level.par} {level.par === 1 ? 'tap' : 'taps'}. Look for chain reactions.
                            </p>
                        )}
                        <div className="panel-actions">
                            {result.won && (
                                <button className="spin-right" autoFocus onClick={() => props.onPlayLevel(levelNumber + 1)}>Next level</button>
                            )}
                            {!result.won && settings.undo && (
                                <button className="spin-right" autoFocus onClick={undo}>Undo last tap</button>
                            )}
                            <button className="spin-left" autoFocus={!result.won && !settings.undo} onClick={retry}>
                                {result.won ? 'Replay' : 'Try again'}
                            </button>
                            <button className="small" onClick={props.onMenu}>Menu</button>
                        </div>
                    </div>
                )}
            </div>

            <footer className="controls">
                <button className="small" onClick={props.onMenu}>Menu</button>
                <button className="small" onClick={retry}>Restart</button>
                {settings.undo && (
                    <button className="small" disabled={!playing || !hud.canUndo} onClick={undo}>Undo</button>
                )}
                <button
                    className="small"
                    disabled={!playing || hud.busy || hud.tapsLeft === 0}
                    title="Shows a good next tap. Using a hint caps this level at 2 stars."
                    onClick={hint}
                >
                    Hint
                </button>
                <button className="small" onClick={props.onToggleMute}>{muted ? 'Sound off' : 'Sound on'}</button>
            </footer>
            {!hud.usedHelp && playing && <p className="help-note">Hints{settings.undo ? ' and undo' : ''} cap a level at 2 stars.</p>}
        </main>
    );
}
