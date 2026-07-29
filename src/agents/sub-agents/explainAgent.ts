import { GraphStateType } from "../workflow";
import callOllamaGptModel from "../../llms";
import { AGENT_PROMPTS } from "../../prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";

class ExplainAgent {
    private static model = callOllamaGptModel;
    public static async callNode(state: GraphStateType) {

        const userMessage = [
            "CODE CONTEXT:",
            state.llmContext,
        ].join("\n");

        const result = await ExplainAgent.model
            .pipe(new StringOutputParser())
            .invoke([
                { type: "system", content: AGENT_PROMPTS.EXPLAIN_AGENT_PROMPT },
                { type: "user", content: userMessage },
            ])

        return {
            aiResponse: {
                agent: "explain",
                response: result
            },
        };
    }
}

export default ExplainAgent;