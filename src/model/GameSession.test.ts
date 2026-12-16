import { describe, expect, it } from 'vitest';
import { Board } from './Board';
import { DifficultyLevel } from './Difficulty';
import { GameSession, starsFor } from './GameSession';
import { Level } from './LevelGenerator';

function level(board: Board, taps: number): Level {
    return { difficulty: DifficultyLevel.Easy, number: 1, board, par: taps, parExact: true, taps, solution: [], features: [], guided: false };
}

function settle(session: GameSession) {
    while (!session.simulation.isSettled()) session.step();
}

describe('GameSession', () => {
    it('is won once the board is cleared and bullets have settled', () => {
        const session = new GameSession(level(Board.parse('r.r'), 1));
        session.tap(0, 0);
        expect(session.status).toBe('playing');
        settle(session);
        expect(session.status).toBe('won');
        expect(session.chainPops).toBe(1);
        expect(session.bestChain).toBe(2);
    });

    it('is lost when taps run out with bubbles left', () => {
        const session = new GameSession(level(Board.parse('b'), 2));
        session.tap(0, 0);
        session.tap(0, 0);
        expect(session.status).toBe('lost');
        expect(session.tap(0, 0)).toBeNull();
    });

    it('refuses taps while a chain reaction is running', () => {
        const session = new GameSession(level(Board.parse('r...b'), 3));
        session.tap(0, 0);
        expect(session.tap(4, 0)).toBeNull();
        expect(session.tapsLeft).toBe(2);
    });

    it('does not keep the original level board in play', () => {
        const board = Board.parse('r');
        const session = new GameSession(level(board, 1));
        session.tap(0, 0);
        expect(board.toString()).toBe('r');
    });

    it('awards stars by taps over par, capped at two when help was used', () => {
        expect(starsFor(3, 3, false)).toBe(3);
        expect(starsFor(4, 3, false)).toBe(2);
        expect(starsFor(6, 3, false)).toBe(1);
        expect(starsFor(3, 3, true)).toBe(2);
        expect(starsFor(6, 3, true)).toBe(1);
    });

    it('reports stars once won', () => {
        const session = new GameSession({ ...level(Board.parse('g'), 3), par: 2 });
        session.tap(0, 0);
        expect(session.stars()).toBeNull();
        session.tap(0, 0);
        settle(session);
        expect(session.stars()).toBe(3);
    });

    it('undoes a tap, including a losing one', () => {
        const session = new GameSession(level(Board.parse('y'), 1));
        session.tap(0, 0);
        expect(session.status).toBe('lost');
        expect(session.undo()).toBe(true);
        expect(session.status).toBe('playing');
        expect(session.tapsLeft).toBe(1);
        expect(session.tapsUsed).toBe(0);
        expect(session.simulation.board.toString()).toBe('y');
        expect(session.usedHelp()).toBe(true);
        expect(session.undo()).toBe(false);
    });

    it('does not undo mid-chain or after winning', () => {
        const session = new GameSession(level(Board.parse('r.r'), 2));
        session.tap(0, 0);
        expect(session.undo()).toBe(false);
        settle(session);
        expect(session.status).toBe('won');
        expect(session.undo()).toBe(false);
    });

    it('hints a tap that leads to a solution within the taps left', () => {
        const session = new GameSession(level(Board.parse('.....', '.r.g.', '.....', '.r...'), 2));
        const hint = session.hint();
        expect(hint?.kind).toBe('tap');
        if (hint?.kind !== 'tap') return;
        session.tap(...hint.tap);
        settle(session);
        const second = session.hint();
        expect(second?.kind).toBe('tap');
        if (second?.kind !== 'tap') return;
        session.tap(...second.tap);
        settle(session);
        expect(session.status).toBe('won');
        expect(session.hintsUsed).toBe(2);
    });

    it('says when the board can no longer be cleared', () => {
        const session = new GameSession(level(Board.parse('b'), 3));
        expect(session.hint()).toEqual({ kind: 'stuck' });
    });
});
