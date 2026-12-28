import { useState } from 'react';

/** Shares text with the phone's share sheet, or copies it on a computer. */
export default function ShareButton({ text }: { text: string }) {
    const [label, setLabel] = useState('Share result');

    const share = async () => {
        if (typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches) {
            try {
                await navigator.share({ text });
                return;
            } catch (error) {
                // Closing the share sheet is a choice; anything else falls through to copying.
                if (error instanceof DOMException && error.name === 'AbortError') return;
            }
        }
        try {
            await navigator.clipboard.writeText(text);
            setLabel('Copied!');
        } catch {
            setLabel('Couldn’t copy');
        }
    };

    return <button className="small" aria-live="polite" onClick={share}>{label}</button>;
}
