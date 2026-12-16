import { describe, expect, it } from 'vitest';
import { Board } from './Board';
import { Direction } from './Direction';
import { previewShots } from './Preview';

const byDirection = (shots: ReturnType<typeof previewShots>, direction: Direction) =>
    shots.find(s => s.direction === direction)!;

describe('previewShots', () => {
    it('is empty when the tap would not pop', () => {
        expect(previewShots(Board.parse('g.r'), 0, 0)).toEqual([]);
        expect(previewShots(Board.parse('rt'), 0, 0)).toEqual([]);
    });

    it('traces each bullet to the first bubble or stone it hits', () => {
        const shots = previewShots(Board.parse(
            '..b..',
            '.....',
            '#.r..',
        ), 2, 2);
        expect(shots).toHaveLength(4);
        expect(byDirection(shots, Direction.North)).toEqual({ direction: Direction.North, path: [[2, 1]], hit: [2, 0] });
        expect(byDirection(shots, Direction.West)).toEqual({ direction: Direction.West, path: [[1, 2]], hit: [0, 2] });
        expect(byDirection(shots, Direction.East)).toEqual({ direction: Direction.East, path: [[3, 2], [4, 2]], hit: null });
        expect(byDirection(shots, Direction.South)).toEqual({ direction: Direction.South, path: [], hit: null });
    });

    it('fires diagonally from diagonal bubbles', () => {
        const shots = previewShots(Board.parse('b..', '.rx.', '...'), 1, 1);
        expect(shots.map(s => s.direction).sort()).toEqual([Direction.NorthEast, Direction.NorthWest, Direction.SouthEast, Direction.SouthWest]);
        expect(byDirection(shots, Direction.NorthWest).hit).toEqual([0, 0]);
    });

    it('follows wrap bullets round the edge', () => {
        const shots = previewShots(Board.parse('b.rw..'), 2, 0);
        // East: off the right edge and back in on the left, hitting the blue bubble.
        expect(byDirection(shots, Direction.East)).toEqual({ direction: Direction.East, path: [[3, 0], [4, 0]], hit: [0, 0] });
    });
});
