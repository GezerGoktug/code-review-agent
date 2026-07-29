import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import ReviewAgent from "./sub-agents/reviewAgent";
import RefactorAgent from "./sub-agents/refactorAgent";
import ExplainAgent from "./sub-agents/explainAgent";
import PrCommentPublishGithub from "./nodes/prCommentPublishGithub";
import BuildAgentContext from "./nodes/buildAgentContext/buildAgentContext";
import { GithubWebhookPayload, LlmContextPipelineResult, SecurityFindingsContextItem } from "../types";

type AiResponseType = { agent: "review" | "explain" | "refactor", response: string }

const initializeGraphState = () => Annotation.Root({
    payload: Annotation<GithubWebhookPayload | undefined>({
        reducer: (_left: GithubWebhookPayload | undefined, right: GithubWebhookPayload | undefined) => right,
        default: () => undefined
    }),
    llmContext: Annotation<LlmContextPipelineResult | undefined>({
        reducer: (_left: LlmContextPipelineResult | undefined, right: LlmContextPipelineResult | undefined) => right,
        default: () => undefined
    }),
    securityFindingsContext: Annotation<SecurityFindingsContextItem[]>({
        reducer: (_left: SecurityFindingsContextItem[], right: SecurityFindingsContextItem[]) => right,
        default: () => []
    }),
    aiResponse: Annotation<AiResponseType | null>({
        reducer: (_left: AiResponseType | null, right: AiResponseType | null) => right,
        default: () => null
    })
});


export type GraphStateType = ReturnType<typeof initializeGraphState>["State"];

class Workflow {
    private workflow: any = null;

    private GraphState = initializeGraphState();

    private initializeWorkflow() {
        const graphBuilder = new StateGraph(this.GraphState);
        this.workflow = graphBuilder
            .addNode("buildAgentContext", BuildAgentContext.callNode)
            .addNode("prCommentPublishGithub", PrCommentPublishGithub.callNode)
            .addNode("reviewAgent", ReviewAgent.callNode)
            // .addNode("refactorAgent", RefactorAgent.callNode)
            // .addNode("explainAgent", ExplainAgent.callNode)
            .addEdge(START, "buildAgentContext")
            .addEdge("buildAgentContext", "reviewAgent")
            .addEdge("reviewAgent", END)
            .addEdge("reviewAgent", "prCommentPublishGithub")
            // .addEdge("refactorAgent", "explainAgent")
            // .addEdge("explainAgent", "prCommentPublishGithub")
            .addEdge("prCommentPublishGithub", END)
    }

    public getWorkflow() {
        if (!this.workflow) {
            this.initializeWorkflow();
        }
        return this.workflow;
    }
}

export default Workflow;