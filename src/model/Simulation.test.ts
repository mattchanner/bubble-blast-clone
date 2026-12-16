import { describe, expect, it } from 'vitest';
import { Board } from './Board';
import { BubbleType } from './BubbleType';
import { resolveTap, Simulation } from './Simulation';

describe('Simulation', () => {
    it('grows a bubble that is not red when tapped', () => {
        const sim = new Simulation(Board.parse('g'));
        expect(sim.tap(0, 0)).toMatchObject({ kind: 'grow', from: BubbleType.Green, to: BubbleType.Red });
        expect(sim.board.get(0, 0)).toBe(BubbleType.Red);
        expect(sim.isSettled()).toBe(true);
    });

    it('ignores taps on empty cells', () => {
        const sim = new Simulation(Board.parse('.'));
        expect(sim.tap(0, 0)).toBeNull();
    });

    it('pops a red bubble and fires four bullets', () => {
        const sim = new Simulation(Board.parse('...', '.r.', '...'));
        expect(sim.tap(1, 1)).toMatchObject({ kind: 'pop' });
        expect(sim.board.get(1, 1)).toBeNull();
        expect(sim.getBullets()).toHaveLength(4);
    });

    it('moves bullets one cell per step and removes them off the board', () => {
        const sim = new Simulation(Board.parse('r..'));
        sim.tap(0, 0);
        const first = sim.step();
        // North, South and West leave the board straight away; East moves on.
        expect(first.tracks.filter(t => t.ended)).toHaveLength(3);
        expect(sim.getBullets()).toEqual([expect.objectContaining({ col: 1, row: 0 })]);
        sim.step();
        sim.step();
        expect(sim.isSettled()).toBe(true);
    });

    it('lets a bullet hit only the first bubble in its path', () => {
        const { board } = resolveTap(Board.parse('rbb'), 0, 0);
        expect(board.toString()).toBe('.yb');
    });

    it('chains pops across the board', () => {
        const { board, events } = resolveTap(Board.parse('r.r.r', '.....', '....r'), 0, 0);
        expect(board.isEmpty()).toBe(true);
        expect(events.filter(e => e.kind === 'pop')).toHaveLength(4);
        expect(events.filter(e => e.kind === 'pop' && e.chain)).toHaveLength(3);
    });

    it('lets bullets fly through cells emptied earlier in the chain', () => {
        // The first pop clears (1,0); the bullet from (2,0) travels west through it to (0,0).
        const { board } = resolveTap(Board.parse('grr'), 1, 0);
        expect(board.toString()).toBe('...');
    });

    it('does not change the board passed to resolveTap', () => {
        const original = Board.parse('r');
        resolveTap(original, 0, 0);
        expect(original.toString()).toBe('r');
    });
});
