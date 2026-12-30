# Security boundaries

Static assets are public. Case APIs require a server-side application token of at least 24 characters and reject cross-origin requests. The token is held only in page memory. It is a shared workspace secret, not tenant-specific identity. All authenticated reviewers share access; case IDs are not authorization credentials. Add Access identity and tenant policies before multi-user sensitive disclosures.

The UI uses textContent, never model-generated HTML. CSP restricts scripts, style and connections to the origin. Evidence bodies, records, claims and request counts are bounded. Inventory files are previewed locally and sent only when creating a case.

WorkspaceGate atomically enforces fixed-hour limits across every case: ten creation attempts and thirty chat attempts. Case jobs have a ten-request lifetime cap and three inference attempts. This bounds authenticated writes but does not replace IP/platform rate limits or billing alerts. GET requests are not application-throttled.

Evidence and conversation remain untrusted. The model has no tools or external fetching capabilities. Conversation is bounded and not a citation source. Each claim needs exact meaningful quotations; structural checks cannot prove factual entailment or defeat every injection attempt. No unsupported 'unaffected' decision is produced by deterministic matching.

Bodies are read before state, and case mutations serialized. Inference completion reloads state and refuses to save expired/deleted/replaced work. Draft findings and inference timestamp are retained, stale output flagged and excluded from new conversation context. Legacy summary-format output is marked stale.

Safe inference codes are logged and stored: timeout, provider_error, bad_json, bad_citation. No evidence, questions, response bodies or credentials are logged by application code. Observability is enabled with invocation logs and traces disabled, and query strings redacted. Provider/account metadata and retention policies remain separate from case retention.

No exploit reproduction, patch execution, signature verification, cryptographic analysis or autonomous deployment is implemented. Model output is an unverified draft, not remediation proof.
