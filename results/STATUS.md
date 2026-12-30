# Real-model evaluation status

**Not run. No real-model pass rate or failures are claimed.** Cloudflare account authentication is not configured on the development machine. Local model doubles do not count as real inference.

`npm run eval:live` executes 18 synthetic cases after explicit cost confirmation. It writes `results/real-model.json` with model, timestamp, per-case schema/citation outcomes, safe failure codes and review flags. Review and commit that artifact after an actual authorized run. Its contract pass rate is not factual-accuracy scoring or proof of prompt-injection resistance. Review flags are deliberately conservative lexical checks and can produce false positives.
