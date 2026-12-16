/** Small synthesised sound effects, so the game ships without audio files. */
export class Sound {

    private context: AudioContext | null = null;

    constructor(private muted: boolean) {}

    setMuted(muted: boolean) {
        this.muted = muted;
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
    }

    grow(stage: number) {
        this.tone(320 + stage * 90, 0.07, 'sine', 0.18, 1.4);
    }

    /** Pops in a chain rise in pitch. */
    pop(chainIndex: number) {
        const base = 520 * Math.pow(1.0595, Math.min(chainIndex, 24) * 2);
        this.tone(base, 0.12, 'triangle', 0.25, 0.35);
        this.noise(0.06, 0.12);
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
