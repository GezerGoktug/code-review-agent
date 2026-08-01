import gitDiffParser, { Change, Hunk, File as GitDiffFile } from "gitdiff-parser";
import { GithubWebhookPayload, SupportedLanguage, EditType, FileContextGroup, HunkContextItem, LlmContextPipelineResult } from "../../../types";
import { countTokens } from "gpt-tokenizer/model/gpt-oss-20b";
import { getEnclosingScope } from "./utils";
import { fetchFileContent } from "../../../libs/octokit.utils";

const IGNORED_BINARY_EXTENSIONS = [
  "png", "jpg", "jpeg", "gif", "bmp", "ico", "svg", "webp", "avif",
  "pdf", "zip", "tar", "gz", "tgz", "rar", "7z",
  "mp3", "mp4", "mov", "avi", "webm", "ogg", "wav",
  "woff", "woff2", "ttf", "eot", "otf",
  "exe", "dll", "so", "dylib", "bin", "class", "jar", "war", "o",
  "lock",
];

const IGNORED_EXACT_FILENAMES = [
  "package-lock.json", "yarn.lock", "pnpm-lock.yaml",
  "poetry.lock", "Pipfile.lock",
  "gradlew", "gradlew.bat",
];

const IGNORED_PATH_PATTERNS: RegExp[] = [
  /(^|\/)node_modules\//,
  /(^|\/)dist\//,
  /(^|\/)build\//,
  /(^|\/)__pycache__\//,
  /(^|\/)\.venv\//,
  /(^|\/)venv\//,
  /(^|\/)target\//,
  /(^|\/)\.gradle\//,
  /\.min\.(js|css)$/,
  /\.(js|ts)\.map$/,
];


const EXTENSION_TO_LANGUAGE: Record<string, SupportedLanguage> = {
  java: "java",
  py: "python",
  js: "javascript",
  jsx: "javascript",
  ts: "javascript",
  tsx: "javascript",
};

const LANGUAGE_PRIORITY_ORDER: SupportedLanguage[] = ["java", "python", "javascript", "other"];

const MAX_CONTEXT_TOKENS = 100_000;
const PROMPT_OVERHEAD_TOKENS = 800;
const SOFT_STOP_BUFFER_TOKENS = 1_500;
const HARD_STOP_BUFFER_TOKENS = 500;


function shouldIgnoreFilePath(filePath: string): boolean {
  if (!filePath) return true;

  const fileName = filePath.split("/").pop() || "";

  if (IGNORED_EXACT_FILENAMES.includes(fileName)) {
    return true;
  }

  const extension = fileName.includes(".") ? fileName.split(".").pop()!.toLowerCase() : "";
  if (extension && IGNORED_BINARY_EXTENSIONS.includes(extension)) {
    return true;
  }

  return IGNORED_PATH_PATTERNS.some((pattern) => pattern.test(filePath));
}

function filterIgnoredDiffFiles(files: GitDiffFile[]): GitDiffFile[] {
  const filtered = files.filter((file) => {
    const targetPath = file.newPath && file.newPath !== "/dev/null" ? file.newPath : file.oldPath;
    if (file.isBinary) return false;
    return !shouldIgnoreFilePath(targetPath);
  });

  const ignoredCount = files.length - filtered.length;
  if (ignoredCount > 0) {
    console.log(`[diff-context] ${ignoredCount} dosya ignore filtresine takıldı, elendi.`);
  }

  return filtered;
}

function detectFileLanguage(filePath: string): SupportedLanguage {
  const extension = filePath.includes(".") ? filePath.split(".").pop()!.toLowerCase() : "";
  return EXTENSION_TO_LANGUAGE[extension] || "other";
}

function estimateTokenCount(text: string): number {
  if (!text) return 0;
  return countTokens(text);
}

function hunkContainsAddition(hunk: Hunk): boolean {
  return hunk.changes.some((change) => change.type === "insert");
}

function numberCodeLines(code: string, startLine: number): string {
  return code
    .split("\n")
    .map((line, index) => `${startLine + index}: ${line}`)
    .join("\n");
}

function reconstructHunkDiffText(hunk: Hunk): string {
  const lines = hunk.changes.map((change: Change) => {
    if (change.type === "insert") return `+${change.content}`;
    if (change.type === "delete") return `-${change.content}`;
    return ` ${change.content}`;
  });
  return [hunk.content, ...lines].join("\n");
}

function getHunkAnchorLine(hunk: Hunk): number {
  const firstInsert = hunk.changes.find((change) => change.type === "insert");
  if (firstInsert && firstInsert.type === "insert") {
    return firstInsert.lineNumber;
  }
  const firstNormal = hunk.changes.find((change) => change.type === "normal");
  if (firstNormal && firstNormal.type === "normal") {
    return firstNormal.newLineNumber;
  }
  return hunk.newStart;
}

async function buildHunkContext(
  owner: string,
  repo: string,
  filePath: string,
  ref: string,
  hunk: Hunk,
  language: SupportedLanguage,
  editType: EditType
): Promise<HunkContextItem | null> {
  const fileContent = await fetchFileContent({ owner, repo, path: filePath, ref });

  if (!fileContent) {
    console.log(`[diff-context] İçerik alınamadı, hunk atlanıyor: ${filePath}`);
    return null;
  }

  const anchorLine = getHunkAnchorLine(hunk);
  const scope = getEnclosingScope(fileContent, anchorLine, filePath);
  const diffText = reconstructHunkDiffText(hunk);
  const hasAddition = hunkContainsAddition(hunk);

  const combinedText = `${diffText}\n${scope.codeSnippet}`;

  return {
    filePath,
    language,
    editType,
    functionName: scope.functionName,
    startLine: scope.startLine,
    endLine: scope.endLine,
    diffText,
    scopeCode: scope.codeSnippet,
    hasAddition,
    tokens: estimateTokenCount(combinedText),
  };
}

async function buildFileContext(
  owner: string,
  repo: string,
  headRef: string,
  baseRef: string,
  file: GitDiffFile
): Promise<FileContextGroup> {
  const editType: EditType =
    file.type === "add" ? "added" :
      file.type === "delete" ? "deleted" :
        file.type === "rename" ? "renamed" : "modified";

  const filePath = file.newPath && file.newPath !== "/dev/null" ? file.newPath : file.oldPath;
  const language = detectFileLanguage(filePath);

  const referenceRef = editType === "deleted" ? baseRef : headRef;

  const hunkContexts: HunkContextItem[] = [];
  for (const hunk of file.hunks) {
    const hunkContext = await buildHunkContext(owner, repo, filePath, referenceRef, hunk, language, editType);
    if (hunkContext) {
      hunkContexts.push(hunkContext);
    }
  }

  const totalTokens = hunkContexts.reduce((sum, item) => sum + item.tokens, 0);

  return { filePath, language, editType, hunkContexts, totalTokens };
}

function pruneFileToAdditionsOnly(fileGroup: FileContextGroup): FileContextGroup {
  const prunedHunks = fileGroup.hunkContexts.filter((hunk) => hunk.hasAddition);
  const totalTokens = prunedHunks.reduce((sum, item) => sum + item.tokens, 0);
  return { ...fileGroup, hunkContexts: prunedHunks, totalTokens };
}

function groupAndSortFilesForBudget(fileGroups: FileContextGroup[]): FileContextGroup[] {
  const sorted: FileContextGroup[] = [];

  for (const language of LANGUAGE_PRIORITY_ORDER) {
    const filesOfLanguage = fileGroups
      .filter((group) => group.language === language)
      .sort((a, b) => b.totalTokens - a.totalTokens);
    sorted.push(...filesOfLanguage);
  }

  return sorted;
}

function selectFilesWithinBudget(sortedFileGroups: FileContextGroup[]): {
  included: HunkContextItem[];
  skippedFileNames: string[];
  droppedFileNames: string[];
} {
  const included: HunkContextItem[] = [];
  const skippedFileNames: string[] = [];
  const droppedFileNames: string[] = [];

  let runningTokens = PROMPT_OVERHEAD_TOKENS;

  for (const fileGroup of sortedFileGroups) {
    if (runningTokens > MAX_CONTEXT_TOKENS - HARD_STOP_BUFFER_TOKENS) {
      console.log(`[diff-context] Hard stop, dosya tamamen düşürüldü: ${fileGroup.filePath}`);
      droppedFileNames.push(fileGroup.filePath);
      continue;
    }

    if (runningTokens + fileGroup.totalTokens > MAX_CONTEXT_TOKENS - SOFT_STOP_BUFFER_TOKENS) {
      console.log(`[diff-context] Bütçe yetersiz, sadece isim olarak eklendi: ${fileGroup.filePath}`);
      skippedFileNames.push(fileGroup.filePath);
      continue;
    }

    included.push(...fileGroup.hunkContexts);
    runningTokens += fileGroup.totalTokens;
  }

  return { included, skippedFileNames, droppedFileNames };
}

async function buildCodeLlmContext(payload: GithubWebhookPayload): Promise<LlmContextPipelineResult> {
  const { repo_name, head_ref, diff_content } = payload;
  const baseRef = payload.base_ref;
  const [owner, repo] = repo_name.split("/");

  console.log(`[diff-context] Pipeline başladı: ${owner}/${repo}`);

  const parsedFiles = gitDiffParser.parse(diff_content);
  const relevantFiles = filterIgnoredDiffFiles(parsedFiles);

  if (relevantFiles.length === 0) {
    console.log(`[diff-context] Ignore sonrası incelenecek dosya kalmadı.`);
    return {
      isLargePr: false,
      totalEstimatedTokens: 0,
      includedContext: [],
      skippedFileNames: [],
      droppedFileNames: [],
      deletedFileNames: [],
    };
  }

  const fullFileGroups: FileContextGroup[] = [];
  for (const file of relevantFiles) {
    const fileGroup = await buildFileContext(owner, repo, head_ref, baseRef, file);
    fullFileGroups.push(fileGroup);
  }

  const totalEstimatedTokens =
    PROMPT_OVERHEAD_TOKENS + fullFileGroups.reduce((sum, group) => sum + group.totalTokens, 0);

  const isLargePr = totalEstimatedTokens > MAX_CONTEXT_TOKENS - SOFT_STOP_BUFFER_TOKENS;

  console.log(
    `[diff-context] ${relevantFiles.length} dosya, tahmini ${totalEstimatedTokens} token. ` +
    `PR sınıfı: ${isLargePr ? "büyük" : "küçük"}.`
  );

  if (!isLargePr) {
    const deletedFileNames = fullFileGroups
      .filter((group) => group.editType === "deleted" && group.hunkContexts.length === 0)
      .map((group) => group.filePath);

    const includedContext = fullFileGroups.flatMap((group) => group.hunkContexts);

    console.log(`[diff-context] Küçük PR, tüm context (${includedContext.length} hunk) gönderiliyor.`);

    return {
      isLargePr: false,
      totalEstimatedTokens,
      includedContext,
      skippedFileNames: [],
      droppedFileNames: [],
      deletedFileNames,
    };
  }

  const deletedFileNames = fullFileGroups
    .filter((group) => group.editType === "deleted")
    .map((group) => group.filePath);

  const nonDeletedGroups = fullFileGroups.filter((group) => group.editType !== "deleted");

  const prunedGroups = nonDeletedGroups.map(pruneFileToAdditionsOnly);
  const sortedGroups = groupAndSortFilesForBudget(prunedGroups);
  const { included, skippedFileNames, droppedFileNames } = selectFilesWithinBudget(sortedGroups);

  console.log(
    `[diff-context] Büyük PR sonucu: ${included.length} hunk dahil, ` +
    `${skippedFileNames.length} dosya isim-only, ${droppedFileNames.length} dosya tamamen düşürüldü, ` +
    `${deletedFileNames.length} silinen dosya isim-only.`
  );

  return {
    isLargePr: true,
    totalEstimatedTokens,
    includedContext: included,
    skippedFileNames,
    droppedFileNames,
    deletedFileNames,
  };
}

function formatCodeLlmContextForPrompt(result: LlmContextPipelineResult): string {
  const fileSections: string[] = [];

  const hunksByFile = new Map<string, HunkContextItem[]>();
  for (const hunk of result.includedContext) {
    const list = hunksByFile.get(hunk.filePath) ?? [];
    list.push(hunk);
    hunksByFile.set(hunk.filePath, list);
  }

  for (const [filePath, hunks] of hunksByFile) {
    const fileLines: string[] = [`## File: '${filePath}'`];

    const hunksByScope = new Map<string, HunkContextItem[]>();
    for (const hunk of hunks) {
      const scopeKey = `${hunk.functionName}:${hunk.startLine}:${hunk.endLine}`;
      const list = hunksByScope.get(scopeKey) ?? [];
      list.push(hunk);
      hunksByScope.set(scopeKey, list);
    }

    for (const scopeHunks of hunksByScope.values()) {
      const firstHunk = scopeHunks[0];

      fileLines.push("");
      fileLines.push(`### ${firstHunk.functionName} (line ${firstHunk.startLine}-${firstHunk.endLine})`);
      fileLines.push("");

      for (const hunk of scopeHunks) {
        fileLines.push(hunk.diffText);
        fileLines.push("");
      }

      fileLines.push("Full function after change (format: '<line number>: <code>'):");
      fileLines.push(numberCodeLines(firstHunk.scopeCode, firstHunk.startLine));
    }

    fileSections.push(fileLines.join("\n"));
  }

  if (result.skippedFileNames.length > 0) {
    fileSections.push(
      [
        "Additional modified files (insufficient token budget to process):",
        ...result.skippedFileNames.map((name) => `- ${name}`),
      ].join("\n")
    );
  }

  if (result.droppedFileNames.length > 0) {
    fileSections.push(
      [
        "Files fully omitted (hard token limit reached):",
        ...result.droppedFileNames.map((name) => `- ${name}`),
      ].join("\n")
    );
  }

  if (result.deletedFileNames.length > 0) {
    fileSections.push(
      ["Deleted files:", ...result.deletedFileNames.map((name) => `- ${name}`)].join("\n")
    );
  }

  if (fileSections.length === 0) {
    return "PR içinde incelenecek bir kod değişikliği bulunamadı.";
  }

  return fileSections.join("\n\n");
}

export { buildCodeLlmContext, formatCodeLlmContextForPrompt };