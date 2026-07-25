import { Annotation, AnnotationRoot, BinaryOperatorAggregate, END, MemorySaver, START, StateGraph } from "@langchain/langgraph";
import { BaseMessage } from "langchain";
import SecurityAgent from "./sub-agents/securityAgent";
import RefactorAgent from "./sub-agents/refactorAgent";
import ReviewCoordinatorAgent from "./sub-agents/reviewCoordinatorAgent";
import PrCommentPublishGithub from "./nodes/prCommentPublishGithub";
import PrepareAgentPayloads from "./nodes/prepareAgentPayloads";

export interface IGraphState {
    messages: BaseMessage[]
}

class Workflow {

    private workflow: any = null;

    private GraphState: AnnotationRoot<{
        messages: BinaryOperatorAggregate<BaseMessage[], BaseMessage[]>;
    }>;
    constructor() {
        this.GraphState = Annotation.Root({
            messages: Annotation<BaseMessage[]>({
                reducer: (left: BaseMessage[], right: BaseMessage | BaseMessage[]) => {
                    const rightArr = Array.isArray(right) ? right : [right];

                    if (rightArr.length === 0) {
                        return left;
                    }

                    const editedRightArr = rightArr.map(msg => {
                        if (msg.type === "tool" || msg.type === "system") {
                            return msg;
                        }
                        if (msg.additional_kwargs && msg.additional_kwargs.createdAt) {
                            return msg;
                        }

                        msg.additional_kwargs = {
                            ...msg.additional_kwargs,
                            createdAt: new Date().toISOString()
                        };

                        return msg;
                    });


                    return left.concat(editedRightArr)
                },
                default: () => []
            }),
        })
    }

    private initializeWorkflow() {
        const graphBuilder = new StateGraph(this.GraphState);
        this.workflow = graphBuilder
            .addNode("prepareAgentPayloads", PrepareAgentPayloads.callNode)
            .addNode("prCommentPublishGithub", PrCommentPublishGithub.callNode)
            .addNode("securityAgent", SecurityAgent.callNode)
            .addNode("refactorAgent", RefactorAgent.callNode)
            .addNode("reviewCoordinatorAgent", ReviewCoordinatorAgent.callNode)
            .addEdge(START, "prepareAgentPayloads")
            .addEdge("prepareAgentPayloads", "securityAgent")
            .addEdge("securityAgent", "refactorAgent")
            .addEdge("refactorAgent", "reviewCoordinatorAgent")
            .addEdge("reviewCoordinatorAgent", "prCommentPublishGithub")
            .addEdge("prCommentPublishGithub", END)
    }

    public getWorkflow() {
        if (!this.workflow) {
            this.initializeWorkflow();
        }
        return this.workflow;
    }

    public getStateGraph() {
        return this.GraphState;
    }
}

export default Workflow;