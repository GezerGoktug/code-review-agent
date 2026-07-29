import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import ReviewAgent from "./sub-agents/reviewAgent";
import RefactorAgent from "./sub-agents/refactorAgent";
import ExplainAgent from "./sub-agents/explainAgent";
import PrCommentPublishGithub from "./nodes/prCommentPublishGithub";
import BuildAgentContext from "./nodes/buildAgentContext/buildAgentContext";
import { GithubWebhookPayload, LlmContextPipelineResult, SecurityFindingsContextItem } from "../types";

type AiResponseType = { agent: "review" | "explain" | "refactor", response: string }
export type AgentSlug = "/review" | "/refactor" | "/explain";

const initializeGraphState = () => Annotation.Root({
    payload: Annotation<GithubWebhookPayload | undefined>({
        reducer: (_left: GithubWebhookPayload | undefined, right: GithubWebhookPayload | undefined) => right,
        default: () => undefined
    }),
    slug: Annotation<AgentSlug>({
        reducer: (_left: AgentSlug, right: AgentSlug) => right,
        default: () => "/review"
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
            .addNode("refactorAgent", RefactorAgent.callNode)
            .addNode("explainAgent", ExplainAgent.callNode)
            .addEdge(START, "buildAgentContext")
            .addConditionalEdges(
                "buildAgentContext",
                (state: GraphStateType) => state.slug,
                {
                    "/review": "reviewAgent",
                    "/refactor": "refactorAgent",
                    "/explain": "explainAgent",
                }
            )
            .addEdge("reviewAgent", "prCommentPublishGithub")
            .addEdge("refactorAgent", "prCommentPublishGithub")
            .addEdge("explainAgent", "prCommentPublishGithub")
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
