export interface PromptTemplate {
  id: string;
  label: string;
  body: string;
  readOnly: boolean;
}

export const promptTemplates: PromptTemplate[] = [
  {
    id: "repo-architecture",
    label: "Repo architecture tour",
    readOnly: true,
    body: "Explore this repository, explain the architecture, and propose a refactor plan. Do not edit files."
  },
  {
    id: "code-review",
    label: "Code review console",
    readOnly: true,
    body: "Review the current repository for bugs, regressions, missing tests, and safety issues. Do not edit files."
  },
  {
    id: "migration-plan",
    label: "Migration plan",
    readOnly: true,
    body: "Inspect this repository and propose a phased migration plan with risks, rollback points, and tests. Do not edit files."
  },
  {
    id: "release-checklist",
    label: "Release checklist",
    readOnly: true,
    body: "Inspect this repository and produce a release readiness checklist. Do not edit files."
  },
  {
    id: "security-audit",
    label: "Security audit pass",
    readOnly: true,
    body: "Run a read-only security audit of this repository. Focus on local process, filesystem, network, secrets, and permission surfaces. Do not edit files."
  },
  {
    id: "test-repair",
    label: "Test repair plan",
    readOnly: true,
    body: "Inspect failing or missing tests and propose a focused repair plan with the exact commands to run. Do not edit files."
  },
  {
    id: "docs-update",
    label: "Docs update plan",
    readOnly: true,
    body: "Review the current documentation and propose updates needed for this repository's implemented behavior. Do not edit files."
  }
];
