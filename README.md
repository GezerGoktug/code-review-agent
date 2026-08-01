# **Code Review Agent**

Code Review Agent is an AI-powered agent that monitors GitHub Pull Request events and comment changes in real time, analyzes them, detects security vulnerabilities, and provides actionable suggestions. It tracks opened or updated PRs, changed files, and new comments to deliver automatic code review, refactoring proposals, and change documentation.

---

### 🔑 **Features**

- **Automatic PR Analysis:**
  - The Review Agent is triggered automatically whenever a Pull Request is opened or updated.
  - It analyzes the code changes in the PR and publishes the detected security vulnerabilities and potential issues as a bot comment on the GitHub PR.

- **Agent Triggering via Slash Commands:**
  Different agents can be triggered by writing special commands in PR comments:

  - **`/review`** — Triggers the Review Agent. The Review Agent detects security vulnerabilities and critical issues in the PR's code changes and presents its findings as a structured PR comment.

  - **`/refactor`** — Triggers the Refactor Agent. The Refactor Agent focuses on parts of the PR changes that contain security vulnerabilities or problematic code, and provides concrete code suggestions. It demonstrates how the existing code can be improved with code snippets.

  - **`/explain`** — Triggers the Explain Agent. The Explain Agent analyzes the PR's code changes and produces a human-readable explanation documenting what changed, why it changed, and what the potential impact of those changes is on the system.

---

### 🔨 **Technologies Used**

- **Node.js & TypeScript:** Runtime environment and type-safe codebase for the application.
- **Express.js:** REST API server that receives webhook requests from GitHub Workflows.
- **LangChain:** Framework for building LLM-powered applications; used to construct agent chains.
- **LangGraph:** Graph-based orchestration library for managing agent workflows. Enables stateful and cyclical multi-agent pipelines.
- **Octokit (GitHub REST API):** Used to fetch PR information and file contents, and to publish analysis results as PR comments.
- **Tree-sitter:** AST (Abstract Syntax Tree)-based code analysis library with JavaScript, Python, and Java support. Used to extract the nearest enclosing scope (function or class block) around the changed lines.
- **gpt-tokenizer:** Used to estimate the token size of the context to be sent to the LLM and to manage the context limit.
- **gitdiff-parser:** Parses raw Git diff output into a structured, hunk-and-file-level processable format.
- **Semgrep:** SAST (Static Application Security Testing) tool running inside the GitHub Workflow. Detects security vulnerabilities in code using OWASP rule sets.
- **Gitleaks:** Secret scanning tool running inside the GitHub Workflow. Checks whether sensitive data such as API keys and passwords have been leaked into the codebase.
- **Docker:** The application server and Ngrok run on Docker. This provides a consistent, isolated, and dependency-independent runtime environment during development.
- **Ngrok:** A tunneling tool that exposes the Express server port running inside the Docker container to the internet. It is used because GitHub requires a real, publicly accessible external endpoint to deliver webhook requests to.

---

### 🤖 **Agent Workflow**

#### 1. Triggering via GitHub Workflow

When a PR is opened, updated, or a comment containing a valid slash command is added to a monitored repository, the GitHub Workflow (`.github/workflows/`) is triggered.

Before sending the webhook request, the Workflow runs two **pre-scan** security checks:

- **Gitleaks** → Scans the code for secret leaks such as API keys and tokens.
- **Semgrep** → Performs SAST analysis with the OWASP rule set and detects security vulnerabilities.

The scan results are converted to JSON format. The Workflow then combines PR metadata (pr_number, repo_name, head_ref, base_ref, commit_sha, slug, diff_content), Gitleaks and Semgrep results, and a **Webhook Secret Key** for security into a single payload and sends it as a `POST` request to the webhook endpoint exposed via Ngrok.

#### 2. Webhook and Middleware Layer

The incoming request first passes through a **security middleware**. The value sent in the `X-Secret-Token` header is compared against the system's secret key; if they do not match, the request is rejected.

After validation, two scenarios are evaluated:

| Event | Behavior |
|---|---|
| PR change (`pull_request`) | Slug is automatically set to `/review` and the Review Agent is triggered |
| PR comment (`issue_comment`) | The slug (`/review`, `/refactor`, `/explain`) is detected from the comment and the corresponding agent is triggered |

#### 3. Graph-Based Agent Architecture with LangGraph

The agent system is designed as a **StateGraph** with **LangGraph**. The execution flows through the following nodes in order:

1. **`buildAgentContext`** — The entry point of the graph. Fetches the PR diff, filters irrelevant files, extracts enclosing code scopes via Tree-sitter, and builds both the code diff context and the security findings context. Routes to the appropriate sub-agent based on the slug.

2. **`reviewAgent` / `refactorAgent` / `explainAgent`** — Only one of these runs per execution, determined by the slug. Each agent receives the prepared context, invokes the LLM with its own system prompt, and returns the analysis result.

3. **`prCommentPublishGithub`** — The final shared node. Receives the agent's response, formats it into structured Markdown based on which agent produced it, and publishes it as a bot comment on the GitHub PR via Octokit.

#### 4. Context Construction (buildAgentContext)

Instead of sending raw diffs to the LLM, an intelligent context-building pipeline runs:

**Filtering:**
- Binary files (images, fonts, archives, etc.), lock files, and directories such as `node_modules`, `dist`, and `build`, as well as minified files, are automatically excluded.

**Scope Extraction with Tree-sitter:**
- For each hunk where changes occur, the latest version of the file is fetched from the GitHub API.
- **Tree-sitter** (with JavaScript, Python, and Java language support) is used to detect the nearest enclosing function or class block containing the changed line.
- This way, the LLM sees not just the diff lines, but the full function context in which the change occurred.

**Strategy Based on PR Size:**

The token count is compared against a `~100,000` token limit:

| PR Size | Strategy |
|---|---|
| **Small PR** | All hunks and scope code for all files are included in the context |
| **Large PR** | Deleted files are noted by name only. Remaining files are sorted by language priority (Java → Python → JS → other) and token size. Only hunks containing additions are included. As the budget is exceeded, files are first reduced to "name-only" and then dropped entirely |

**Security Context:**
- The same Tree-sitter scope extraction is applied to the file paths in the Semgrep and Gitleaks results.
- Findings are formatted along with which tool they came from (Semgrep SAST / Gitleaks Secret Scan), the rule ID, and the relevant code block.

#### 5. Sub-Agents and Context Distribution

The prepared contexts are passed to the relevant agent based on the slug:

| Agent | Code Diff Context | Security Findings Context |
|---|---|---|
| **Review Agent** | ✅ | ✅ |
| **Refactor Agent** | ✅ | ✅ |
| **Explain Agent** | ✅ | ❌ |

The reason security test results are also sent to the Review and Refactor agents is to enable the LLM to produce more accurate, hallucination-free results by leveraging already-detected findings rather than trying to discover them from scratch. This is a **hybrid** approach: the precision of static analysis tools is combined with the comprehension capacity of the LLM.

#### 6. Publishing the PR Comment (prCommentPublishGithub)

The response from the agent is converted into a different Markdown format depending on which agent (review/refactor/explain) produced it, and then published as a bot comment on the GitHub PR via **Octokit**.

---

### 🖼️ **Screenshots**

<img width="500" src="https://github.com/user-attachments/assets/5ddada2d-0766-49aa-a1e0-137a30f2a93d" />
<img width="500" src="https://github.com/user-attachments/assets/e448feb3-5fa7-44eb-9c01-7a7ffb427613" />
<img width="500" src="https://github.com/user-attachments/assets/e866846e-686d-4a85-9641-a2bd600e9c8f" />
<img width="500" src="https://github.com/user-attachments/assets/fdbb8b9b-ba05-4d21-b43b-781d0aab7bcb" />
<img width="500" src="https://github.com/user-attachments/assets/4f6f5765-f88e-4093-88a8-b866ec37bb75" />
<img width="500" src="https://github.com/user-attachments/assets/ddc0b7be-5116-4b0d-925e-c8d263487e23" />
<img width="500" src="https://github.com/user-attachments/assets/80aeb0e1-98a3-45b0-9c4e-8dfad55837ef" />
<img width="500" src="https://github.com/user-attachments/assets/d975d086-ed4e-441f-84b4-f21f30473f4e" />
<img width="500" src="https://github.com/user-attachments/assets/fcacc346-b281-476c-b16c-acc2ced150cd" />


---

## Contribute 🤝

- You can use the [Issues](https://github.com/GezerGoktug/code-review-agent) tab for bug reports and suggestions.
- If you want to contribute, create a fork and submit a pull request.
