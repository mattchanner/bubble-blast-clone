import { useEffect, useRef, useState } from 'react';
import { GameRenderer } from '../game/GameRenderer';
import { Haptics } from '../game/Haptics';
import { LevelService } from '../game/LevelService';
import { Sound } from '../game/Sound';
import { Feature } from '../model/Board';
import { formatDate, shareText } from '../model/Daily';
import { DIFFICULTY_SETTINGS, FEATURE_INFO } from '../model/Difficulty';
import { GameSession, Stars as StarCount } from '../model/GameSession';
import { HintResult } from '../model/Hint';
import { DAILY_RULES, Level, LevelRef } from '../model/LevelGenerator';
import { LevelRecord, Progress } from '../model/Progress';
import Confetti from './Confetti';
import FeatureIcon from './FeatureIcon';
import Icon from './Icon';
import ShareButton from './ShareButton';
import Stars from './Stars';
import TapMeter from './TapMeter';
import './GameScreen.css';

interface Props {
    levelRef: LevelRef;
    levels: LevelService;
    progress: Progress;
    sound: Sound;
    haptics: Haptics;
    muted: boolean;
    onToggleMute(): void;
    onPlay(level: LevelRef): void;
    onMenu(): void;
}

interface Hud {
    tapsLeft: number;
    /** A chain reaction is still playing out. */
    busy: boolean;
    cleared: boolean;
    /** The chain has gone on long enough to mention that it can be sped up. */
    longChain: boolean;
    canHint: boolean;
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
    /** Daily puzzles cleared in a row, this one included. */
    streak: number;
}

function hudFor(session: GameSession, renderer: GameRenderer | null): Hud {
    const busy = renderer?.isBusy() ?? false;
    return {
        tapsLeft: session.tapsLeft,
        cleared: session.status === 'won',
        busy,
        longChain: busy && session.currentChain >= 4,
        canHint: !busy && session.status === 'playing',
        canUndo: !busy && session.canUndo(),
        usedHelp: session.usedHelp(),
    };
}

/** Waits for the level to be built, then plays it. */
export default function GameScreen(props: Props) {
    const { levelRef, levels } = props;
    const [level, setLevel] = useState<Level | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let current = true;
        levels.load(levelRef).then(
            loaded => { if (current) setLevel(loaded); },
            () => { if (current) setFailed(true); },
        );
        return () => { current = false; };
    }, [levels, levelRef]);

    if (level) return <PlayLevel {...props} level={level} />;
    return (
        <main className="game-screen loading">
            <p role="status">{failed ? 'Sorry, this level couldn’t be built.' : 'Blowing bubbles…'}</p>
            <button className="small" onClick={props.onMenu}>Menu</button>
        </main>
    );
}

function PlayLevel(props: Props & { level: Level }) {
    const { level, levelRef, levels, progress, sound, haptics, muted } = props;
    const daily = levelRef.kind === 'daily';
    const settings = DIFFICULTY_SETTINGS[daily ? DAILY_RULES : levelRef.difficulty];
    const boardRef = useRef<HTMLDivElement>(null);
    const sessionRef = useRef<GameSession | null>(null);
    const rendererRef = useRef<GameRenderer | null>(null);
    const [attempt, setAttempt] = useState(0);
    const [hud, setHud] = useState<Hud>({ tapsLeft: level.taps, cleared: false, busy: false, longChain: false, canHint: true, canUndo: false, usedHelp: false });
    const [thinking, setThinking] = useState(false);
    const [announcement, setAnnouncement] = useState('');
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
        setThinking(false);

        const renderer = new GameRenderer(container, session, sound, haptics, {
            onAnnounce: setAnnouncement,
            onChange: () => {
                setHud(hudFor(session, rendererRef.current));
                if (session.tapsUsed > 0) setMessage(null);
            },
            onFinished: () => {
                const won = session.status === 'won';
                const stars = session.stars();
                const record = won ? progress.record(levelRef, session.tapsUsed, stars!) : null;
                // Get the next level ready while the player reads the result.
                if (won && levelRef.kind === 'numbered') {
                    levels.load({ ...levelRef, number: levelRef.number + 1 }).catch(() => {});
                }
                setResult({
                    won,
                    tapsUsed: session.tapsUsed,
                    time: session.stopwatch.elapsed().toString(),
                    bestChain: session.bestChain,
                    stars,
                    usedHelp: session.usedHelp(),
                    newBestTaps: record?.newBestTaps ?? false,
                    newBestStars: record?.newBestStars ?? false,
                    previous: record ? record.previous : progress.best(levelRef),
                    streak: levelRef.kind === 'daily' ? progress.dailyStreak(levelRef.date) : 0,
                });
            },
        });
        rendererRef.current = renderer;
        setHud(hudFor(session, renderer));
        if (level.guided) renderer.showHint(level.solution[0]);
        focusBoard();

        return () => {
            renderer.destroy();
            rendererRef.current = null;
            sessionRef.current = null;
        };
    }, [level, levelRef, levels, attempt, sound, haptics, progress]);

    const retry = () => setAttempt(a => a + 1);

    const undo = () => {
        const session = sessionRef.current;
        const renderer = rendererRef.current;
        if (!session || !renderer || renderer.isBusy() || !session.undo()) return;
        setResult(null);
        setMessage(null);
        renderer.sync();
        focusBoard();
    };

    const hint = () => {
        const session = sessionRef.current;
        const renderer = rendererRef.current;
        if (!session || !renderer || renderer.isBusy() || session.status !== 'playing') return;
        const known = session.knownHint();
        if (known) {
            showHint(session, renderer, known);
            return;
        }
        const board = session.simulation.board;
        const asked = board.key();
        setThinking(true);
        levels.hint(board, session.tapsLeft).then(
            answer => {
                // Restarted or left while we were thinking.
                if (sessionRef.current !== session) return;
                setThinking(false);
                // Tapped in the meantime: the answer is about another board.
                if (session.status === 'playing' && !renderer.isBusy() && session.simulation.board.key() === asked) {
                    showHint(session, renderer, answer);
                }
            },
            () => { if (sessionRef.current === session) setThinking(false); },
        );
    };

    const showHint = (session: GameSession, renderer: GameRenderer, answer: HintResult) => {
        session.useHint(answer);
        if (answer.kind === 'tap') {
            renderer.showHint(answer.taps[0]);
            // From the Hint button back to the board, so Enter takes the hint.
            focusBoard();
            setMessage(null);
        } else if (answer.kind === 'unsure') {
            setMessage('I couldn’t find a way to finish from here, but there may be one. This hint was free.');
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
        focusBoard();
    };

    /** Lets arrow keys work straight away. Waits for React to close any panel; under an open one the board is inert and this does nothing. */
    const focusBoard = () => requestAnimationFrame(() => rendererRef.current?.focus());

    // Each star chimes as it lands. The timing matches star-in in Stars.css.
    const starsLanding = result?.stars ?? 0;
    useEffect(() => {
        const timers = Array.from({ length: starsLanding }, (_, i) => window.setTimeout(() => sound.star(i), 500 + i * 350));
        return () => timers.forEach(t => window.clearTimeout(t));
    }, [starsLanding, sound]);

    const playing = result === null && intro.length === 0;

    return (
        <main className="game-screen">
            <header className="hud">
                <div className="hud-level">
                    <div>{daily ? 'Daily' : settings.label}</div>
                    <div>{daily ? formatDate(levelRef.date) : `Level ${levelRef.number}`}</div>
                </div>
                <div className={`hud-taps ${hud.tapsLeft <= 1 ? 'low' : ''}`} aria-live="polite">
                    <span className="hud-number">{hud.tapsLeft}</span>
                    <span className="hud-caption">{hud.tapsLeft === 1 ? 'tap left' : 'taps left'}</span>
                </div>
                <div className="hud-par">Par {level.par}</div>
                <TapMeter tapsLeft={hud.tapsLeft} taps={level.taps} par={level.par} usedHelp={hud.usedHelp} cleared={hud.cleared} />
            </header>

            {(message ?? level.tip) && (
                <p className={`tip ${message ? 'warning' : ''}`} aria-live="polite">{message ?? level.tip}</p>
            )}

            <div className="board-wrap">
                <div ref={boardRef} className="board-host" inert={!playing} />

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
                    <div className={`panel result ${result.won ? 'won' : 'lost'}`} role="dialog" aria-label={result.won ? 'Level complete' : 'Out of taps'}>
                        {result.won && <Confetti />}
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
                                    {result.streak > 1 && <li className="new-best">{result.streak}-day streak!</li>}
                                    {daily && <li className="result-note">A new puzzle arrives at midnight.</li>}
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
                            {result.won && levelRef.kind === 'numbered' && (
                                <button className="spin-right" autoFocus onClick={() => props.onPlay({ ...levelRef, number: levelRef.number + 1 })}>Next level</button>
                            )}
                            {result.won && levelRef.kind === 'daily' && (
                                <ShareButton text={shareText({
                                    date: levelRef.date,
                                    stars: result.stars!,
                                    tapsUsed: result.tapsUsed,
                                    par: level.par,
                                    bestChain: result.bestChain,
                                    streak: result.streak,
                                    url: window.location.origin + window.location.pathname,
                                })} />
                            )}
                            {!result.won && settings.undo && (
                                <button className="spin-right" autoFocus onClick={undo}>Undo last tap</button>
                            )}
                            <button className="spin-left" autoFocus={result.won ? daily : !settings.undo} onClick={retry}>
                                {result.won ? 'Replay' : 'Try again'}
                            </button>
                            <button className="small" onClick={props.onMenu}>Menu</button>
                        </div>
                    </div>
                )}
            </div>

            {/* Kept in place when there is nothing to say, so the board doesn't shift. */}
            <p className="help-note" style={{ visibility: hud.longChain || (!hud.usedHelp && playing) ? 'visible' : 'hidden' }}>
                {hud.longChain ? 'Tap the board to speed up the chain.'
                    : `Hints${settings.undo ? ' and undo' : ''} cap a level at 2 stars.`}
            </p>
            <footer className="controls">
                <button onClick={props.onMenu}><Icon name="menu" />Menu</button>
                <button onClick={retry}><Icon name="restart" />Restart</button>
                {settings.undo && (
                    <button disabled={!playing || !hud.canUndo} onClick={undo}><Icon name="undo" />Undo</button>
                )}
                <button onClick={props.onToggleMute} aria-label={muted ? 'Sound off' : 'Sound on'}>
                    <Icon name={muted ? 'muted' : 'sound'} />{muted ? 'Muted' : 'Sound'}
                </button>
                <button
                    className="hint"
                    disabled={!playing || !hud.canHint || thinking}
                    title="Shows a good next tap. Using a hint caps this level at 2 stars."
                    onClick={hint}
                >
                    <Icon name="hint" />{thinking ? 'Thinking' : 'Hint'}
                </button>
            </footer>
            <p className="visually-hidden" aria-live="polite">{announcement}</p>
        </main>
    );
}
