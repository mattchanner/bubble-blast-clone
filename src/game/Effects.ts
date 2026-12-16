import { svgEl } from './svg';

interface Effect {
    /** Returns false when finished. */
    update(now: number, dt: number): boolean;
    destroy(): void;
}

/** Short-lived visual effects: pop bursts. */
export class Effects {

    private effects: Effect[] = [];

    constructor(private readonly layer: SVGGElement) {}

    pop(x: number, y: number, colour: string, radius: number, now: number) {
        this.effects.push(new Ring(this.layer, x, y, colour, radius, now));
        const count = 10;
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
            const speed = 0.15 + Math.random() * 0.2;
            this.effects.push(new Particle(this.layer, x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, colour, now));
        }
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

const BANNER_HOLD_MS = 700;
const BANNER_FADE_MS = 300;
const BANNER_PULSE_MS = 180;

/** One "Chain ×n" label that counts up during a chain reaction, then fades away. */
export class ChainBanner {

    private readonly el: SVGTextElement;
    private lastUpdate = -Infinity;

    constructor(parent: SVGElement, private readonly x: number, private readonly y: number) {
        this.el = svgEl('text', {
            x, y, class: 'chain-banner', 'text-anchor': 'middle', 'dominant-baseline': 'middle', opacity: 0,
        }, parent);
    }

    show(count: number, now: number) {
        this.el.textContent = `Chain ×${count}`;
        this.lastUpdate = now;
    }

    update(now: number) {
        const age = now - this.lastUpdate;
        const opacity = age < BANNER_HOLD_MS ? 1 : Math.max(0, 1 - (age - BANNER_HOLD_MS) / BANNER_FADE_MS);
        const pulse = age < BANNER_PULSE_MS ? 1 + 0.25 * (1 - age / BANNER_PULSE_MS) : 1;
        this.el.setAttribute('opacity', opacity.toFixed(2));
        this.el.setAttribute('transform', `translate(${this.x} ${this.y}) scale(${pulse.toFixed(3)}) translate(${-this.x} ${-this.y})`);
    }
}
