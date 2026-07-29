import { Request, Response } from "express";
import { GithubWebhookPayload } from "../types";
import CodeReviewAgent from "../agents";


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

      await CodeReviewAgent.callAgent(payload, "/refactor");

    } else {
      console.log(`PR ${action} edildi, işlem yapmıyoruz.`);
    }
  }

  res.status(200).send('Webhook received');
};