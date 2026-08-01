import getOctokit from "../config/octokit";
import { Endpoints } from "@octokit/types";

type CreateReviewParams = Endpoints["POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews"]["parameters"];
type FetchFileContentParams = Endpoints["GET /repos/{owner}/{repo}/contents/{path}"]["parameters"];

async function createPrReview(params: CreateReviewParams) {
    try {
        const octokit = await getOctokit();
        await octokit.request("POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews", params)
    } catch (error) {
        console.error(`No comment could be created:`, error);
    }
}

async function fetchFileContent(params: FetchFileContentParams) {
    try {
        const octokit = await getOctokit();
        const response = await octokit.request("GET /repos/{owner}/{repo}/contents/{path}", params);

        if ('content' in response.data && typeof response.data.content === 'string') {
            return Buffer.from(response.data.content, 'base64').toString('utf-8');
        }
        return null;
    } catch (error) {
        console.error(`The file could not be retrieved (${params.path}):`, error);
        return null;
    }
}

export { createPrReview, fetchFileContent }