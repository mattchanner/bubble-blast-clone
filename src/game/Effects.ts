import { chainPraise } from '../model/Describe';
import { svgEl } from './svg';

interface Effect {
    /** Returns false when finished. */
    update(now: number, dt: number): boolean;
    destroy(): void;
}

/** Short-lived visual effects: pop bursts, shell chips and stone sparks. */
export class Effects {

    private effects: Effect[] = [];

    constructor(private readonly layer: SVGGElement) {}

    pop(x: number, y: number, colour: string, radius: number, now: number, chainIndex = 0) {
        this.effects.push(new Ring(this.layer, x, y, colour, radius, now));
        // Pops deeper into a chain burst harder.
        const count = 10 + Math.min(chainIndex, 10);
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
            const speed = (0.15 + Math.random() * 0.2) * (1 + Math.min(chainIndex, 10) * 0.05);
            this.effects.push(new Particle(this.layer, x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, colour, now));
        }
    }

    /** Chips flying off a tough bubble's shell when it cracks. */
    crack(x: number, y: number, radius: number, now: number) {
        for (let i = 0; i < 6; i++) {
            const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
            const speed = 0.12 + Math.random() * 0.12;
            const px = x + Math.cos(angle) * radius;
            const py = y + Math.sin(angle) * radius;
            this.effects.push(new Particle(this.layer, px, py, Math.cos(angle) * speed, Math.sin(angle) * speed, '#f4f6fb', now));
        }
    }

    /** A bullet stopped by a stone. */
    spark(x: number, y: number, now: number) {
        this.effects.push(new Ring(this.layer, x, y, '#e8ebf2', 30, now));
    }

    update(now: number, dt: number) {
        this.effects = this.effects.filter(effect => {
            if (effect.update(now, dt)) return true;
            effect.destroy();
            return false;
        });
    }

    isBusy() {
        return this.effects.length > 0;
    }

    clear() {
        for (const effect of this.effects) effect.destroy();
        this.effects = [];
    }
}

class Ring implements Effect {
    private readonly el: SVGCircleElement;
    constructor(parent: SVGGElement, x: number, y: number, colour: string, private readonly radius: number, private readonly start: number) {
        this.el = svgEl('circle', { cx: x, cy: y, r: radius, fill: 'none', stroke: colour, 'stroke-width': 6 }, parent);
    }
    update(now: number) {
        const t = (now - this.start) / 300;
        if (t >= 1) return false;
        this.el.setAttribute('r', String(this.radius * (1 + t * 0.8)));
        this.el.setAttribute('opacity', String(1 - t));
        this.el.setAttribute('stroke-width', String(6 * (1 - t) + 1));
        return true;
    }
    destroy() { this.el.remove(); }
}

class Particle implements Effect {
    private readonly el: SVGCircleElement;
    constructor(parent: SVGGElement, private x: number, private y: number, private vx: number, private vy: number, colour: string, private readonly start: number) {
        this.el = svgEl('circle', { cx: x, cy: y, r: 6 + Math.random() * 4, fill: colour }, parent);
    }
    update(now: number, dt: number) {
        const t = (now - this.start) / 500;
        if (t >= 1) return false;
        this.vy += 0.0008 * dt;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.el.setAttribute('cx', this.x.toFixed(1));
        this.el.setAttribute('cy', this.y.toFixed(1));
        this.el.setAttribute('opacity', String(1 - t));
        return true;
    }
    destroy() { this.el.remove(); }
}

const PULSE_PERIOD_MS = 900;

/** A pulsing ring marking a cell to tap (hints and guided levels). */
export class CellHighlight {

    private readonly el: SVGCircleElement;
    private visibleSince: number | null = null;

    constructor(parent: SVGElement, private readonly radius: number) {
        this.el = svgEl('circle', { class: 'cell-highlight', r: radius, display: 'none' }, parent);
    }

    show(x: number, y: number, now: number) {
        this.el.setAttribute('cx', String(x));
        this.el.setAttribute('cy', String(y));
        this.el.removeAttribute('display');
        this.visibleSince = now;
    }

    hide() {
        this.el.setAttribute('display', 'none');
        this.visibleSince = null;
    }

    isVisible() {
        return this.visibleSince !== null;
    }

    update(now: number) {
        if (this.visibleSince === null) return;
        const t = ((now - this.visibleSince) % PULSE_PERIOD_MS) / PULSE_PERIOD_MS;
        const wave = (1 - Math.cos(t * Math.PI * 2)) / 2;
        this.el.setAttribute('r', (this.radius * (1 + wave * 0.12)).toFixed(1));
        this.el.setAttribute('opacity', (1 - wave * 0.5).toFixed(2));
    }
}

const BANNER_HOLD_MS = 700;
const BANNER_FADE_MS = 300;
const BANNER_PULSE_MS = 180;

/** One "Chain ×n" label that counts up during a chain reaction, with praise for long ones, then fades away. */
export class ChainBanner {

    private readonly el: SVGGElement;
    private readonly count: SVGTextElement;
    private readonly praise: SVGTextElement;
    private size = 1;
    private lastUpdate = -Infinity;

    constructor(parent: SVGElement, private readonly x: number, private readonly y: number) {
        this.el = svgEl('g', { class: 'chain-banner', opacity: 0 }, parent);
        const line = { x, 'text-anchor': 'middle', 'dominant-baseline': 'middle' };
        this.count = svgEl('text', { ...line, y }, this.el);
        this.praise = svgEl('text', { ...line, y: y + 58, class: 'chain-praise' }, this.el);
    }

    show(count: number, now: number) {
        this.count.textContent = `Chain ×${count}`;
        this.praise.textContent = chainPraise(count) ?? '';
        this.size = 1 + Math.min(count, 12) * 0.02;
        this.lastUpdate = now;
    }

    isVisible(now: number) {
        return now - this.lastUpdate < BANNER_HOLD_MS + BANNER_FADE_MS + 50;
    }

    update(now: number) {
        const age = now - this.lastUpdate;
        const opacity = age < BANNER_HOLD_MS ? 1 : Math.max(0, 1 - (age - BANNER_HOLD_MS) / BANNER_FADE_MS);
        const pulse = this.size * (age < BANNER_PULSE_MS ? 1 + 0.25 * (1 - age / BANNER_PULSE_MS) : 1);
        this.el.setAttribute('opacity', opacity.toFixed(2));
        this.el.setAttribute('transform', `translate(${this.x} ${this.y}) scale(${pulse.toFixed(3)}) translate(${-this.x} ${-this.y})`);
    }
}
