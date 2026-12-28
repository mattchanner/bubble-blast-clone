import { Board } from '../model/Board';
import { findHint, HintResult } from '../model/Hint';
import { Level, LevelRef, loadLevel, PackedLevel, packLevel, refKey, unpackLevel } from '../model/LevelGenerator';

type Job =
    | { readonly kind: 'level'; readonly ref: LevelRef }
    | { readonly kind: 'hint'; readonly board: string; readonly tapsLeft: number };

export type Request = Job & { readonly id: number };

export interface Reply {
    readonly id: number;
    readonly result: PackedLevel | HintResult;
}

/** The parts of a Worker the service uses. */
export interface WorkerLike {
    onmessage: ((event: { data: Reply }) => void) | null;
    onerror: ((event: unknown) => void) | null;
    postMessage(request: Request): void;
    terminate(): void;
}

function work(job: Job): PackedLevel | HintResult {
    return job.kind === 'level'
        ? packLevel(loadLevel(job.ref))
        : findHint(Board.parse(...job.board.split('\n')), job.tapsLeft);
}

/** The worker's side: does one request. */
export function answer(request: Request): Reply {
    return { id: request.id, result: work(request) };
}

/**
 * Builds levels and finds hints on a worker thread, so slow searches never freeze the
 * screen. Without a working worker it does the same work on this thread.
 */
export class LevelService {

    private readonly levels = new Map<string, Promise<Level>>();
    private readonly waiting = new Map<number, { job: Job; resolve(result: Reply['result']): void; reject(error: unknown): void }>();
    private nextId = 1;

    constructor(private worker: WorkerLike | null) {
        if (!worker) return;
        worker.onmessage = ({ data }) => {
            this.waiting.get(data.id)?.resolve(data.result);
            this.waiting.delete(data.id);
        };
        worker.onerror = () => this.abandonWorker();
    }

    /** Also use this to get a level ready before it is needed: each is only built once. */
    load(ref: LevelRef): Promise<Level> {
        const key = refKey(ref);
        let level = this.levels.get(key);
        if (!level) {
            level = this.run({ kind: 'level', ref }).then(result => unpackLevel(result as PackedLevel));
            this.levels.set(key, level);
        }
        return level;
    }

    hint(board: Board, tapsLeft: number): Promise<HintResult> {
        return this.run({ kind: 'hint', board: board.toString(), tapsLeft }) as Promise<HintResult>;
    }

    private run(job: Job): Promise<Reply['result']> {
        return new Promise((resolve, reject) => {
            const worker = this.worker;
            if (!worker) {
                resolve(work(job));
                return;
            }
            const id = this.nextId++;
            this.waiting.set(id, { job, resolve, reject });
            worker.postMessage({ ...job, id });
        });
    }

    /** The worker failed to load or crashed: finish its jobs here, and do without it from now on. */
    private abandonWorker() {
        this.worker?.terminate();
        this.worker = null;
        const jobs = [...this.waiting.values()];
        this.waiting.clear();
        for (const { job, resolve, reject } of jobs) {
            try {
                resolve(work(job));
            } catch (error) {
                reject(error);
            }
        }
    }
}
