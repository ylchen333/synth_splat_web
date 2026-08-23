# Live build protection

The production Cloudflare build is owner-controlled. Do not create, edit, move, or
delete any live-build file unless the user explicitly approves that specific live
change in the current conversation.

Protected live-build paths include:

- `viewer/**`
- `functions/**`
- `scripts/build-pages.mjs`
- `scripts/build-pages.sh`
- `wrangler.jsonc`
- the `build`, `build:live`, and `dev` commands in `package.json`
- Cloudflare or production deployment workflows and configuration

Local-only work may modify `local/**`, `scripts/build-local.mjs`, and the
`build:local` or `dev:local` commands without production approval, provided it
does not alter production behavior.

Approval is not implied by a general request to work on the project. Ask before
touching a protected path when the request does not explicitly authorize a live
change. Reading, reviewing, and testing protected files is allowed.
