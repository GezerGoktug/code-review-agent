import { App } from "@octokit/app";

const app = new App({
  appId: Number(process.env.GITHUB_APP_ID),
  privateKey: process.env.GITHUB_PRIVATE_KEY!,
});

async function getOctokit() {
  return app.getInstallationOctokit(+process.env.GITHUB_APP_INSTALLATION_ID!);
}

export default getOctokit;
