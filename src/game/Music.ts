import { scaleStep } from './Scale';

/** Chords as semitones from C3, one per bar: C, Am7, F, G. */
const CHORDS = [[0, 7, 16], [-3, 7, 12], [-7, 5, 9], [-5, 2, 11]];
const C3 = 130.81;
const BAR_S = 6;
/** How far ahead notes are handed to the audio clock. */
const LOOKAHEAD_S = 3;

/** Slow, quiet, endless background music: a soft chord each bar with a few drips over it. */
export class Music {

    private readonly out: GainNode;
    private timer = 0;
    private nextBar = 0;
    private bar = 0;

    constructor(private readonly ctx: AudioContext) {
        this.out = ctx.createGain();
        this.out.gain.value = 0;
        this.out.connect(ctx.destination);
    }

    start() {
        if (this.timer) return;
        this.nextBar = this.ctx.currentTime + 0.1;
        this.fadeTo(1);
        this.schedule();
        this.timer = window.setInterval(() => this.schedule(), 1000);
    }

    stop() {
        if (!this.timer) return;
        window.clearInterval(this.timer);
        this.timer = 0;
        this.fadeTo(0);
    }

    private fadeTo(level: number) {
        const { gain } = this.out;
        gain.cancelScheduledValues(this.ctx.currentTime);
        gain.setTargetAtTime(level, this.ctx.currentTime, 0.4);
    }

    private schedule() {
        // After a pause (a hidden tab), carry on from now instead of catching up.
        this.nextBar = Math.max(this.nextBar, this.ctx.currentTime);
        while (this.nextBar < this.ctx.currentTime + LOOKAHEAD_S) {
            const chord = CHORDS[this.bar % CHORDS.length];
            for (const semitones of chord) {
                this.note(C3 * 2 ** (semitones / 12), this.nextBar, BAR_S * 1.2, 0.035, BAR_S * 0.35);
            }
            for (let beat = 1; beat < 6; beat++) {
                if (Math.random() < 0.45) continue;
                const pitch = C3 * 4 * 2 ** (scaleStep(Math.floor(Math.random() * 8)) / 12);
                this.note(pitch, this.nextBar + beat * (BAR_S / 6), 1.6, 0.022, 0.02);
            }
            this.bar++;
            this.nextBar += BAR_S;
        }
    }

    private note(freq: number, start: number, duration: number, volume: number, attack: number) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(volume, start + attack);
        gain.gain.linearRampToValueAtTime(0, start + duration);
        osc.connect(gain).connect(this.out);
        osc.start(start);
        osc.stop(start + duration);
    }
}
