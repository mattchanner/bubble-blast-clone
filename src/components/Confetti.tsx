import { CSSProperties, useMemo } from 'react';
import { BUBBLE_COLOURS } from '../game/Defs';
import './Confetti.css';

const COLOURS = Object.values(BUBBLE_COLOURS).map(([, dark]) => dark);

/** A one-off fountain of little bubbles in the game's four colours. */
export default function Confetti() {
    const pieces = useMemo(() => Array.from({ length: 36 }, (_, i) => ({
        '--x': `${(Math.random() - 0.5) * 110}vmin`,
        '--y': `${-35 - Math.random() * 60}vmin`,
        '--size': `${8 + Math.random() * 14}px`,
        '--delay': `${Math.random() * 250}ms`,
        '--colour': COLOURS[i % COLOURS.length],
    } as CSSProperties)), []);
    return (
        <div className="confetti" aria-hidden="true">
            {pieces.map((style, i) => <span key={i} style={style} />)}
        </div>
    );
}
