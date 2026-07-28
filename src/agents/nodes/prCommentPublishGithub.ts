import { GraphStateType } from "../workflow";

class PrCommentPublishGithub {
    public static async callNode(state: GraphStateType) {
        return {
            messages: [],
        };

    }
}

export default PrCommentPublishGithub;