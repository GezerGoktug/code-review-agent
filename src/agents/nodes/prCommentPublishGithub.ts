import { IGraphState } from "../workflow";

class PrCommentPublishGithub {
    public static async callNode(state: IGraphState) {


        return {
            messages: [],
        };

    }
}

export default PrCommentPublishGithub;