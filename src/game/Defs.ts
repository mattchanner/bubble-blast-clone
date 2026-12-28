import { BubbleType, getGradientId } from '../model/BubbleType';
import { svgEl } from './svg';

export const BULLET_GRADIENT = 'bullet_grad';
export const WRAP_BULLET_GRADIENT = 'wrap_bullet_grad';
export const STONE_GRADIENT = 'stone_grad';

/** Light and dark gradient stops for each stage. */
export const BUBBLE_COLOURS: Record<BubbleType, [light: string, dark: string]> = {
    [BubbleType.Blue]: ['#A9D4FF', '#2B7DFF'],
    [BubbleType.Yellow]: ['#FFF38A', '#F2C200'],
    [BubbleType.Green]: ['#B4FF7A', '#35C41A'],
    [BubbleType.Red]: ['#FF9AA5', '#E3122B'],
};

/** Main colour of each bubble type, for particles and effects. */
export function bubbleColour(type: BubbleType) {
    return BUBBLE_COLOURS[type][1];
}

/** Adds the shared gradients to the SVG. */
export function createDefs(svg: SVGSVGElement) {
    const defs = svgEl('defs', {}, svg);
    for (const [type, [light, dark]] of Object.entries(BUBBLE_COLOURS)) {
        radialGradient(defs, getGradientId(Number(type) as BubbleType), light, dark);
    }
    radialGradient(defs, BULLET_GRADIENT, '#FFFFFF', '#FFE27A');
    radialGradient(defs, WRAP_BULLET_GRADIENT, '#FFFFFF', '#6FF0FF');
    radialGradient(defs, STONE_GRADIENT, '#B9BDC6', '#5D6370');
}

function radialGradient(defs: SVGDefsElement, id: string, light: string, dark: string) {
    const gradient = svgEl('radialGradient', { id, cx: '35%', cy: '30%', fx: '30%', fy: '25%', r: '75%' }, defs);
    svgEl('stop', { offset: 0, 'stop-color': light }, gradient);
    svgEl('stop', { offset: 1, 'stop-color': dark }, gradient);
}
