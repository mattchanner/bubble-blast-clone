import { Board } from './Board';
import { BubbleType, nextType } from './BubbleType';
import { ALL_DIRECTIONS, Direction, delta } from './Direction';

export interface SimBullet {
    readonly id: number;
    col: number;
    row: number;
    readonly direction: Direction;
}

export type SimEvent =
    | { kind: 'grow'; col: number; row: number; from: BubbleType; to: BubbleType; chain: boolean }
    | { kind: 'pop'; col: number; row: number; chain: boolean };

/** Where one bullet went during a step. `ended` bullets hit a bubble or left the board. */
export interface BulletTrack {
    id: number;
    direction: Direction;
    fromCol: number;
    fromRow: number;
    toCol: number;
    toRow: number;
    ended: boolean;
}

export interface StepResult {
    tracks: BulletTrack[];
    /** What happened when bullets arrived, at the end of the step. */
    events: SimEvent[];
}

/**
 * The game rules, in grid steps. A hit grows a bubble one stage, or pops it if it is Red.
 * A pop fires four bullets from its cell; each step every bullet moves one cell and hits
 * the first bubble it enters. Bullets launched by a pop start moving on the next step.
 */
export class Simulation {

    private bullets: SimBullet[] = [];

    private nextBulletId = 1;

    constructor(public readonly board: Board) {}

    getBullets(): readonly SimBullet[] {
        return this.bullets;
    }

    isSettled() {
        return this.bullets.length === 0;
    }

    /** A player tap on a cell. Returns null if the cell is empty. */
    tap(col: number, row: number): SimEvent | null {
        if (this.board.get(col, row) === null) return null;
        return this.hit(col, row, false);
    }

    step(): StepResult {
        const tracks: BulletTrack[] = [];
        const events: SimEvent[] = [];
        const survivors: SimBullet[] = [];
        const moving = this.bullets;
        this.bullets = [];

        for (const bullet of moving) {
            const [dx, dy] = delta(bullet.direction);
            const track: BulletTrack = {
                id: bullet.id,
                direction: bullet.direction,
                fromCol: bullet.col,
                fromRow: bullet.row,
                toCol: bullet.col + dx,
                toRow: bullet.row + dy,
                ended: false,
            };
            tracks.push(track);
            bullet.col = track.toCol;
            bullet.row = track.toRow;

            if (!this.board.inBounds(bullet.col, bullet.row)) {
                track.ended = true;
            } else if (this.board.get(bullet.col, bullet.row) !== null) {
                track.ended = true;
                events.push(this.hit(bullet.col, bullet.row, true));
            } else {
                survivors.push(bullet);
            }
        }

        // Bullets fired by pops this step were added to this.bullets by hit().
        this.bullets = [...survivors, ...this.bullets];
        return { tracks, events };
    }

    /** Runs steps until no bullets remain. */
    settle(maxSteps = 1000): SimEvent[] {
        const events: SimEvent[] = [];
        for (let i = 0; i < maxSteps && !this.isSettled(); i++) {
            events.push(...this.step().events);
        }
        if (!this.isSettled()) throw new Error('Simulation did not settle');
        return events;
    }

    private hit(col: number, row: number, chain: boolean): SimEvent {
        const type = this.board.get(col, row)!;
        const next = nextType(type);
        if (next !== null) {
            this.board.set(col, row, next);
            return { kind: 'grow', col, row, from: type, to: next, chain };
        }

        this.board.set(col, row, null);
        for (const direction of ALL_DIRECTIONS) {
            this.bullets.push({ id: this.nextBulletId++, col, row, direction });
        }
        return { kind: 'pop', col, row, chain };
    }
}

/** Applies a tap and its whole chain reaction to a copy of the board. */
export function resolveTap(board: Board, col: number, row: number): { board: Board; events: SimEvent[] } {
    const sim = new Simulation(board.clone());
    const first = sim.tap(col, row);
    if (first === null) return { board: sim.board, events: [] };
    return { board: sim.board, events: [first, ...sim.settle()] };
}
