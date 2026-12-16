import { describe, expect, it } from 'vitest';
import { Board } from './Board';
import { DifficultyLevel } from './Difficulty';
import { GameSession } from './GameSession';
import { Level } from './LevelGenerator';

function level(board: Board, taps: number): Level {
    return { difficulty: DifficultyLevel.Easy, number: 1, board, par: taps, taps, solution: [] };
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
});
