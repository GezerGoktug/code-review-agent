import { createPrReview } from "../../libs/octokit.utils";
import { ReviewAgentResponse, RefactorAgentResponse, ExplainAgentResponse } from "../../types";
import { GraphStateType } from "../workflow";

const SEVERITY_BADGES: Record<string, string> = {
    critical: "🔴 **[CRITICAL]**",
    high: "🟠 **[HIGH]**",
    medium: "🟡 **[MEDIUM]**",
    low: "🔵 **[LOW]**",
};

class PrCommentPublishGithub {
    public static async callNode(state: GraphStateType) {
        if (!state.aiResponse || !state.payload) {
            return;
        }
        const { repo_name, pr_number, commit_sha } = state.payload
        const [owner, repo] = repo_name.split('/');

        if (state.slug === "/review") {
            const reviewData: ReviewAgentResponse = JSON.parse(state.aiResponse);

            const comments = reviewData.findings.map((dt) => ({
                path: dt.filePath,
                start_line: +dt.startLine,
                line: +dt.endLine,
                start_side: "RIGHT",
                side: "RIGHT",
                body: [
                    `**${SEVERITY_BADGES[dt.severity]}** - **${dt.category.toUpperCase()}**`,
                    "",
                    `### **${dt.title}**`,
                    "",
                    dt.explanation,
                ].join("\n")
            }))
            try {
                await createPrReview({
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
        else if (state.slug === "/refactor") {
            const refactorData: RefactorAgentResponse = JSON.parse(state.aiResponse);

            const comments = refactorData.suggestions.map((dt) => ({
                path: dt.filePath,
                start_line: +dt.startLine,
                line: +dt.endLine,
                start_side: "RIGHT",
                side: "RIGHT",
                body: [
                    `**${SEVERITY_BADGES[dt.severity]}** - **${dt.category.toUpperCase()}**`,
                    "",
                    `### **${dt.title}**`,
                    "",
                    dt.explanation,
                    "",
                    "```suggestion",
                    dt.suggestedCode,
                    "```",
                ].join("\n")
            }))
            try {
                await createPrReview({
                    owner,
                    repo,
                    pull_number: pr_number,
                    commit_id: commit_sha,
                    event: "COMMENT",
                    body: [
                        "## 🛠️ **REFACTOR SUGGESTIONS**",
                        "",
                        refactorData.summary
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
        else if (state.slug === "/explain") {
            const explainData: ExplainAgentResponse = JSON.parse(state.aiResponse);

            console.log("EXPLAİN DATA=> ", explainData);

            const toSummaryHtml = (text: string) => text
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/`([^`]+)`/g, "<code>$1</code>");

            const fileSections = explainData.fileExplanations.map((dt) => [
                "<details>",
                `<summary>📄 <code>${toSummaryHtml(dt.filePath)}</code> — ${toSummaryHtml(dt.title)}</summary>`,
                "",
                dt.explanation,
                ...(dt.codeSnippet ? ["", "```", dt.codeSnippet, "```"] : []),
                "",
                "</details>",
            ].join("\n"));


            try {
                await createPrReview({
                    owner,
                    repo,
                    pull_number: pr_number,
                    commit_id: commit_sha,
                    event: "COMMENT",
                    body: [
                        "## 📝 **PR WALKTHROUGH**",
                        explainData.summary,
                        ...(fileSections.length > 0 ? ["#### File details", fileSections.join("\n\n")] : []),
                    ].join("\n\n"),
                    comments: [],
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