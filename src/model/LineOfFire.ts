import { Board, isBubble } from './Board';
import { delta, Direction } from './Direction';

/** The first bubble ahead of each bullet, as the board stands now. */
export function lineOfFire(
    board: Board,
    bullets: ReadonlyArray<{ readonly col: number; readonly row: number; readonly direction: Direction }>,
): Array<[col: number, row: number]> {
    const targets: Array<[number, number]> = [];
    for (const { col, row, direction } of bullets) {
        const [dx, dy] = delta(direction);
        for (let x = col + dx, y = row + dy; board.inBounds(x, y); x += dx, y += dy) {
            const cell = board.get(x, y);
            if (cell === null) continue;
            if (isBubble(cell)) targets.push([x, y]);
            break;
        }
    }
    return targets;
}
