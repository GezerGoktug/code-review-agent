type Job = {
    name: string;
    run: () => Promise<void>;
};

class JobQueue {
    private static keys = new Set<string>();

    private groups = new Map<string, Job[]>();
    private running = new Set<string>();

    constructor(private readonly key: string, private readonly maxConcurrent = 5) {
        if (JobQueue.keys.has(key)) {
            throw new Error(`[queue] A queue with key "${key}" already exists`);
        }
        JobQueue.keys.add(key);
    }

    public enqueue(name: string, run: () => Promise<void>, group: string = "__default__") {
        const jobs = this.groups.get(group) ?? [];
        jobs.push({ name, run });
        this.groups.set(group, jobs);

        console.log(`[${this.label(group)}] Job added: ${name} (waiting: ${jobs.length})`);
        this.processNext();
    }

    private processNext() {
        for (const [group, jobs] of this.groups) {
            if (this.running.size >= this.maxConcurrent) return;
            if (this.running.has(group) || jobs.length === 0) continue;

            void this.run(group, jobs.shift()!);
        }
    }

    private async run(group: string, job: Job) {
        this.running.add(group);
        const startedAt = Date.now();
        console.log(`[${this.label(group)}] Job started: ${job.name}`);

        try {
            await job.run();
            console.log(`[${this.label(group)}] Job finished: ${job.name} (${Math.round((Date.now() - startedAt) / 1000)}s)`);
        } catch (error) {
            console.error(`[${this.label(group)}] Job failed: ${job.name}`, error);
        } finally {
            this.running.delete(group);
            if (this.groups.get(group)?.length === 0) this.groups.delete(group);
            this.processNext();
        }
    }

    private label(group: string) {
        return group === "__default__" ? this.key : `${this.key}:${group}`;
    }
}

export default JobQueue;