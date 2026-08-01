import { Request, Response } from "express";
import { AgentSlug, GithubWebhookPayload } from "../types";
import CodeReviewAgent from "../agents";
import { createPrReview } from "../libs/octokit.utils";

const AGENT_SLUGS: AgentSlug[] = ["/review", "/refactor", "/explain"];

function isAgentSlug(value: unknown): value is AgentSlug {
  return typeof value === "string" && (AGENT_SLUGS as string[]).includes(value);
}


const getAgentStartMessage = (slug: AgentSlug): string[] => {
  const templates: Record<AgentSlug, string[]> = {
    "/explain": [
      "## ⏳ **Walkthrough in Progress...**",
      "🤖 *I've received your request! I am currently analyzing the PR to generate a detailed walkthrough. I'll post the results shortly.* 🚀"
    ],
    "/refactor": [
      "## ⏳ **Refactoring Analysis Started...**",
      "🤖 *I'm currently scanning the codebase for refactoring opportunities. Hang tight, suggestions will be posted soon!* 🛠️"
    ],
    "/review": [
      "## ⏳ **Code Review Initiated...**",
      "🤖 *I've started reviewing your changes. I will drop my feedback and potential issues here in a moment.* 🔍"
    ]
  };

  return templates[slug] || [
    "## ⏳ **Processing...**",
    "🤖 *The AI agent has started processing your request. Please hold on.* ⏳"
  ];
};

export const handleGithubWebhook = async (req: Request, res: Response) => {
  const event = req.headers['x-github-event'];
  const payload: GithubWebhookPayload = req.body;

  const {
    action,
    pr_number,
    repo_name,
    pr_title,
    head_ref,
    commit_sha
  } = payload;
  const [owner, repo] = repo_name.split('/');

  if (event === 'pull_request') {

    if (action === 'opened' || action === 'synchronize' || action === 'reopened') {
      console.log(`\n==================================================`);
      console.log(`YENİ PR YAKALANDI! [${action.toUpperCase()}]`);
      console.log(`Repo: ${repo_name} | PR #${pr_number}: ${pr_title} | Branch: ${head_ref}`);
      console.log(`==================================================\n`);

      await createPrReview({
        owner,
        repo,
        pull_number: pr_number,
        commit_id: commit_sha,
        event: "COMMENT",
        body: getAgentStartMessage("/review").join("\n"),
        comments: [],
      })
      await CodeReviewAgent.callAgent(payload, "/review");

    } else {
      console.log(`PR ${action} edildi, işlem yapmıyoruz.`);
    }
  } else if (event === 'issue_comment') {
    const slug = isAgentSlug(payload.slug) ? payload.slug : "/review";

    console.log(`\n==================================================`);
    console.log(`PR YORUMU İLE TETİKLENDİ! [${slug}]`);
    console.log(`Repo: ${repo_name} | PR #${pr_number}: ${pr_title}`);
    console.log(`==================================================\n`);

    await createPrReview({
      owner,
      repo,
      pull_number: pr_number,
      commit_id: commit_sha,
      event: "COMMENT",
      body: getAgentStartMessage(slug).join("\n"),
      comments: [],
    })
    await CodeReviewAgent.callAgent(payload, slug);
  }

  res.status(200).send('Webhook received');
};