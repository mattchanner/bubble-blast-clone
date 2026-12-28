import { ARROW_PATH } from '../game/BubbleSprite';
import { Feature, Special } from '../model/Board';

/** A small picture of a stone or special bubble, for the feature introductions. */
export default function FeatureIcon({ feature }: { feature: Feature }) {
    return (
        <svg className="feature-icon" viewBox="-50 -50 100 100" aria-hidden="true">
            {feature === 'block' ? (
                <path
                    d="M -38 -14 L -22 -38 L 16 -40 L 40 -16 L 36 24 L 12 40 L -26 38 L -42 14 Z"
                    fill="#8a8f9a" stroke="#2e323b" strokeWidth="5" strokeLinejoin="round"
                />
            ) : (
                <>
                    <circle r="30" fill="#E3122B" stroke="#000" strokeWidth="4" />
                    {feature === Special.Tough && <circle r="37" className="bubble-shell" />}
                    {feature === Special.Diagonal && [45, 135, 225, 315].map(angle => (
                        <path key={angle} d={ARROW_PATH} className="bubble-arrow" transform={`rotate(${angle}) translate(0 -44)`} />
                    ))}
                    {feature === Special.Wrap && <circle r="41" className="bubble-orbit" />}
                </>
            )}
        </svg>
    );
}
