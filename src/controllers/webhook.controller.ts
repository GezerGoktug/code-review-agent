import { Request, Response } from "express";
import { AgentSlug, GithubWebhookPayload } from "../types";
import CodeReviewAgent from "../agents";

const AGENT_SLUGS: AgentSlug[] = ["/review", "/refactor", "/explain"];

function isAgentSlug(value: unknown): value is AgentSlug {
  return typeof value === "string" && (AGENT_SLUGS as string[]).includes(value);
}

export const handleGithubPrEvent = async (req: Request, res: Response) => {
  const event = req.headers['x-github-event'];
  const payload: GithubWebhookPayload = req.body;

  if (event === 'pull_request') {
    const {
      action,
      pr_number,
      repo_name,
      pr_title,
      head_ref
    } = payload;

    if (action === 'opened' || action === 'synchronize' || action === 'reopened') {
      console.log(`\n==================================================`);
      console.log(`YENİ PR YAKALANDI! [${action.toUpperCase()}]`);
      console.log(`Repo: ${repo_name} | PR #${pr_number}: ${pr_title} | Branch: ${head_ref}`);
      console.log(`==================================================\n`);

      await CodeReviewAgent.callAgent(payload, "/review");

    } else {
      console.log(`PR ${action} edildi, işlem yapmıyoruz.`);
    }
  } else if (event === 'issue_comment') {
    const { repo_name, pr_number, pr_title } = payload;
    const slug = isAgentSlug(payload.slug) ? payload.slug : "/review";

    console.log(`\n==================================================`);
    console.log(`PR YORUMU İLE TETİKLENDİ! [${slug}]`);
    console.log(`Repo: ${repo_name} | PR #${pr_number}: ${pr_title}`);
    console.log(`==================================================\n`);

    await CodeReviewAgent.callAgent(payload, slug);
  }

  res.status(200).send('Webhook received');
};