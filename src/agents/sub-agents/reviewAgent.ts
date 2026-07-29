import { GraphStateType } from "../workflow";
import callOllamaGptModel from "../../llms";
import { AGENT_PROMPTS } from "../../prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";

class ReviewAgent {
    private static model = callOllamaGptModel;
    public static async callNode(state: GraphStateType) {

        const userMessage = [
            "CODE CONTEXT:",
            state.llmContext,
            "",
            "SECURITY FINDINGS CONTEXT:",
            state.securityFindingsContext,
        ].join("\n");



        const result = await ReviewAgent.model
            .pipe(new StringOutputParser())
            .invoke([
                { type: "system", content: AGENT_PROMPTS.REVIEW_AGENT_PROMPT },
                { type: "user", content: userMessage },
            ]);

        return {
            aiResponse: {
                agent: "review",
                response: result
            },
        };
    }
}

export default ReviewAgent;