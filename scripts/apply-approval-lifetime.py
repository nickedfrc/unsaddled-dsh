"""Close other approval presentations after a single answer settles the request."""
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
method = '''async decide(req, session) {
    if (req.signal?.aborted) return "cancelled";
    if (this.effectivePolicy(session) === "never") return "rejected";
    const answerLifetime = new AbortController();
    const signal = req.signal ? AbortSignal.any([req.signal, answerLifetime.signal]) : answerLifetime.signal;
    let onAbort;
    try {
        const answer = Promise.resolve().then(() => signal.aborted ? "cancelled" : this.ctx.waterfall(scopeTarget(req.agent, req.agent), "approval/request", { ...req, signal }, () => Promise.resolve("unavailable"))).then(outcome => OUTCOMES.includes(outcome) ? outcome : "unavailable", () => "unavailable");
        return await new Promise(resolve => {
            onAbort = () => resolve("cancelled");
            signal.addEventListener("abort", onAbort, { once: true });
            if (signal.aborted) onAbort();
            void answer.then(resolve);
        });
    } finally {
        signal.removeEventListener("abort", onAbort);
        answerLifetime.abort();
    }
}'''
for relative in ['lib/index.js', 'lib/types/index.js']:
    file = root / 'vendor/dsh/node_modules/@deepseek-ai/dsh-user-approval' / relative
    original = file.read_text()
    updated, count = re.subn(r'(?m)^([ \t]*)async decide\(req, session\) \{[\s\S]*?^\1\}', lambda match: '\n'.join(match[1] + line for line in method.splitlines()), original)
    if count != 1:
        raise RuntimeError('The pinned approval service is not recognized.')
    file.write_text(updated)
