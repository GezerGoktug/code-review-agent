import { IGraphState } from "../workflow";

class PrepareAgentPayloads {
    public static async callNode(state: IGraphState) {

        return {
            messages: [],
        };

    }
}

export default PrepareAgentPayloads;