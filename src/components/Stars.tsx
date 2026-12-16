import './Stars.css';

/** A row of three stars, `count` of them filled. */
export default function Stars({ count, size = 'medium' }: { count: number; size?: 'small' | 'medium' | 'large' }) {
    return (
        <span className={`stars stars-${size}`} role="img" aria-label={`${count} of 3 stars`}>
            {[1, 2, 3].map(n => (
                <span key={n} className={n <= count ? 'star filled' : 'star'} aria-hidden="true">★</span>
            ))}
        </span>
    );
}
