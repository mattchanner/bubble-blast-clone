import { Board, bubble, Special } from './Board';
import { BubbleType, nextType } from './BubbleType';
import { DIAGONAL, Direction, delta, ORTHOGONAL } from './Direction';

export interface SimBullet {
    readonly id: number;
    col: number;
    row: number;
    readonly direction: Direction;
    /** Wraps to the other side of the board instead of leaving it. */
    readonly wrap: boolean;
    /** Wrap bullets only: steps left before the bullet has gone all the way round. */
    stepsLeft: number;
}

export type SimEvent =
    | { kind: 'grow'; col: number; row: number; from: BubbleType; to: BubbleType; chain: boolean }
    | { kind: 'crack'; col: number; row: number; stage: BubbleType; chain: boolean }
    | { kind: 'pop'; col: number; row: number; special: Special; chain: boolean }
    | { kind: 'block'; col: number; row: number; chain: true };

/**
 * Where one bullet went during a step. Positions may be just off the board when a
 * wrapping bullet crosses an edge. `ended` bullets hit something or left the board.
 */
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
 * The game rules, in grid steps. A hit grows a bubble one stage (or cracks a tough
 * bubble's shell first), or pops it if it is Red. A pop fires four bullets from its cell;
 * each step every bullet moves one cell and hits the first bubble or stone it enters.
 * Bullets launched by a pop start moving on the next step.
 */
export class Simulation {

    private bullets: SimBullet[] = [];

    private nextBulletId = 1;

    constructor(private currentBoard: Board) {}

    get board(): Board {
        return this.currentBoard;
    }

    /** Replaces the board and drops any bullets in flight (used by undo). */
    reset(board: Board) {
        this.currentBoard = board;
        this.bullets = [];
    }

    getBullets(): readonly SimBullet[] {
        return this.bullets;
    }

    isSettled() {
        return this.bullets.length === 0;
    }

    /** A player tap on a cell. Returns null unless the cell holds a bubble. */
    tap(col: number, row: number): SimEvent | null {
        if (this.board.bubbleAt(col, row) === null) return null;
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

            if (bullet.wrap) {
                bullet.stepsLeft--;
                if (bullet.stepsLeft <= 0) {
                    track.ended = true;
                    continue;
                }
            }

            if (!this.board.inBounds(bullet.col, bullet.row)) {
                if (bullet.wrap) {
                    // Park it just off the opposite edge; next step it re-enters the board.
                    if (bullet.col >= this.board.cols) bullet.col = -1;
                    else if (bullet.col < 0) bullet.col = this.board.cols;
                    if (bullet.row >= this.board.rows) bullet.row = -1;
                    else if (bullet.row < 0) bullet.row = this.board.rows;
                    survivors.push(bullet);
                } else {
                    track.ended = true;
                }
                continue;
            }

            const cell = this.board.get(bullet.col, bullet.row);
            if (cell === null) {
                survivors.push(bullet);
            } else if (cell.kind === 'block') {
                track.ended = true;
                events.push({ kind: 'block', col: bullet.col, row: bullet.row, chain: true });
            } else {
                track.ended = true;
                events.push(this.hit(bullet.col, bullet.row, true));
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
        const cell = this.board.bubbleAt(col, row)!;

        if (cell.special === Special.Tough && !cell.cracked) {
            this.board.set(col, row, bubble(cell.stage, cell.special, true));
            return { kind: 'crack', col, row, stage: cell.stage, chain };
        }

        const next = nextType(cell.stage);
        if (next !== null) {
            this.board.set(col, row, bubble(next, cell.special, false));
            return { kind: 'grow', col, row, from: cell.stage, to: next, chain };
        }

        this.board.set(col, row, null);
        const wrap = cell.special === Special.Wrap;
        const directions = cell.special === Special.Diagonal ? DIAGONAL : ORTHOGONAL;
        for (const direction of directions) {
            const horizontal = direction === Direction.East || direction === Direction.West;
            this.bullets.push({
                id: this.nextBulletId++,
                col,
                row,
                direction,
                wrap,
                // One lap: across the board, one step off the edge, and back to the start.
                stepsLeft: (horizontal ? this.board.cols : this.board.rows) + 1,
            });
        }
        return { kind: 'pop', col, row, special: cell.special, chain };
    }
}

/** Applies a tap and its whole chain reaction to a copy of the board. */
export function resolveTap(board: Board, col: number, row: number): { board: Board; events: SimEvent[] } {
    const sim = new Simulation(board.clone());
    const first = sim.tap(col, row);
    if (first === null) return { board: sim.board, events: [] };
    return { board: sim.board, events: [first, ...sim.settle()] };
}
