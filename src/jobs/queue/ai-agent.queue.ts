import JobQueue from "../job-queue";
import { JobQueueInput } from "../types"

const codeReviewAgentJobQueue = new JobQueue("code-review-agent");

const addCodeReviewAgentJobQueue = ({ name, job, subQueue }: JobQueueInput) =>
    codeReviewAgentJobQueue.enqueue(name, job, subQueue)

const AgentJobQueues = {
    addCodeReviewAgentJobQueue
}

export default AgentJobQueues;
