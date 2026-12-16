export default class Stopwatch {

    private startTime: number | null = null;

    private endTime: number | null = null;

    constructor(private readonly now: () => number = () => Date.now()) {}

    start() {
        this.startTime = this.now();
        this.endTime = null;
    }

    stop() {
        if (this.startTime !== null && this.endTime === null) {
            this.endTime = this.now();
        }
    }

    /** Carries on timing after stop(), as if it had never stopped. */
    resume() {
        if (this.startTime !== null && this.endTime !== null) {
            this.startTime += this.now() - this.endTime;
            this.endTime = null;
        }
    }

    elapsed() {
        if (this.startTime === null) return new Timespan(0);
        const end = this.endTime ?? this.now();
        return new Timespan(end - this.startTime);
    }
}

export class Timespan {

    public readonly days: number;
    public readonly hours: number;
    public readonly minutes: number;
    public readonly seconds: number;

    constructor(public readonly totalMs: number) {
        let remaining = Math.max(0, totalMs);
        this.days = Math.floor(remaining / 86_400_000);
        remaining -= this.days * 86_400_000;
        this.hours = Math.floor(remaining / 3_600_000);
        remaining -= this.hours * 3_600_000;
        this.minutes = Math.floor(remaining / 60_000);
        remaining -= this.minutes * 60_000;
        this.seconds = Math.floor(remaining / 1000);
    }

    toString() {
        const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
        const parts: string[] = [];
        if (this.days > 0) parts.push(plural(this.days, 'day'));
        if (this.hours > 0) parts.push(plural(this.hours, 'hour'));
        if (this.minutes > 0) parts.push(plural(this.minutes, 'minute'));
        parts.push(plural(this.seconds, 'second'));
        return parts.join(' ');
    }
}
