export type SecurityTool = 'semgrep' | 'gitleaks';

export interface IAgentPayload {
tool: SecurityTool;
  filePath: string;
  ruleId: string;
  message: string;
  scope: string; 
  lineNumber?: number;
  functionName?: string | null;
}

export interface ISemgrepResult {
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

export interface IGitleaksResult {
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

export type PullRequestAction = 'opened' | 'synchronize' | 'reopened' | 'closed';

export interface IGithubWebhookPayload {
  action: PullRequestAction;
  pr_number: number;
  repo_name: string;
  pr_title: string;
  head_ref: string;
  diff_content: string;
  semgrep_results?: ISemgrepResult[];
  gitleaks_results?: IGitleaksResult[];
}