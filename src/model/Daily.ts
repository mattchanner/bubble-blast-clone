import type { Stars } from './GameSession';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The player's own calendar date as YYYY-MM-DD, which names that day's puzzle. */
export function dateKey(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function previousDay(key: string): string {
    const [year, month, day] = key.split('-').map(Number);
    return dateKey(new Date(year, month - 1, day - 1));
}

export function formatDate(key: string): string {
    const [year, month, day] = key.split('-').map(Number);
    return `${day} ${MONTHS[month - 1]} ${year}`;
}

export interface DailyResult {
    date: string;
    stars: Stars;
    tapsUsed: number;
    par: number;
    bestChain: number;
    streak: number;
    url: string;
}

/** A result to paste to friends. It says how it went, not how it was done. */
export function shareText({ date, stars, tapsUsed, par, bestChain, streak, url }: DailyResult): string {
    return [
        `Bubble Blast daily, ${formatDate(date)}`,
        `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} ${tapsUsed} ${tapsUsed === 1 ? 'tap' : 'taps'} (par ${par})`,
        `Best chain ${bestChain}${streak > 1 ? ` · ${streak}-day streak` : ''}`,
        url,
    ].join('\n');
}
