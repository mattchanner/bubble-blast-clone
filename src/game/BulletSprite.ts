import { delta, Direction } from '../model/Direction';
import { BULLET_GRADIENT, WRAP_BULLET_GRADIENT } from './Defs';
import { svgEl } from './svg';

const TRAIL_LENGTH = 95;

/** A bright droplet with a tail that streams out behind it. */
export class BulletSprite {

    private readonly group: SVGGElement;
    private readonly trail: SVGPathElement;
    private readonly angle: number;
    private origin: [x: number, y: number] | null = null;

    constructor(parent: SVGGElement, direction: Direction, wrap: boolean) {
        const [dx, dy] = delta(direction);
        this.angle = Math.atan2(dy, dx) * 180 / Math.PI;
        this.group = svgEl('g', {}, parent);
        this.trail = svgEl('path', {
            d: `M 0 -13 L ${-TRAIL_LENGTH} 0 L 0 13 Z`,
            fill: wrap ? '#6ff0ff' : '#ffe27a',
            opacity: 0.45,
        }, this.group);
        svgEl('path', {
            d: 'M 20 0 C 20 11 11 17 2 17 C -9 17 -18 8 -28 0 C -18 -8 -9 -17 2 -17 C 11 -17 20 -11 20 0 Z',
            fill: `url(#${wrap ? WRAP_BULLET_GRADIENT : BULLET_GRADIENT})`,
            stroke: '#1b1145',
            'stroke-width': 4,
        }, this.group);
    }

    moveTo(x: number, y: number) {
        this.origin ??= [x, y];
        // The tail grows from where the bullet was fired, so it never sticks out the other side.
        const travelled = Math.hypot(x - this.origin[0], y - this.origin[1]);
        this.trail.setAttribute('transform', `scale(${Math.min(1, travelled / TRAIL_LENGTH).toFixed(2)} 1)`);
        this.group.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${this.angle})`);
    }

    destroy() {
        this.group.remove();
    }
}
