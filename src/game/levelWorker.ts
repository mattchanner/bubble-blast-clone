import { answer, Reply, Request } from './LevelService';

// This file runs as a worker, but is type-checked with the page's DOM types.
const scope = self as unknown as { onmessage: ((event: { data: Request }) => void) | null; postMessage(reply: Reply): void };

scope.onmessage = ({ data }) => scope.postMessage(answer(data));
