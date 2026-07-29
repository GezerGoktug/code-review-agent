import { GraphStateType } from "../workflow";
import callOllamaGptModel from "../../llms";
import { AGENT_PROMPTS } from "../../prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";

class RefactorAgent {
    private static model = callOllamaGptModel;
    public static async callNode(state: GraphStateType) {

        const userMessage = [
            "CODE CONTEXT:",
            state.llmContext,
            "",
            "SECURITY FINDINGS CONTEXT:",
            state.securityFindingsContext,
        ].join("\n");

        const result = await RefactorAgent.model
            .pipe(new StringOutputParser())
            .invoke([
                { type: "system", content: AGENT_PROMPTS.REFACTOR_AGENT_PROMPT },
                { type: "user", content: userMessage },
            ])

        return {
            aiResponse: {
                agent: "refactor",
                response: result
            },
        };
    }
}

export default RefactorAgent;
