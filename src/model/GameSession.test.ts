import { describe, expect, it } from 'vitest';
import { Board } from './Board';
import { DifficultyLevel } from './Difficulty';
import { GameSession, starsFor, starsInReach } from './GameSession';
import { Level } from './LevelGenerator';

function level(board: Board, taps: number): Level {
    return { ref: { kind: 'numbered', difficulty: DifficultyLevel.Easy, number: 1 }, board, par: taps, parExact: true, taps, solution: [], features: [], gaps: [], guided: false };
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

    it('knows the next tap without searching while the player follows the level solution', () => {
        const session = new GameSession({ ...level(Board.parse('g.b'), 5), solution: [[0, 0], [0, 0], [2, 0], [2, 0], [2, 0]] });
        session.tap(0, 0);
        expect(session.knownHint()).toEqual({ kind: 'tap', taps: [[0, 0], [2, 0], [2, 0], [2, 0]] });
    });

    it('does not offer a known tap when too few taps are left to finish', () => {
        const session = new GameSession({ ...level(Board.parse('g'), 1), solution: [[0, 0], [0, 0]] });
        expect(session.knownHint()).toBeNull();
    });

    it('remembers a hint\'s whole solution, and counts it as help', () => {
        const session = new GameSession(level(Board.parse('g'), 2));
        expect(session.knownHint()).toBeNull();
        session.useHint({ kind: 'tap', taps: [[0, 0], [0, 0]] });
        expect(session.usedHelp()).toBe(true);
        session.tap(0, 0);
        expect(session.knownHint()).toEqual({ kind: 'tap', taps: [[0, 0]] });
    });

    it('does not charge for a hint that had no answer', () => {
        const session = new GameSession(level(Board.parse('g'), 2));
        session.useHint({ kind: 'unsure' });
        expect(session.usedHelp()).toBe(false);
    });
});

describe('starsInReach', () => {
    it('falls as taps are used, and is zero once they run out', () => {
        const inReach = (tapsUsed: number, usedHelp = false) => starsInReach(tapsUsed, 3, 5, usedHelp);
        expect([0, 2, 3, 4, 5].map(n => inReach(n))).toEqual([3, 3, 2, 1, 0]);
        expect(inReach(0, true)).toBe(2);
    });
});
