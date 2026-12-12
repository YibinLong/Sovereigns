# Repository workflow

## Commits

Use Conventional Commits for every commit. Write a lowercase type, an optional scope, and a concise imperative description.

- `feat: add a tactical camera`
- `docs: describe the asset pipeline`
- `fix(board): correct square selection after rotation`

## Pull requests

For future changes, work on a short-lived branch and open a GitHub PR against `main` for tracking. Use a Conventional Commit title and briefly describe what changed and how it was verified.

Review the diff and run relevant checks. GitHub prevents authors from approving their own PRs. If using the author's account, merge promptly once checks pass and repository rules allow it. If independent approval is required, request it and wait. Use the PR title as the squash commit subject so `main` retains Conventional Commit history.
