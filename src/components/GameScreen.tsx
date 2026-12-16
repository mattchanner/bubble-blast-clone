import { useEffect, useMemo, useRef, useState } from 'react';
import { GameRenderer } from '../game/GameRenderer';
import { Sound } from '../game/Sound';
import { DIFFICULTY_SETTINGS, DifficultyLevel } from '../model/Difficulty';
import { GameSession } from '../model/GameSession';
import { generateLevel } from '../model/LevelGenerator';
import { Progress } from '../model/Progress';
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
}

interface Result {
    won: boolean;
    tapsUsed: number;
    time: string;
    bestChain: number;
    newBest: boolean;
    previousBest: number | null;
}

export default function GameScreen(props: Props) {
    const { difficulty, levelNumber, progress, sound, muted } = props;
    const level = useMemo(() => generateLevel(difficulty, levelNumber), [difficulty, levelNumber]);
    const boardRef = useRef<HTMLDivElement>(null);
    const [attempt, setAttempt] = useState(0);
    const [hud, setHud] = useState<Hud>({ tapsLeft: level.taps, chainPops: 0, bestChain: 0 });
    const [result, setResult] = useState<Result | null>(null);

    useEffect(() => {
        const container = boardRef.current!;
        const session = new GameSession(level);
        setHud({ tapsLeft: session.tapsLeft, chainPops: 0, bestChain: 0 });
        setResult(null);

        const renderer = new GameRenderer(container, session, sound, {
            onChange: () => setHud({ tapsLeft: session.tapsLeft, chainPops: session.chainPops, bestChain: session.bestChain }),
            onFinished: () => {
                const won = session.status === 'won';
                const previous = progress.get(difficulty).levels[levelNumber]?.bestTaps ?? null;
                const newBest = won && progress.recordWin(difficulty, levelNumber, session.tapsUsed);
                setResult({
                    won,
                    tapsUsed: session.tapsUsed,
                    time: session.stopwatch.elapsed().toString(),
                    bestChain: session.bestChain,
                    newBest,
                    previousBest: previous,
                });
            },
        });
        return () => renderer.destroy();
    }, [level, attempt, sound, progress, difficulty, levelNumber]);

    const retry = () => setAttempt(a => a + 1);
    const label = DIFFICULTY_SETTINGS[difficulty].label;

    return (
        <main className="game-screen">
            <header className="hud">
                <div className="hud-level">{label} · Level {levelNumber}</div>
                <div className={`hud-taps ${hud.tapsLeft <= 1 ? 'low' : ''}`} aria-live="polite">
                    <span className="hud-number">{hud.tapsLeft}</span>
                    <span className="hud-caption">{hud.tapsLeft === 1 ? 'tap left' : 'taps left'}</span>
                </div>
                <div className="hud-stats">
                    <span>Chain pops {hud.chainPops}</span>
                    <span>Best chain {hud.bestChain}</span>
                </div>
            </header>

            <div className="board-wrap">
                <div ref={boardRef} className="board-host" />
                {result && (
                    <div className="result" role="dialog" aria-label={result.won ? 'Level complete' : 'Out of taps'}>
                        <div className="result-title">{result.won ? 'Level complete!' : 'Out of taps'}</div>
                        {result.won ? (
                            <ul className="result-stats">
                                <li>Taps used: {result.tapsUsed} (par {level.par})</li>
                                <li>Time: {result.time}</li>
                                <li>Best chain: {result.bestChain}</li>
                                {result.newBest && result.previousBest !== null && <li className="new-best">New best! (was {result.previousBest})</li>}
                                {!result.newBest && result.previousBest !== null && <li>Your best: {result.previousBest} taps</li>}
                            </ul>
                        ) : (
                            <p className="result-hint">The level can be cleared in {level.par} {level.par === 1 ? 'tap' : 'taps'}. Look for chain reactions.</p>
                        )}
                        <div className="result-actions">
                            {result.won && (
                                <button className="spin-right" autoFocus onClick={() => props.onPlayLevel(levelNumber + 1)}>Next level</button>
                            )}
                            <button className="spin-left" autoFocus={!result.won} onClick={retry}>{result.won ? 'Replay' : 'Try again'}</button>
                            <button className="small" onClick={props.onMenu}>Menu</button>
                        </div>
                    </div>
                )}
            </div>

            <footer className="controls">
                <button className="small" onClick={props.onMenu}>Menu</button>
                <button className="small" onClick={retry}>Restart</button>
                <button className="small" onClick={props.onToggleMute}>{muted ? 'Sound off' : 'Sound on'}</button>
            </footer>
        </main>
    );
}
