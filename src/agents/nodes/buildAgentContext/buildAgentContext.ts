import { GraphStateType } from "../../workflow";
import { buildCodeLlmContext, formatCodeLlmContextForPrompt } from "./llmContext";
import { buildSecurityFindingsContext, formatSecurityFindingsForPrompt } from "./securityContext";

class BuildAgentContext {
    public static async callNode(state: GraphStateType) {

        if (!state.payload) {
            return;
        }

        const llmContext = await buildCodeLlmContext(state.payload);
        const securityFindings = await buildSecurityFindingsContext(state.payload);

        const codeContextPrompt = formatCodeLlmContextForPrompt(llmContext);
        const securityFindingsPrompt = formatSecurityFindingsForPrompt(securityFindings);

        return {
            llmContext: codeContextPrompt,
            securityFindingsContext: securityFindingsPrompt
        }


    }
}

export default BuildAgentContext;