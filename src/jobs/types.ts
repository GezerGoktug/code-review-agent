export interface JobQueueInput {
    name: string,
    job: () => Promise<void>
    subQueue?: string;
}
