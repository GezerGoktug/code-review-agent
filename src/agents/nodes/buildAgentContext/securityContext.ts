import gitdiffParser from "gitdiff-parser";
import { SecurityFindingsContextItem, GithubWebhookPayload, SemgrepResult, GitleaksResult } from "../../../types";
import { getEnclosingScope } from "./utils";
import { fetchFileContent } from "../../../libs/octokit.utils";

async function buildSemgrepResultsContext(
    semgrepResults: SemgrepResult[] | undefined,
    changedFiles: string[],
    { owner, repo, head_ref }: { owner: string, repo: string, head_ref: string }
) {
    if (!semgrepResults)
        return [];

    const resultsContext: SecurityFindingsContextItem[] = [];

    if (semgrepResults && semgrepResults.length > 0) {
        console.log(`Semgrep Bulguları İşleniyor...`);

        for (const issue of semgrepResults) {
            if (issue.path === 'pr.diff' || !changedFiles.includes(issue.path)) continue;

            const filePath = issue.path;
            const lineNumber = issue.start.line;
            const ruleId = issue.check_id;
            const message = issue.extra.message;

            const fullContent = await fetchFileContent({ owner, repo, path: filePath, ref: head_ref });

            if (fullContent) {
                const scope = getEnclosingScope(fullContent, lineNumber, filePath);

                resultsContext.push({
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

    return resultsContext;
}

async function buildGitLeaksResultsContext(gitleaksResults: GitleaksResult[] | undefined) {
    if (!gitleaksResults)
        return [];

    const resultsContext: SecurityFindingsContextItem[] = [];

    console.log(`Gitleaks Bulguları İşleniyor...`);


    for (const leak of gitleaksResults) {
        const message = leak.message?.text || leak.Description || 'Bilinmeyen Gitleaks sızıntısı';
        const filePath = leak.locations?.[0]?.physicalLocation?.artifactLocation?.uri || leak.File || 'Bilinmiyor';
        const ruleId = leak.ruleId || leak.RuleID || 'unknown-rule';

        resultsContext.push({
            tool: 'gitleaks',
            filePath,
            ruleId,
            message,
            scope: 'Secret Sızıntısı',
        });
    }
    return resultsContext;
}

async function buildSecurityFindingsContext(payload: GithubWebhookPayload) {
    const {
        repo_name,
        head_ref,
        diff_content,
        gitleaks_results,
        semgrep_results
    } = payload;
    const [owner, repo] = repo_name.split('/');
    const parsedFiles = gitdiffParser.parse(diff_content);
    const changedFiles = parsedFiles.map(file => file.newPath).filter(Boolean) as string[];

    const gitLeaksResultsContext = await buildGitLeaksResultsContext(gitleaks_results);
    const semgrepResultsContext = await buildSemgrepResultsContext(semgrep_results, changedFiles, { owner, repo, head_ref });
    return [
        ...semgrepResultsContext,
        ...gitLeaksResultsContext
    ];
}

function formatSecurityFindingsForPrompt(findings: SecurityFindingsContextItem[]): string {
    if (findings.length === 0) {
        return "Semgrep ve Gitleaks taramalarında bu PR için herhangi bir bulgu tespit edilmedi.";
    }

    const findingsByFile = new Map<string, SecurityFindingsContextItem[]>();
    for (const finding of findings) {
        const list = findingsByFile.get(finding.filePath) ?? [];
        list.push(finding);
        findingsByFile.set(finding.filePath, list);
    }

    const fileSections: string[] = [];

    for (const [filePath, fileFindings] of findingsByFile) {
        const lines: string[] = [`## File: '${filePath}'`];

        for (const finding of fileFindings) {
            const toolLabel = finding.tool === "semgrep" ? "Semgrep (SAST)" : "Gitleaks (Secret Scan)";
            const locationLabel = finding.lineNumber ? ` (line ${finding.lineNumber})` : "";

            lines.push("");
            lines.push(`### [${toolLabel}] ${finding.ruleId}${locationLabel}`);
            lines.push(`Message: ${finding.message}`);

            if (finding.functionName) {
                lines.push(`Function: ${finding.functionName}`);
            }

            if (finding.scope) {
                lines.push("Code:");
                lines.push(finding.scope);
            }
        }

        fileSections.push(lines.join("\n"));
    }

    return fileSections.join("\n\n");
}

export { buildSecurityFindingsContext, formatSecurityFindingsForPrompt };
