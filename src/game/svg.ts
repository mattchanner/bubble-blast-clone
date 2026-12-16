export const SVG_NS = 'http://www.w3.org/2000/svg';

type SvgTag = keyof SVGElementTagNameMap;

/** Creates an SVG element with attributes and appends it to `parent` if given. */
export function svgEl<K extends SvgTag>(
    tag: K,
    attrs: Record<string, string | number> = {},
    parent?: Element,
): SVGElementTagNameMap[K] {
    const el = document.createElementNS(SVG_NS, tag);
    setAttrs(el, attrs);
    parent?.appendChild(el);
    return el;
}

export function setAttrs(el: Element, attrs: Record<string, string | number>) {
    for (const [key, value] of Object.entries(attrs)) {
        el.setAttribute(key, String(value));
    }
}
