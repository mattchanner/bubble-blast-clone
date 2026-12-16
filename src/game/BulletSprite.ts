import { delta, Direction } from '../model/Direction';
import { BULLET_GRADIENT, WRAP_BULLET_GRADIENT } from './Defs';
import { svgEl } from './svg';

const RADIUS = 14;
const STRETCH = 1.4;

export class BulletSprite {

    private readonly el: SVGEllipseElement;
    private readonly angle: number;

    constructor(parent: SVGGElement, direction: Direction, wrap: boolean) {
        const [dx, dy] = delta(direction);
        this.angle = Math.atan2(dy, dx) * 180 / Math.PI;
        // Stretched along its direction of travel.
        this.el = svgEl('ellipse', {
            rx: RADIUS * STRETCH,
            ry: RADIUS,
            fill: `url(#${wrap ? WRAP_BULLET_GRADIENT : BULLET_GRADIENT})`,
            stroke: wrap ? '#0b4d5c' : '#3a1d55',
            'stroke-width': 3,
            opacity: 0.85,
        }, parent);
    }

    moveTo(x: number, y: number) {
        this.el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${this.angle})`);
    }

    destroy() {
        this.el.remove();
    }
}
