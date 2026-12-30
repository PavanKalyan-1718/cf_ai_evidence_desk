# Security boundaries

Assets are public; case APIs require a server-side application secret. Authentication is checked before object routing. Cross-origin browser requests are rejected, and no permissive CORS headers are returned. The UI uses textContent for untrusted evidence and model output; no markdown HTML rendering. CSP forbids third-party scripts, frames and network connections. Request bodies, evidence records, source text, model output size and per-case jobs are bounded.

Untrusted advisory text may contain instructions. It is placed in a data envelope; the system instruction forbids commands, browsing and remediation execution. No model tools exist, so a draft cannot mutate external systems. This reduces consequence, not all prompt-injection risk. Generated prose can be wrong even when quotations are valid.

Case storage expires after 24 hours. Cleanup is alarm-driven and also enforced on reads. Provider inference retention, platform metadata and account-level logging are separate policies. Cloudflare observability is disabled in project configuration; that is not a guarantee that no platform metadata exists. Do not use embargoed advisories or personal data in a public evaluation deployment.

The workspace token is a bearer secret. Protect it with TLS, rotate it and restrict reviewer access. The application does not provide account-wide abuse prevention, individual identities or tenant ownership. Before public deployment, configure platform request limits and Access; current per-case quotas alone are insufficient for an open service. Never paste a provider API token into the browser. No request bodies or secrets are logged by application code.

No exploit reproduction, WAF deployment, patch execution, signature verification, cryptographic analysis or autonomous security changes are implemented.
