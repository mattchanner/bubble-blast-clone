import { Music } from './Music';
import { chainNote } from './Scale';

/** Small synthesised sound effects and music, so the game ships without audio files. */
export class Sound {

    private context: AudioContext | null = null;
    private music: Music | null = null;

    constructor(private muted: boolean, private wantsMusic: boolean) {
        document.addEventListener('visibilitychange', () => {
            if (!this.context) return;
            if (document.hidden) void this.context.suspend();
            else if (!this.muted) void this.context.resume();
        });
    }

    setMuted(muted: boolean) {
        this.muted = muted;
        this.updateMusic();
    }

    setMusic(on: boolean) {
        this.wantsMusic = on;
        this.updateMusic();
    }

    isMuted() {
        return this.muted;
    }

    /** Browsers only allow audio after a user gesture: call this from one. */
    unlock() {
        if (this.muted) return;
        if (!this.context) {
            const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (!Ctor) return;
            this.context = new Ctor();
        }
        if (this.context.state === 'suspended') void this.context.resume();
        this.updateMusic();
    }

    private updateMusic() {
        if (this.wantsMusic && !this.muted && this.context) {
            this.music ??= new Music(this.context);
            this.music.start();
        } else {
            this.music?.stop();
        }
    }

    grow(stage: number) {
        this.tone(320 + stage * 90, 0.07, 'sine', 0.18, 1.4);
    }

    /** Pops in a chain climb a scale. */
    pop(chainIndex: number) {
        const note = chainNote(chainIndex);
        this.noise(0.05, 0.1);
        this.tone(note, 0.22, 'triangle', 0.22, 1);
        this.tone(note * 2, 0.1, 'sine', 0.06, 1);
    }

    /** A tough bubble's shell cracking. */
    crack() {
        this.tone(1400, 0.05, 'square', 0.08, 0.6);
        this.noise(0.04, 0.1);
    }

    /** A bullet hitting a stone. */
    thud() {
        this.tone(140, 0.09, 'sine', 0.25, 0.5);
    }

    win() {
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.22, 1, i * 0.11));
    }

    /** The nth star landing on the result panel. */
    star(n: number) {
        this.tone(chainNote(4 + n * 2), 0.3, 'triangle', 0.22, 1);
        this.noise(0.03, 0.08);
    }

    lose() {
        [392, 330, 262].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.2, 0.9, i * 0.16));
    }

    private tone(freq: number, duration: number, type: OscillatorType, volume: number, slide: number, delay = 0) {
        const ctx = this.ready();
        if (!ctx) return;
        const start = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        osc.frequency.exponentialRampToValueAtTime(freq * slide, start + duration);
        gain.gain.setValueAtTime(volume, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration + 0.02);
    }

    private noise(duration: number, volume: number) {
        const ctx = this.ready();
        if (!ctx) return;
        const length = Math.floor(ctx.sampleRate * duration);
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        gain.gain.value = volume;
        source.buffer = buffer;
        source.connect(gain).connect(ctx.destination);
        source.start();
    }

    private ready() {
        if (this.muted || !this.context || this.context.state !== 'running') return null;
        return this.context;
    }
}
