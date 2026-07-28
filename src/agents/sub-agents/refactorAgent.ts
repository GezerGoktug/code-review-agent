import { ChatPromptTemplate } from "@langchain/core/prompts";
import callOllamaGptModel from "../../llms";
import { AGENT_PROMPTS } from "../../prompts";
import { GraphStateType } from "../workflow";

class RefactorAgent {
    private static model = callOllamaGptModel;
    public static async callNode(state: GraphStateType) {

        const prompt = ChatPromptTemplate.fromTemplate(AGENT_PROMPTS.REFACTOR_AGENT_PROMPT)

        const chain = prompt.pipe(RefactorAgent.model);

        const result = await chain.invoke({
            context: state.llmContext,
            securityLeaks: state.securityFindingsContext
        })

        return {
            aiResponse: result.content,
        };
    }
}

export default RefactorAgent;