import { ChatPromptTemplate, MessagesPlaceholder } from "@langchain/core/prompts";
import { IGraphState } from "../workflow";
import callOllamaGptModel from "../../llms";
import { AGENT_PROMPTS } from "../../prompts";

class RefactorAgent {
    private static model = callOllamaGptModel;
    public static async callNode(state: IGraphState) {

        const prompt = ChatPromptTemplate.fromMessages([
            [
                "system",
                AGENT_PROMPTS.REFACTOR_AGENT_PROMPT
            ],
            new MessagesPlaceholder("messages"),

        ])

        const formattedMessages = await prompt.formatMessages({
            messages: state.messages,
        })

        const result = await RefactorAgent.model.invoke(formattedMessages);

        return {
            messages: [result],
        };

    }
}

export default RefactorAgent;