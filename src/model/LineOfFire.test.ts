import { describe, expect, it } from 'vitest';
import { Board } from './Board';
import { Direction } from './Direction';
import { lineOfFire } from './LineOfFire';

describe('lineOfFire', () => {
    const board = Board.parse('..b.y', '.....', '#...g');

    it('finds the first bubble ahead of each bullet', () => {
        expect(lineOfFire(board, [{ col: 0, row: 0, direction: Direction.East }])).toEqual([[2, 0]]);
        expect(lineOfFire(board, [{ col: 2, row: 0, direction: Direction.SouthEast }])).toEqual([[4, 2]]);
    });

    it('ignores bullets heading for a stone or off the board', () => {
        expect(lineOfFire(board, [
            { col: 0, row: 0, direction: Direction.South },
            { col: 1, row: 0, direction: Direction.South },
        ])).toEqual([]);
    });
});
