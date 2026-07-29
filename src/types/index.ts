export type SecurityTool = 'semgrep' | 'gitleaks';

export interface SecurityFindingsContextItem {
  tool: SecurityTool;
  filePath: string;
  ruleId: string;
  message: string;
  scope: string;
  lineNumber?: number;
  functionName?: string | null;
}

export interface SemgrepResult {
  check_id: string;
  path: string;
  start: { line: number; col: number; offset: number };
  end: { line: number; col: number; offset: number };
  extra: {
    message: string;
    severity: string;
    fingerprint?: string;
    lines?: string;
    validation_state?: string;
    engine_kind?: string;
    metadata?: Record<string, unknown>;
  };
}

export interface GitleaksResult {
  ruleId?: string;
  RuleID?: string;
  message?: {
    text: string;
  };
  Description?: string;
  File?: string;
  locations?: Array<{
    physicalLocation?: {
      artifactLocation?: {
        uri?: string;
      }
    }
  }>;
  partialFingerprints?: Record<string, unknown>;
  properties?: Record<string, unknown>;
}

export type PullRequestAction = 'opened' | 'synchronize' | 'reopened' | 'closed' | 'created';
export type AgentSlug = "/review" | "/refactor" | "/explain";

export interface GithubWebhookPayload {
  action: PullRequestAction;
  pr_number: number;
  repo_name: string;
  pr_title: string;
  head_ref: string;
  base_ref: string;
  commit_sha: string;
  diff_content: string;
  slug?: AgentSlug;
  semgrep_results?: SemgrepResult[];
  gitleaks_results?: GitleaksResult[];
}

export type EditType = "added" | "modified" | "deleted" | "renamed";
export type SupportedLanguage = "java" | "python" | "javascript" | "other";

export interface HunkContextItem {
  filePath: string;
  language: SupportedLanguage;
  editType: EditType;
  functionName: string;
  startLine: number;
  endLine: number;
  diffText: string;
  scopeCode: string;
  hasAddition: boolean;
  tokens: number;
}

export interface FileContextGroup {
  filePath: string;
  language: SupportedLanguage;
  editType: EditType;
  hunkContexts: HunkContextItem[];
  totalTokens: number;
}

export interface LlmContextPipelineResult {
  isLargePr: boolean;
  totalEstimatedTokens: number;
  includedContext: HunkContextItem[];
  skippedFileNames: string[];
  droppedFileNames: string[];
  deletedFileNames: string[];
}

export type IssueCategory = "security" | "bug" | "performance" | "maintainability" | "style";

export type IssueSeverity = "critical" | "high" | "medium" | "low";

export type DetectedBy = "semgrep" | "gitleaks" | "manual-review";

interface ReviewFinding {
  filePath: string;
  startLine: number;
  endLine: number;
  category: IssueCategory;
  severity: IssueSeverity;
  detectedBy: DetectedBy;
  title: string;
  codeSnippet: string;
  explanation: string;
}

export interface ReviewAgentResponse {
  summary: string;
  findings: ReviewFinding[];
}

interface RefactorSuggestion {
  filePath: string;
  startLine: number;
  endLine: number;
  category: IssueCategory;
  severity: IssueSeverity;
  detectedBy: DetectedBy;
  title: string;
  existingCode: string;
  suggestedCode: string;
  explanation: string;
}

export interface RefactorAgentResponse {
  summary: string;
  suggestions: RefactorSuggestion[];
}

interface FileExplanation {
  filePath: string;
  title: string;
  explanation: string;
  codeSnippet?: string;
}

export interface ExplainAgentResponse {
  summary: string;
  fileExplanations: FileExplanation[];
}
