import { useId } from 'react';
import { mouthPath } from '../game/BubbleSprite';
import { BUBBLE_COLOURS } from '../game/Defs';
import { BubbleType, getSize } from '../model/BubbleType';

/**
 * A bubble character as plain SVG, drawn the same way as on the board.
 * Its size follows its stage (unless fixedSize), inside a box one board cell wide.
 */
export default function BubbleFace({ stage, className, fixedSize = false }: {
    stage: BubbleType;
    className?: string;
    /** Draw every stage at the largest size, for icons that should line up. */
    fixedSize?: boolean;
}) {
    const id = useId();
    const r = getSize(fixedSize ? BubbleType.Red : stage) / 2;
    const eyeR = r * 0.3;
    const eyeY = -r / 1.2;
    const [light, dark] = BUBBLE_COLOURS[stage];
    return (
        <svg className={className} viewBox="-60 -60 120 120" aria-hidden="true">
            <defs>
                <radialGradient id={id} cx="35%" cy="30%" fx="30%" fy="25%" r="75%">
                    <stop offset="0" stopColor={light} />
                    <stop offset="1" stopColor={dark} />
                </radialGradient>
            </defs>
            <g className="bubble-face-body" transform={`translate(0 ${60 - r - 4})`}>
                <circle r={r} fill={`url(#${id})`} stroke="#000" strokeWidth="5" />
                <path className="bubble-mouth" d={mouthPath('calm', r)} />
                {[-1, 1].map(side => (
                    <g key={side} transform={`translate(${side * r / 2} ${eyeY})`}>
                        <g className="bubble-face-eye">
                            <circle r={eyeR} fill="#fff" stroke="#000" strokeWidth="3" />
                            <circle className="bubble-face-pupil" cy={eyeR * 0.2} r={eyeR / 2.4} fill="#1b1145" />
                        </g>
                    </g>
                ))}
            </g>
        </svg>
    );
}
