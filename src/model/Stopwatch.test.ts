import { describe, expect, it } from 'vitest';
import Stopwatch, { Timespan } from './Stopwatch';

describe('Timespan.toString', () => {
    it('includes minutes', () => {
        expect(new Timespan(65_000).toString()).toBe('1 minute 5 seconds');
    });

    it('formats larger spans', () => {
        expect(new Timespan(2 * 3_600_000 + 3 * 60_000 + 1000).toString()).toBe('2 hours 3 minutes 1 second');
    });

    it('formats zero', () => {
        expect(new Timespan(0).toString()).toBe('0 seconds');
    });
});

describe('Stopwatch', () => {
    it('freezes when stopped', () => {
        let now = 1000;
        const watch = new Stopwatch(() => now);
        watch.start();
        now = 6000;
        watch.stop();
        now = 60_000;
        expect(watch.elapsed().totalMs).toBe(5000);
    });
});
