import { describe, expect, it } from 'vitest';
import { Board } from '../model/Board';
import { DifficultyLevel } from '../model/Difficulty';
import { LevelRef } from '../model/LevelGenerator';
import { answer, LevelService, Request, WorkerLike } from './LevelService';

const REF: LevelRef = { kind: 'numbered', difficulty: DifficultyLevel.Easy, number: 6 };

/** Runs the real worker code behind an asynchronous, cloning message channel. */
class LoopbackWorker implements WorkerLike {
    onmessage: WorkerLike['onmessage'] = null;
    onerror: WorkerLike['onerror'] = null;
    requests = 0;
    postMessage(request: Request) {
        this.requests++;
        const reply = structuredClone(answer(structuredClone(request)));
        queueMicrotask(() => this.onmessage?.({ data: reply }));
    }
    terminate() {}
}

class BrokenWorker extends LoopbackWorker {
    override postMessage() {
        this.requests++;
        queueMicrotask(() => this.onerror?.({}));
    }
}

describe('LevelService', () => {
    it('loads levels and hints through a worker', async () => {
        const service = new LevelService(new LoopbackWorker());
        const level = await service.load(REF);
        expect(level.par).toBe(3);
        expect(level.board.count()).toBe(5);
        expect(await service.hint(Board.parse('r'), 1)).toEqual({ kind: 'tap', taps: [[0, 0]] });
    });

    it('works out a level once, however often it is asked for', async () => {
        const worker = new LoopbackWorker();
        const service = new LevelService(worker);
        await Promise.all([service.load(REF), service.load({ ...REF })]);
        expect(worker.requests).toBe(1);
    });

    it('falls back to this thread when there is no worker or it breaks', async () => {
        expect((await new LevelService(null).load(REF)).par).toBe(3);
        const broken = new BrokenWorker();
        const service = new LevelService(broken);
        expect((await service.load(REF)).par).toBe(3);
        expect((await service.hint(Board.parse('r'), 1)).kind).toBe('tap');
        expect(broken.requests).toBe(1);
    });
});
