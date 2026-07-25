import { Request, Response } from "express";
import gitDiffParser from "gitdiff-parser";
import Parser, { type SyntaxNode, type Language } from "tree-sitter";
import octokit from "../config/octokit";
import JavaScript from "tree-sitter-javascript";
import Python from "tree-sitter-python";
import Java from "tree-sitter-java";
import { IAgentPayload, IGithubWebhookPayload } from "../types";

async function fetchFileContent(owner: string, repo: string, filePath: string, ref: string): Promise<string | null> {
  try {
    const response = await octokit.rest.repos.getContent({
      owner,
      repo,
      path: filePath,
      ref,
    });

    if ('content' in response.data && typeof response.data.content === 'string') {
      return Buffer.from(response.data.content, 'base64').toString('utf-8');
    }
    return null;
  } catch (error) {
    console.error(`Dosya çekilemedi (${filePath}):`, error);
    return null;
  }
}

function getParserForFile(filePath: string): Parser {
  const parser = new Parser();

  if (filePath.endsWith('.py')) {
    parser.setLanguage(Python as Language);
  } else if (filePath.endsWith('.java')) {
    parser.setLanguage(Java as Language);
  } else {
    parser.setLanguage(JavaScript as Language);
  }

  return parser;
}

function getEnclosingScope(fileContent: string, targetLine: number, filePath: string) {
  const parser = getParserForFile(filePath);
  const tree = parser.parse(fileContent);
  const lineIndex = Math.max(0, targetLine - 1);
  let currentNode: SyntaxNode | null = tree.rootNode.descendantForPosition({ row: lineIndex, column: 0 });

  const scopeNodeTypes = [
    'function_declaration', 'function_definition',
    'method_definition', 'method_declaration',
    'arrow_function',
    'class_declaration', 'class_definition',
    'constructor_declaration'
  ];

  while (currentNode) {
    if (scopeNodeTypes.includes(currentNode.type)) {
      const nameNode = currentNode.childForFieldName('name');
      const scopeType = currentNode.type.includes('class') ? 'class' : 'function';

      return {
        functionName: nameNode ? nameNode.text : `anonymous_${scopeType}`,
        startLine: currentNode.startPosition.row + 1,
        endLine: currentNode.endPosition.row + 1,
        codeSnippet: currentNode.text,
      };
    }
    currentNode = currentNode.parent;
  }

  return {
    functionName: 'global_file_scope',
    startLine: 1,
    endLine: fileContent.split('\n').length,
    codeSnippet: fileContent,
  };
}

function getChangedFilesFromDiff(diffContent: string): string[] {
  const parsedFiles = gitDiffParser.parse(diffContent);
  return parsedFiles.map(file => file.newPath).filter(Boolean) as string[];
}

async function prepareAgentPayloads(payload: IGithubWebhookPayload) {
  const {
    repo_name,
    head_ref,
    diff_content,
    gitleaks_results,
    semgrep_results
  } = payload;
  const [owner, repo] = repo_name.split('/');
  const changedFiles = getChangedFilesFromDiff(diff_content);

  const agentPayloads: IAgentPayload[] = [];

  if (semgrep_results && semgrep_results.length > 0) {
    console.log(`Semgrep Bulguları İşleniyor...`);

    for (const issue of semgrep_results) {
      if (issue.path === 'pr.diff' || !changedFiles.includes(issue.path)) continue;

      const filePath = issue.path;
      const lineNumber = issue.start.line;
      const ruleId = issue.check_id;
      const message = issue.extra.message;

      const fullContent = await fetchFileContent(owner, repo, filePath, head_ref);

      if (fullContent) {
        const scope = getEnclosingScope(fullContent, lineNumber, filePath);

        agentPayloads.push({
          tool: 'semgrep',
          filePath,
          lineNumber,
          ruleId,
          message,
          scope: scope.codeSnippet,
          functionName: scope.functionName
        });
      }
    }
  }

  if (gitleaks_results && gitleaks_results.length > 0) {
    console.log(`Gitleaks Bulguları İşleniyor...`);

    for (const leak of gitleaks_results) {
      const message = leak.message?.text || leak.Description || 'Bilinmeyen Gitleaks sızıntısı';
      const filePath = leak.locations?.[0]?.physicalLocation?.artifactLocation?.uri || leak.File || 'Bilinmiyor';
      const ruleId = leak.ruleId || leak.RuleID || 'unknown-rule';

      agentPayloads.push({
        tool: 'gitleaks',
        filePath,
        ruleId,
        message,
        scope: 'Secret Sızıntısı',
      });
    }
  }

  return agentPayloads;
}

export const handleGithubPrEvent = async (req: Request, res: Response) => {
  const event = req.headers['x-github-event'];
  const payload: IGithubWebhookPayload = req.body;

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

      const agentPayloads = await prepareAgentPayloads(payload);

      if (agentPayloads.length > 0) {
        console.dir(agentPayloads, { depth: null, colors: true });
      } else {
        console.log(`Kod temiz! Semgrep veya Gitleaks herhangi bir zafiyet bulamadı.`);
      }

    } else {
      console.log(`PR ${action} edildi, işlem yapmıyoruz.`);
    }
  }

  res.status(200).send('Webhook received');
};