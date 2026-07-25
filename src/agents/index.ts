import { AnnotationRoot, BinaryOperatorAggregate } from "@langchain/langgraph";
import { IAgentPayload } from "../types";
import { BaseMessage, HumanMessage } from "langchain";
import Workflow from "./workflow";

class CodeReviewAgent {

    private static workflow: any = null;
    private static GraphState: AnnotationRoot<{
        messages: BinaryOperatorAggregate<BaseMessage[], BaseMessage[]>;
    }>;;

    private static initializeWorkflow() {
        const workflow = new Workflow();
        this.workflow = workflow.getWorkflow();
        this.GraphState = workflow.getStateGraph();
    }

    public static async callAgent(agentPayload: IAgentPayload) {
        if (!this.workflow && !this.GraphState) {
            this.initializeWorkflow();
        }

        const app = this.workflow.compile();

        const invokeInput = { messages: [new HumanMessage(JSON.stringify(agentPayload))] };

        let result;
        try {
            result = await app.invoke(invokeInput, {
                recursionLimit: 90,
                timeout: 20000
            });
        } catch (error) {
            console.log("Workflow running error: ", error);
            throw new Error("Something seems to have gone wrong; please try again shortly.")
        }

        const lastMessage = result.messages[result.messages.length - 1];


        return {
            type: "ai",
            message: lastMessage,
            createdAt: lastMessage.additional_kwargs?.createdAt,
        }
    }
}

export default CodeReviewAgent;