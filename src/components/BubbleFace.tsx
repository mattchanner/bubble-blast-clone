import { useId } from 'react';
import { BubbleType, getSize } from '../model/BubbleType';

/** Light and dark gradient stops for each stage, matching the board's bubbles. */
export const BUBBLE_FILLS: Record<BubbleType, [light: string, dark: string]> = {
    [BubbleType.Blue]: ['#6B9CE9', '#0348C9'],
    [BubbleType.Yellow]: ['#F2F75D', '#CACF00'],
    [BubbleType.Green]: ['#94FB4A', '#47CE0F'],
    [BubbleType.Red]: ['#E88792', '#D50100'],
};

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
    const [light, dark] = BUBBLE_FILLS[stage];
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
                {[-1, 1].map(side => (
                    <g key={side} transform={`translate(${side * r / 2} ${eyeY})`}>
                        <g className="bubble-face-eye">
                            <circle r={eyeR} fill="#fff" stroke="#000" strokeWidth="3" />
                            <circle cy={eyeR * 0.2} r={eyeR / 3} fill="#000" />
                        </g>
                    </g>
                ))}
            </g>
        </svg>
    );
}
