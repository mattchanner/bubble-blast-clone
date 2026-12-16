import { describe, expect, it } from 'vitest';
import { Board } from './Board';
import { BubbleType } from './BubbleType';
import { resolveTap, Simulation } from './Simulation';

describe('Simulation', () => {
    it('grows a bubble that is not red when tapped', () => {
        const sim = new Simulation(Board.parse('g'));
        expect(sim.tap(0, 0)).toMatchObject({ kind: 'grow', from: BubbleType.Green, to: BubbleType.Red });
        expect(sim.board.bubbleAt(0, 0)?.stage).toBe(BubbleType.Red);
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

describe('special cells', () => {
    it('cracks a tough bubble before it grows', () => {
        const sim = new Simulation(Board.parse('gt'));
        expect(sim.tap(0, 0)).toMatchObject({ kind: 'crack', stage: BubbleType.Green });
        expect(sim.board.toString()).toBe('gT');
        expect(sim.tap(0, 0)).toMatchObject({ kind: 'grow', to: BubbleType.Red });
        expect(sim.board.toString()).toBe('rt');
    });

    it('cracks tough bubbles with bullets too', () => {
        expect(resolveTap(Board.parse('r.rt'), 0, 0).board.toString()).toBe('..rT');
    });

    it('stops bullets at stones', () => {
        const { board, events } = resolveTap(Board.parse('r#r'), 0, 0);
        expect(board.toString()).toBe('.#r');
        expect(events).toContainEqual(expect.objectContaining({ kind: 'block', col: 1, row: 0 }));
    });

    it('ignores taps on stones', () => {
        expect(new Simulation(Board.parse('#')).tap(0, 0)).toBeNull();
    });

    it('fires diagonal bullets from diagonal bubbles', () => {
        const { board } = resolveTap(Board.parse('r.r', '.rx.', 'r.r'), 1, 1);
        expect(board.isEmpty()).toBe(true);
        // Orthogonal neighbours are not hit by a diagonal pop.
        expect(resolveTap(Board.parse('.r.', 'rrxr', '.r.'), 1, 1).board.toString()).toBe('.r.\nr.r\n.r.');
    });

    it('wraps bullets from wrap bubbles around the board edges', () => {
        // The west bullet is stopped by the stone; the east one leaves the right edge
        // and comes back in from the left to hit the green.
        const { board } = resolveTap(Board.parse('g#.rw.'), 3, 0);
        expect(board.toString()).toBe('r#...');
    });

    it('ends a wrap bullet after one lap', () => {
        const sim = new Simulation(Board.parse('rw'));
        sim.tap(0, 0);
        const steps = sim.settle();
        expect(steps).toEqual([]);
        expect(sim.isSettled()).toBe(true);
    });

    it('wraps vertically and keeps chaining', () => {
        const { board } = resolveTap(Board.parse('r', '.', 'rw'), 0, 2);
        expect(board.isEmpty()).toBe(true);
    });
});
