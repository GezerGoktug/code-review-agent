import { Annotation, AnnotationRoot, BinaryOperatorAggregate, END, MemorySaver, START, StateGraph } from "@langchain/langgraph";
import { BaseMessage } from "langchain";
import SecurityAgent from "./sub-agents/securityAgent";
import RefactorAgent from "./sub-agents/refactorAgent";
import ReviewCoordinatorAgent from "./sub-agents/reviewCoordinatorAgent";
import PrCommentPublishGithub from "./nodes/prCommentPublishGithub";
import BuildAgentContext from "./nodes/buildAgentContext/buildAgentContext";
import { GithubWebhookPayload, LlmContextPipelineResult, SecurityFindingsContextItem } from "../types";

const initializeGraphState = () => Annotation.Root({
    payload: Annotation<GithubWebhookPayload | undefined>({
        reducer: (left: GithubWebhookPayload | undefined, right: GithubWebhookPayload | undefined) => right,
        default: () => undefined
    }),
    llmContext: Annotation<LlmContextPipelineResult | undefined>({
        reducer: (left: LlmContextPipelineResult | undefined, right: LlmContextPipelineResult | undefined) => right,
        default: () => undefined
    }),
    securityFindingsContext: Annotation<SecurityFindingsContextItem[]>({
        reducer: (left: SecurityFindingsContextItem[], right: SecurityFindingsContextItem[]) => right,
        default: () => []
    }),
});


export type GraphStateType = ReturnType<typeof initializeGraphState>["State"];

class Workflow {
    private workflow: any = null;

    private GraphState = initializeGraphState();

    private initializeWorkflow() {
        const graphBuilder = new StateGraph(this.GraphState);
        this.workflow = graphBuilder
            .addNode("buildAgentContext", BuildAgentContext.callNode)
            // .addNode("prCommentPublishGithub", PrCommentPublishGithub.callNode)
            // .addNode("securityAgent", SecurityAgent.callNode)
            // .addNode("refactorAgent", RefactorAgent.callNode)
            // .addNode("reviewCoordinatorAgent", ReviewCoordinatorAgent.callNode)
            .addEdge(START, "buildAgentContext")
            .addEdge("buildAgentContext", END)
            // .addEdge("buildAgentContext", "securityAgent")
            // .addEdge("securityAgent", "refactorAgent")
            // .addEdge("refactorAgent", "reviewCoordinatorAgent")
            // .addEdge("reviewCoordinatorAgent", "prCommentPublishGithub")
            // .addEdge("prCommentPublishGithub", END)
    }

    public getWorkflow() {
        if (!this.workflow) {
            this.initializeWorkflow();
        }
        return this.workflow;
    }
}

export default Workflow;