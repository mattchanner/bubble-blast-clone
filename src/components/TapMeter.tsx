import { starsFor, starsInReach } from '../model/GameSession';
import Stars from './Stars';
import './TapMeter.css';

interface Props {
    tapsLeft: number;
    taps: number;
    par: number;
    usedHelp: boolean;
    /** The board has been cleared, so the stars are settled. */
    cleared: boolean;
}

/** One drop per tap, spent from the left, coloured by the stars it can still earn. */
export default function TapMeter({ tapsLeft, taps, par, usedHelp, cleared }: Props) {
    const used = taps - tapsLeft;
    const stars = cleared ? starsFor(used, par, usedHelp) : starsInReach(used, par, taps, usedHelp);
    return (
        <div className="tap-meter">
            <div className="tap-drops" role="img" aria-label={`${used} of ${taps} taps used. Par is ${par}.`}>
                {Array.from({ length: taps }, (_, i) => (
                    <span key={i} className={`tap-drop earns-${starsFor(i + 1, par, usedHelp)} ${i < used ? 'spent' : ''}`} />
                ))}
            </div>
            <span className="tap-stars" title="Stars you can still earn"><Stars count={stars} size="small" /></span>
        </div>
    );
}
