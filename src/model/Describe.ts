import { Board, Special } from './Board';
import { typeName } from './BubbleType';

/** What a cell holds, in words, for screen readers. */
export function describeCell(board: Board, col: number, row: number): string {
    return `Row ${row + 1}, column ${col + 1}: ${contents(board, col, row)}`;
}

function contents(board: Board, col: number, row: number): string {
    const cell = board.get(col, row);
    if (cell === null) return 'empty';
    if (cell.kind === 'block') return 'stone';
    const special = cell.special === Special.None ? '' : `${cell.special} `;
    return `${typeName(cell.stage)} ${special}bubble${cell.cracked ? ', shell cracked' : ''}`;
}

/** A word of praise for a long chain, or null for an ordinary one. */
export function chainPraise(pops: number): string | null {
    if (pops >= 12) return 'Unbelievable!';
    if (pops >= 8) return 'Amazing!';
    if (pops >= 5) return 'Great!';
    return null;
}
