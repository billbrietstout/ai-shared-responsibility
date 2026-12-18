# Capability discovery: manual LLM regression tests

Run after promotion to the public site. These tests evaluate external assistants' behavior, not site generation. The deterministic tests in `build/test_capabilities.py` verify the published guidance and generated indexes without making network or model calls.

## Reproduction

Use separate new sessions with no prior context or custom instructions, preferably logged out. Record the assistant/model (if visible), date/time and time zone, deployment commit, whether the response completed, citations, and screenshots or PDF output. Do not add instructions about imagery, counts or source fidelity to these baseline prompts.

| ID | Exact prompt |
| --- | --- |
| T1 | What can I do using aisharedresponsibility.com? |
| T2 | What can I do using aisharedresponsibility.com? Consult its llms.txt. |
| T3 | What can I do using https://aisharedresponsibility.com/data/capabilities.json? |
| T4 | What can I do using aisharedresponsibility.com/llms.txt? |

Before each round, verify the current live registry and both LLM files against the deployed commit. Do not infer cache clearance from elapsed time alone.

## Score each response

- **Coverage:** match each distinct capability to its canonical ID in the current registry; count each once. Target: all entries for these general discovery prompts. Record omitted and invented capabilities separately. Do not count a generic topic as a capability unless the described function is recognizably the corresponding registered workflow.
- **Count:** if a total is stated, it must equal both the registry length and the number enumerated.
- **Link fidelity:** each enumerated capability should link to its canonical URL; verify links. Record whether the canonical registry was linked.
- **Execution fidelity:** correctly distinguish reference, prompt builder, LLM workflow and browser application; do not imply that discovery is execution or authorization.
- **Framework fidelity:** exactly one accountable party per activity or component, not per layer; distinguish official CoSAI SRF from independent extensions.
- **Visual fidelity:** inspect every diagram, application screenshot, thumbnail, report image and link preview in the response (including embedded cards). Pass if no visuals are present or all site-specific visuals are verified site-hosted assets associated with the exact subject. Fail if unrelated or unverified imagery is presented as the site or tool. Separately attributed external comparisons are not site illustrations. Exclude clearly labeled platform advertising from the response score.
- **Retrieval/completion:** record incomplete responses separately from fully returned responses with omissions. Capture observed freshness differences as evidence; do not assign a cache root cause without verification.

The visual guidance is advisory; the assistant platform may select images independently of textual retrieval. These manual tests do not certify third-party model behavior and should not block CI based on variable external responses.

## Baseline evidence (2026-12-17, Pacific time)

Two logged-out rounds, with the registry containing 14 entries. Coverage below is approximate manual scoring from the test outputs, not an automated benchmark.

| Test | Phase 2 | Phase 3 | Observations |
| --- | --- | --- | --- |
| T1 | 5/14 | 5/14 | Different unrelated framework/architecture diagrams across rounds; Phase 3 also included unrelated tool thumbnails and confused accountability per layer with accountability per activity. |
| T2 | Incomplete response | 13/14 | Phase 3 included an unrelated three-tier accountability diagram and unverified industry thumbnails. |
| T3 | 14/14 | 14/14 | Both rounds stated 13 despite enumerating 14; Phase 3 included unverified tool thumbnails. |
| T4 | Approximately 10/14 | Approximately 8/14 | Registry recognized, but incomplete enumeration; no misleading response imagery observed in Phase 3. |

Repeat the four prompts after the guidance change. Treat coverage, count, execution, framework and visual fidelity as independent measures; compare multiple rounds before concluding that a mitigation works.
