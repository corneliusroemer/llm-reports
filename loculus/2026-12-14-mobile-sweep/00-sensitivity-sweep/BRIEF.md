# Sensitivity sweep brief (report only)

The investigation folder /home/user/claude-devcontainer/investigations/2026-12-14-loculus-mobile-sweep/ (a mobile-bug sweep of pathoplexus.org, a public website) is about to be pushed to a PUBLIC GitHub repo. Screen your assigned part for anything that should not be public.

**Do not fix, edit, delete, move or redact anything, and do not commit or push.** Report only. For each finding, give the file:line (or image path), a short quote or description, and a rating: "likely harmless" or "ask the user". The coordinator will ask the user about every "ask the user" item. Don't decide on your own that something is fine to remove.

Look for:
- Secrets: tokens, API keys, cookies, Authorization headers, passwords, session IDs, signed URLs. Grep text files (md, json, jsonl, log, txt, tsv, html, js, sh, py, out, err) case-insensitively for: token, secret, password, passwd, authorization, bearer, cookie, api[_-]?key, ghp_, gho_, github_pat, sk-, AKIA, session_, keycloak credentials. trufflehog/gitleaks are not installed; say so.
- Personal data beyond public sequence metadata: email addresses (other than noreply/example/public org addresses), private individuals' names, phone numbers. Author names and institutions shown in public sequence metadata are public. Note them as harmless unless they appear somewhere odd.
- Internal or environment details: local filesystem paths (/root, /home/user, /tmp/claude-*, upload IDs), internal hostnames or IPs, claude.ai session links, environment variable dumps, proxy CA or credentials paths.
- Quotes of the user's own words or private decisions (for example in 00-user-decisions.md, 00-shared-brief.md, 00-agent-mistakes.md). Flag these as "ask the user", since they may or may not want them public.
- Anything that looks logged-in, an account page, or non-public data. All browsing should have been anonymous, so flag any sign of a logged-in session.
- Images: there are many PNG screenshots. Don't view them all. List the screenshots of login or Keycloak pages, account pages or anything with "auth", "login", "account" or "user" in the name, and view those plus a random sample of about 10 others with the Read tool. Report anything personal visible in them.
- Size: list any single file over 20 MB.

Write findings with Bash heredoc (the Write tool is blocked for subagents) to your assigned output file. Keep it short: a findings table, then one line on what you checked. Hand back at most 8 lines: the counts per rating and the "ask the user" items. Don't schedule reminders and don't use Docs or artifacts tools. Wait in the foreground; don't hand back while jobs run.
