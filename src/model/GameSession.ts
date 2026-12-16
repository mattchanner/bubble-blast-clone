import { Board } from './Board';
import { Level } from './LevelGenerator';
import { SimEvent, Simulation, StepResult } from './Simulation';
import { bestSolution, solveExact, Tap } from './Solver';
import Stopwatch from './Stopwatch';

export type SessionStatus = 'playing' | 'won' | 'lost';

export type Stars = 1 | 2 | 3;

export type HintResult =
    | { kind: 'tap'; tap: Tap }
    /** The board can no longer be cleared with the taps left. */
    | { kind: 'stuck' };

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

    constructor(readonly level: Level, now?: () => number) {
        this.simulation = new Simulation(level.board.clone());
        this.tapsLeft = level.taps;
        this.stopwatch = new Stopwatch(now);
        this.stopwatch.start();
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

    /** Suggests the next tap of a solution that fits in the taps left. */
    hint(): HintResult | null {
        if (this.status !== 'playing' || !this.simulation.isSettled()) return null;
        this.hintsUsed++;
        const board = this.simulation.board;
        const exact = solveExact(board, this.tapsLeft, 40_000);
        if (exact.kind === 'solved') return { kind: 'tap', tap: exact.taps[0] };
        if (exact.kind === 'impossible') return { kind: 'stuck' };
        const fallback = bestSolution(board, 0).taps;
        return fallback.length <= this.tapsLeft ? { kind: 'tap', tap: fallback[0] } : { kind: 'stuck' };
    }

    usedHelp() {
        return this.hintsUsed > 0 || this.undosUsed > 0;
    }

    /** Stars earned, once the level is won. */
    stars(): Stars | null {
        if (this.status !== 'won') return null;
        return starsFor(this.tapsUsed, this.level.par, this.usedHelp());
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
