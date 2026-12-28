import { describe, expect, it } from 'vitest';
import { Board } from './Board';
import { chainPraise, describeCell } from './Describe';

describe('describeCell', () => {
    const board = Board.parse('b.#', 'rtgTrw', 'rx r y');

    it('names the position and what is there', () => {
        expect(describeCell(board, 0, 0)).toBe('Row 1, column 1: blue bubble');
        expect(describeCell(board, 1, 0)).toBe('Row 1, column 2: empty');
        expect(describeCell(board, 2, 0)).toBe('Row 1, column 3: stone');
    });

    it('names special bubbles and the state of a shell', () => {
        expect(describeCell(board, 0, 1)).toBe('Row 2, column 1: red tough bubble');
        expect(describeCell(board, 1, 1)).toBe('Row 2, column 2: green tough bubble, shell cracked');
        expect(describeCell(board, 2, 1)).toBe('Row 2, column 3: red wrap bubble');
        expect(describeCell(board, 0, 2)).toBe('Row 3, column 1: red diagonal bubble');
    });
});

describe('chainPraise', () => {
    it('only praises long chains, and more for longer ones', () => {
        expect(chainPraise(4)).toBeNull();
        expect(chainPraise(5)).toBe('Great!');
        expect(chainPraise(9)).toBe('Amazing!');
        expect(chainPraise(20)).toBe('Unbelievable!');
    });
});
