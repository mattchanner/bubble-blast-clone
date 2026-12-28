import { describe, expect, it } from 'vitest';
import { dateKey, formatDate, previousDay, shareText } from './Daily';

describe('daily dates', () => {
    it('uses the player\'s own calendar date', () => {
        expect(dateKey(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
    });

    it('steps back over month, year and leap-day boundaries', () => {
        expect(previousDay('2027-01-01')).toBe('2026-12-31');
        expect(previousDay('2028-03-01')).toBe('2028-02-29');
    });

    it('formats a date for reading', () => {
        expect(formatDate('2026-12-28')).toBe('28 Dec 2026');
    });
});

describe('shareText', () => {
    it('summarises the result without giving the solution away', () => {
        expect(shareText({ date: '2026-12-28', stars: 2, tapsUsed: 6, par: 5, bestChain: 7, streak: 3, url: 'https://example.com/' }))
            .toBe('Bubble Blast daily, 28 Dec 2026\n★★☆ 6 taps (par 5)\nBest chain 7 · 3-day streak\nhttps://example.com/');
    });

    it('leaves out a streak of one', () => {
        expect(shareText({ date: '2026-12-28', stars: 3, tapsUsed: 1, par: 1, bestChain: 4, streak: 1, url: 'u' }))
            .toBe('Bubble Blast daily, 28 Dec 2026\n★★★ 1 tap (par 1)\nBest chain 4\nu');
    });
});
