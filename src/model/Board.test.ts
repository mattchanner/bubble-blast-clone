import { describe, expect, it } from 'vitest';
import { BLOCK, Board, bubble, hitsToClear, Special } from './Board';
import { BubbleType } from './BubbleType';

describe('Board', () => {
    it('parses and prints every kind of cell', () => {
        const text = 'b.y#g\nrtgTbxyw.';
        const board = Board.parse(...text.split('\n'));
        expect(board.cols).toBe(5);
        expect(board.toString()).toBe(text);
        expect(board.get(3, 0)).toBe(BLOCK);
        expect(board.get(0, 1)).toEqual(bubble(BubbleType.Red, Special.Tough));
        expect(board.get(1, 1)).toEqual(bubble(BubbleType.Green, Special.Tough, true));
        expect(board.get(2, 1)).toEqual(bubble(BubbleType.Blue, Special.Diagonal));
        expect(board.get(3, 1)).toEqual(bubble(BubbleType.Yellow, Special.Wrap));
    });

    it('rejects rows of different widths', () => {
        expect(() => Board.parse('rr', 'r')).toThrow();
    });

    it('counts stones as neither bubbles nor work left', () => {
        const board = Board.parse('#.#', '.r.');
        expect(board.count()).toBe(1);
        expect(board.occupied()).toEqual([[1, 1]]);
        expect(Board.parse('#.#').isEmpty()).toBe(true);
    });

    it('lists the features on the board', () => {
        expect([...Board.parse('r#bt.', 'gxyw..').features()].sort())
            .toEqual(['block', Special.Diagonal, Special.Tough, Special.Wrap].sort());
        expect(Board.parse('rgb').features().size).toBe(0);
    });

    it('counts two hits per stage for tough bubbles', () => {
        expect(hitsToClear(bubble(BubbleType.Red))).toBe(1);
        expect(hitsToClear(bubble(BubbleType.Red, Special.Tough))).toBe(2);
        expect(hitsToClear(bubble(BubbleType.Red, Special.Tough, true))).toBe(1);
        expect(hitsToClear(bubble(BubbleType.Blue, Special.Tough))).toBe(8);
    });
});
