import { Level } from './LevelGenerator';
import { SimEvent, Simulation, StepResult } from './Simulation';
import Stopwatch from './Stopwatch';

export type SessionStatus = 'playing' | 'won' | 'lost';

/**
 * One attempt at a level: the simulation plus the tap budget and stats.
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

    status: SessionStatus = 'playing';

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
            && this.simulation.board.get(col, row) !== null;
    }

    tap(col: number, row: number): SimEvent | null {
        if (!this.canTap(col, row)) return null;
        const event = this.simulation.tap(col, row);
        if (event === null) return null;

        this.tapsLeft--;
        this.tapsUsed++;
        this.currentChain = event.kind === 'pop' ? 1 : 0;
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
