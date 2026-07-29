import getOctokit from "../../config/octokit";
import { ReviewAgentResponse } from "../../types";
import { GraphStateType } from "../workflow";

class PrCommentPublishGithub {
    public static async callNode(state: GraphStateType) {
        if (!state.aiResponse || !state.payload) {
            return;
        }

        if (state.aiResponse.agent === "review") {
            const { repo_name, pr_number, commit_sha } = state.payload
            const [owner, repo] = repo_name.split('/');

            console.log(state.aiResponse.response);
            const reviewData: ReviewAgentResponse = JSON.parse(state.aiResponse.response);

            const severityBadges: Record<string, string> = {
                critical: "🔴 **[CRITICAL]**",
                high: "🟠 **[HIGH]**",
                medium: "🟡 **[MEDIUM]**",
                low: "🔵 **[LOW]**",
            };
            const comments = reviewData.findings.map((dt) => ({
                path: dt.filePath,
                start_line: +dt.startLine,
                line: +dt.endLine,
                start_side: "RIGHT",
                side: "RIGHT",
                body: [
                    `**${severityBadges[dt.severity]}** - **${dt.category.toUpperCase()}**`,
                    "",
                    `### **${dt.title}**`,
                    "",
                    dt.explanation,
                ].join("\n")
            }))
            try {
                const octokit = await getOctokit();
                await octokit.request("POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews", {
                    owner,
                    repo,
                    pull_number: pr_number,
                    commit_id: commit_sha,
                    event: "COMMENT",
                    body: [
                        "## 🔍 **REVIEW RESULTS**",
                        "",
                        reviewData.summary
                    ].join("\n"),
                    comments
                })
            } catch (error: any) {
                if (error.response && error.response.data && error.response.data.errors) {
                    console.error("GitHub API Red Nedeni:", JSON.stringify(error.response.data.errors, null, 2));
                } else {
                    console.error("Genel Hata:", error.message);
                }
            }
        }
        return {};
    }
}

export default PrCommentPublishGithub;