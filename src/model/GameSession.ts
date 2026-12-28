import { Board } from './Board';
import { HintResult } from './Hint';
import { Level } from './LevelGenerator';
import { resolveTap, SimEvent, Simulation, StepResult } from './Simulation';
import { Tap } from './Solver';
import Stopwatch from './Stopwatch';

export type SessionStatus = 'playing' | 'won' | 'lost';

export type Stars = 1 | 2 | 3;

interface Snapshot {
    board: Board;
    tapsLeft: number;
    tapsUsed: number;
    chainPops: number;
    bestChain: number;
}

/** Stars for clearing a level: 3 at par, 2 one tap over, otherwise 1. Help caps it at 2. */
export function starsFor(tapsUsed: number, par: number, usedHelp: boolean): Stars {
    const stars: Stars = tapsUsed <= par ? 3 : tapsUsed === par + 1 ? 2 : 1;
    return usedHelp ? (Math.min(stars, 2) as Stars) : stars;
}

/** The most stars still possible after `tapsUsed` taps with the board not yet clear, or 0 if out of taps. */
export function starsInReach(tapsUsed: number, par: number, taps: number, usedHelp: boolean): Stars | 0 {
    return tapsUsed >= taps ? 0 : starsFor(tapsUsed + 1, par, usedHelp);
}

/**
 * One attempt at a level: the simulation plus the tap budget, stats, hints and undo.
 * Taps are refused while a chain reaction is still running.
 */
export class GameSession {

    readonly simulation: Simulation;

    readonly stopwatch: Stopwatch;

    tapsLeft: number;

    tapsUsed = 0;

    /** Bubbles popped by bullets rather than taps. */
    chainPops = 0;

    /** Pops caused by the current tap so far. */
    currentChain = 0;

    /** Longest chain of pops from a single tap. */
    bestChain = 0;

    hintsUsed = 0;

    undosUsed = 0;

    status: SessionStatus = 'playing';

    private readonly history: Snapshot[] = [];

    /** Boards we know how to clear, by board key, with the taps that do it. */
    private readonly known = new Map<string, readonly Tap[]>();

    constructor(readonly level: Level, now?: () => number) {
        this.simulation = new Simulation(level.board.clone());
        this.tapsLeft = level.taps;
        this.stopwatch = new Stopwatch(now);
        this.stopwatch.start();
        this.learn(level.solution);
    }

    canTap(col: number, row: number) {
        return this.status === 'playing'
            && this.tapsLeft > 0
            && this.simulation.isSettled()
            && this.simulation.board.bubbleAt(col, row) !== null;
    }

    tap(col: number, row: number): SimEvent | null {
        if (!this.canTap(col, row)) return null;
        const before = this.snapshot();
        const event = this.simulation.tap(col, row);
        if (event === null) return null;

        this.history.push(before);
        this.tapsLeft--;
        this.tapsUsed++;
        this.currentChain = event.kind === 'pop' ? 1 : 0;
        this.bestChain = Math.max(this.bestChain, this.currentChain);
        this.updateStatus();
        return event;
    }

    step(): StepResult {
        const result = this.simulation.step();
        for (const event of result.events) {
            if (event.kind === 'pop') {
                this.chainPops++;
                this.currentChain++;
            }
        }
        this.bestChain = Math.max(this.bestChain, this.currentChain);
        this.updateStatus();
        return result;
    }

    canUndo() {
        return this.history.length > 0 && this.simulation.isSettled() && this.status !== 'won';
    }

    /** Takes back the last tap, including a losing one. */
    undo(): boolean {
        if (!this.canUndo()) return false;
        const snapshot = this.history.pop()!;
        this.simulation.reset(snapshot.board);
        this.tapsLeft = snapshot.tapsLeft;
        this.tapsUsed = snapshot.tapsUsed;
        this.chainPops = snapshot.chainPops;
        this.bestChain = snapshot.bestChain;
        this.currentChain = 0;
        this.undosUsed++;
        if (this.status === 'lost') this.stopwatch.resume();
        this.status = 'playing';
        return true;
    }

    /** A hint from a solution we already have, if one fits in the taps left. */
    knownHint(): HintResult | null {
        if (this.status !== 'playing' || !this.simulation.isSettled()) return null;
        const taps = this.known.get(this.simulation.board.key());
        return taps && taps.length <= this.tapsLeft ? { kind: 'tap', taps } : null;
    }

    /** Takes a hint worked out for the current board. Hints that say nothing are free. */
    useHint(hint: HintResult) {
        if (hint.kind === 'unsure') return;
        this.hintsUsed++;
        if (hint.kind === 'tap') this.learn(hint.taps);
    }

    usedHelp() {
        return this.hintsUsed > 0 || this.undosUsed > 0;
    }

    /** Stars earned, once the level is won. */
    stars(): Stars | null {
        if (this.status !== 'won') return null;
        return starsFor(this.tapsUsed, this.level.par, this.usedHelp());
    }

    /** Remembers every board along a solution from the current one. */
    private learn(taps: readonly Tap[]) {
        let board = this.simulation.board;
        taps.forEach(([col, row], i) => {
            this.known.set(board.key(), taps.slice(i));
            board = resolveTap(board, col, row).board;
        });
    }

    private snapshot(): Snapshot {
        return {
            board: this.simulation.board.clone(),
            tapsLeft: this.tapsLeft,
            tapsUsed: this.tapsUsed,
            chainPops: this.chainPops,
            bestChain: this.bestChain,
        };
    }

    private updateStatus() {
        if (this.status !== 'playing' || !this.simulation.isSettled()) return;
        if (this.simulation.board.isEmpty()) {
            this.status = 'won';
        } else if (this.tapsLeft === 0) {
            this.status = 'lost';
        }
        if (this.status !== 'playing') this.stopwatch.stop();
    }
}
