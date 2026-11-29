import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import ReviewAgent from "./sub-agents/reviewAgent";
import RefactorAgent from "./sub-agents/refactorAgent";
import ExplainAgent from "./sub-agents/explainAgent";
import PrCommentPublishGithub from "./nodes/prCommentPublishGithub";
import BuildAgentContext from "./nodes/buildAgentContext/buildAgentContext";
import { AGENT_NODES, NODES } from "../constants";
import { AgentSlug, GithubWebhookPayload, LlmContextPipelineResult, SecurityFindingsContextItem } from "../types";

class Workflow {

    public buildGraphState = () => Annotation.Root({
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
        aiResponse: Annotation<string | null>({
            reducer: (_left: string | null, right: string | null) => right,
            default: () => null
        })
    });

    private routeToAgentByMode(state: GraphStateType){
        switch (state.slug) {
            case "/review":
                return AGENT_NODES.REVIEW_AGENT
            case "/refactor":
                return AGENT_NODES.REFACTOR_AGENT
            case "/explain":
                return AGENT_NODES.EXPLAIN_AGENT
            default:
                return END;
        }
    }

    public buildWorkflow() {
        const graphState = this.buildGraphState();
        const graphBuilder = new StateGraph(graphState);
        const workflow = graphBuilder
            .addNode(NODES.BUILD_AGENT_CONTEXT, BuildAgentContext.callNode)
            .addNode(NODES.PR_COMMENT_PUBLISH_GITHUB, PrCommentPublishGithub.callNode)
            .addNode(AGENT_NODES.REVIEW_AGENT, ReviewAgent.callNode)
            .addNode(AGENT_NODES.REFACTOR_AGENT, RefactorAgent.callNode)
            .addNode(AGENT_NODES.EXPLAIN_AGENT, ExplainAgent.callNode)
            .addEdge(START, NODES.BUILD_AGENT_CONTEXT)
            .addConditionalEdges(NODES.BUILD_AGENT_CONTEXT, this.routeToAgentByMode.bind(this))
            .addEdge(AGENT_NODES.REVIEW_AGENT, NODES.PR_COMMENT_PUBLISH_GITHUB)
            .addEdge(AGENT_NODES.REFACTOR_AGENT, NODES.PR_COMMENT_PUBLISH_GITHUB)
            .addEdge(AGENT_NODES.EXPLAIN_AGENT, NODES.PR_COMMENT_PUBLISH_GITHUB)
            .addEdge(NODES.PR_COMMENT_PUBLISH_GITHUB, END);

        return workflow;
    }
}

const workflow = new Workflow();

export type GraphStateType = ReturnType<typeof workflow.buildGraphState>["State"];
export type WorkflowGraph = ReturnType<typeof workflow.buildWorkflow>;

export default workflow;