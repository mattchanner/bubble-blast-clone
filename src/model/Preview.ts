import { Board } from './Board';
import { Direction } from './Direction';
import { Simulation } from './Simulation';

export interface Shot {
    readonly direction: Direction;
    /** On-board cells the bullet passes through before it stops, in order. */
    readonly path: ReadonlyArray<[col: number, row: number]>;
    /** The bubble or stone the bullet hits, or null if it leaves the board or runs out. */
    readonly hit: [col: number, row: number] | null;
}

/**
 * Where the bullets from tapping a cell would go, if the tap pops its bubble.
 * Only the tapped bubble's own bullets are traced, not those of any chain it sets off,
 * though their paths do account for bubbles that the chain clears on the way.
 * Returns an empty list if the tap would not pop anything.
 */
export function previewShots(board: Board, col: number, row: number): Shot[] {
    const sim = new Simulation(board.clone());
    const first = sim.tap(col, row);
    if (first?.kind !== 'pop') return [];

    const shots = new Map<number, { direction: Direction; path: Array<[number, number]>; hit: [number, number] | null }>();
    for (const bullet of sim.getBullets()) shots.set(bullet.id, { direction: bullet.direction, path: [], hit: null });

    const open = new Set(shots.keys());
    for (let i = 0; i < 1000 && open.size > 0 && !sim.isSettled(); i++) {
        const before = sim.board.clone();
        for (const track of sim.step().tracks) {
            const shot = shots.get(track.id);
            if (!shot || !open.has(track.id)) continue;
            const onBoard = before.inBounds(track.toCol, track.toRow);
            if (track.ended) {
                open.delete(track.id);
                if (onBoard && before.get(track.toCol, track.toRow) !== null) shot.hit = [track.toCol, track.toRow];
            } else if (onBoard) {
                shot.path.push([track.toCol, track.toRow]);
            }
        }
    }
    return [...shots.values()];
}
