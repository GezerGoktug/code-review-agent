import { ChatPromptTemplate } from "@langchain/core/prompts";
import { GraphStateType } from "../workflow";
import callOllamaGptModel from "../../llms";
import { AGENT_PROMPTS } from "../../prompts";

class ReviewCoordinatorAgent {
    private static model = callOllamaGptModel;
    public static async callNode(state: GraphStateType) {

        const prompt = ChatPromptTemplate.fromTemplate(AGENT_PROMPTS.REVIEW_COORDINATOR_AGENT_PROMPT)

        const chain = prompt.pipe(ReviewCoordinatorAgent.model);

        const result = await chain.invoke({
            context: state.llmContext,
            securityLeaks: state.securityFindingsContext
        })


        return {
            aiResponse: result.content,
        };

    }
}

export default ReviewCoordinatorAgent;