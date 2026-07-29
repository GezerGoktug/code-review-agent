import { GithubWebhookPayload } from "../types";
import Workflow from "./workflow";

class CodeReviewAgent {

    private static workflow: any = null;

    private static initializeWorkflow() {
        const workflow = new Workflow();
        this.workflow = workflow.getWorkflow();
    }

    public static async callAgent(payload: GithubWebhookPayload) {
        if (!this.workflow) {
            this.initializeWorkflow();
        }

        const app = this.workflow.compile();

        const invokeInput = { payload };

        try {
            await app.invoke(invokeInput, {
                recursionLimit: 90,
            });
        } catch (error) {
            console.log("Workflow running error: ", error);
            throw new Error("Something seems to have gone wrong; please try again shortly.")
        }

    }
}

export default CodeReviewAgent;