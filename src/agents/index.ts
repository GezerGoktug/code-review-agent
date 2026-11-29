import { AgentSlug, GithubWebhookPayload } from "../types";
import workflow, { WorkflowGraph } from "./workflow";

class CodeReviewAgent {
    private static app: ReturnType<WorkflowGraph["compile"]> | null = null;

    private static initAgentApp() {
        const workflowInstance = workflow.buildWorkflow();
        this.app = workflowInstance.compile();
    }

    private static getAgentApp() {
        if (!this.app) {
            this.initAgentApp();
        }
        return this.app;
    }

    public static async callAgent(payload: GithubWebhookPayload, slug: AgentSlug = "/review") {
        const app = this.getAgentApp();
        const invokeInput = { payload, slug };

        try {
            await app?.invoke(invokeInput, {
                recursionLimit: 90,
            });
        } catch (error) {
            console.log("Workflow running error: ", error);
            throw new Error("Something seems to have gone wrong; please try again shortly.")
        }

    }
}

export default CodeReviewAgent;