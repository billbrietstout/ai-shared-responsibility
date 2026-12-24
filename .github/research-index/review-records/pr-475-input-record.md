# PR #475 Temporary Independent Input Record

Terms: Pull Request (PR); Secure Hash Algorithm 256-bit (SHA-256); Unicode Transformation Format 8-bit (UTF-8); line feed (LF); carriage return (CR); byte order mark (BOM); identifier (ID); Continuous Integration (CI); JavaScript Object Notation (JSON); HyperText Markup Language (HTML); Portable Document Format (PDF); application programming interface (API); Uniform Resource Locator (URL); Pacific Standard Time (PST); Hard Gate G10 (G10). "WP-" prefixes a whitepaper ID. arXiv is the preprint repository of that name.

## 1. Verdict and findings

**Verdict: PASS WITH PENDING ITEMS.** Every content check below passed against the final head. No hash mismatch, unexpected file, failing test, or G10 hit on a served path was found. The pending items in Section 11 must still be met before merge.

Non-blocking findings:

1. **Versions not advanced.** registry_version (rpr-2026.12.23.4) and index_version (ri-2026.12.23.1) are the same at the base and at the final head, although record and count content changed. Consumers cannot tell the two contents apart by version.
2. **Key order.** In data/whitepapers.json, 10 existing records (WP-0616 to WP-0625) have the key invariables in a new position. Their values are identical. This is serialization only, arose in the inventory import commit, and matches the monitor projection byte for byte.
3. **Files read beyond the 12 inputs.** A read trace of the three generators shows they also read and rewrite agentic-ai-security/index.html and assess/whitepaper-assessment/index.html (stamp targets), and read back their own outputs (research-index.json, public-summary.json, research-provenance-registry.json). All 12 listed inputs were read. The follow-up PR A input check must treat these as outputs, not missing inputs.
4. **Stale corpus date label.** The held research index and public summary still say 544 papers "as of 2026-12-08" (corpus_dates.inventory_date), while the inventory updated date is 2026-12-23. The same date label appears at the base. These two files are held under .github/ and not web-served.
5. **No second GitHub identity yet.** billbrietstout authored PR #475 and cannot approve it. No review exists. A different account must submit the approving review (Section 11).

## 2. Purpose, scope, and reviewer statement

This is the temporary independent input record required by Section 9.1 of the PR #475 design specification, Revision 6 (frozen, SHA-256 1dca043d9e0a3ad2fbf01273c5d5c31f88aeee48a542a3c2e820310661c81dcc). It does not implement check N-23b.

| Field | Value |
| --- | --- |
| Pull request | https://github.com/billbrietstout/ai-shared-responsibility/pull/475 |
| Branch | inventory/2026-12-23 into develop |
| Historical baseline | 97b5f621017f8004f2a187a2a6c69b4b9cd0d898; snapshot_date 2026-12-15, meaning baseline review date |
| Site base commit | 10047f09bf002a7ff798e18fc2903141e0d0a2af (live develop at check time; unchanged) |
| Prior PR commit | c49437ef413f9bc2892f9faa5aa64d95fe479994 |
| Final PR head commit | eaf12dae0bfd64905c95615792fad22fa4d3a7d6 |
| Monitor source commit | 7639e02a75d054ab2b313d53897c157963357f8a (billbrietstout/ai-security-whitepaper-monitor) |
| Included set | 544 included papers; included-ID digest 22c690fceed7d845825eea883942923928d6a4b8251d49fda24f059b68f1ce72; inventory updated date 2026-12-23 |
| Reviewer name | Principal site Data & Knowledge Architect (an automated agent) |
| Verification date | December 23, 2026, 02:16 PM PST |
| Independence | The reviewer did not author either PR commit. The follow-up commit author is Cursor Agent; the first is github-actions[bot]. The reviewer did write the design specification this record follows. |

**Statement.** All digests in this record were computed from the raw bytes of the final reviewed head eaf12dae0bfd64905c95615792fad22fa4d3a7d6.

**Baseline confirmation.** Both generated headers (.github/research-index/research-index.json and data/research-provenance-registry.json) keep repo_commit 97b5f621017f8004f2a187a2a6c69b4b9cd0d898 and snapshot_date 2026-12-15. The overlay source_snapshot_commit holds the same commit. The snapshot_date_meaning field is not yet in these files; follow-up PR A adds it.

## 3. Commits and files

Follow-up commit eaf12dae0bfd64905c95615792fad22fa4d3a7d6 (parent c49437ef413f9bc2892f9faa5aa64d95fe479994), "Regenerate research index and provenance registry for WP-0626 (544 papers)". Exactly six files:

| Path | Bytes | Lines + | Lines - | SHA-256 at final head |
| --- | --- | --- | --- | --- |
| .github/research-index/public-summary.json | 24240 | 2 | 2 | 7b5bbbd9b160a7c7d0aafe0e6e161a7c5464752ae05b9891fea2efa8833d6840 |
| .github/research-index/research-index.delta.json | 1589 | 2 | 2 | a7efdf2ee714431ad3e431ea143c8c57275ceddca0feeaf08e572ca8c61ec4e6 |
| .github/research-index/research-index.json | 795062 | 55 | 29 | 213a6e5d306c329d951abd5b9d5ad080c7b27b272c7603c9aa2e4e385d1dc076 |
| build/test_research_provenance.py | 20683 | 3 | 3 | 98ff5b0556e53c47be99688a3f3725b5907d5998f73ec965e5e8f7f2739bceb7 |
| build/validate_research_index.py | 19089 | 1 | 1 | e69960b2f740de354d2d3f5d4c30ac62086d037ab7f8ac4b90311aaa49b090af |
| data/research-provenance-registry.json | 1332741 | 57 | 4 | 23fef0408ec9061a6fc5419577253009e0066a9711bc12c69493a95d0ee361dc |

All six are UTF-8 with LF endings, no BOM, and one final newline. In build/test_research_provenance.py the test is renamed to test_current_inventory_matches_research_index and two literals change from 543 to 544. In build/validate_research_index.py one literal changes from 543 to 544. No check or workflow is weakened.

All 13 files changed by the PR, base to final head:

| Path | Lines + | Lines - | In follow-up commit |
| --- | --- | --- | --- |
| .github/research-index/public-summary.json | 2 | 2 | yes |
| .github/research-index/research-index.delta.json | 2 | 2 | yes |
| .github/research-index/research-index.json | 55 | 29 | yes |
| agentic-ai-security/index.html | 7 | 7 | no |
| assess/whitepaper-assessment/index.html | 7 | 7 | no |
| build/fixtures/whitepapers.json | 29 | 0 | no |
| build/test_research_provenance.py | 3 | 3 | yes |
| build/validate_research_index.py | 1 | 1 | yes |
| data/index.json | 1 | 1 | no |
| data/research-provenance-registry.json | 57 | 4 | yes |
| data/whitepaper-inventory.slim.json | 17 | 5 | no |
| data/whitepapers.json | 38 | 21 | no |
| data/whitepapers.slim.json | 11 | 1 | no |

Totals: 230 additions, 83 deletions, 2 commits.

## 4. The 12 current inventory inputs (specification Section 3.2)

| Path | Bytes | CR bytes | BOM | One final newline | SHA-256 |
| --- | --- | --- | --- | --- | --- |
| build/fixtures/whitepapers.json | 1547557 | 0 | no | yes | a07f5f12c94a8afeeaff6bcebc54ca5c2ec7d1a4fb4419bd68e983fcae95a7dc |
| data/ai-agentic-principles.json | 331773 | 0 | no | yes | d1aa419137f8eaf4436db4b921d89fb50111955fade3f3e99346759f296cbe32 |
| data/security-principles.json | 28492 | 0 | no | yes | b2d9a4ee6aa975ffb36b1e4ca395067b28cc116b2befb3542c75fe49d6ed29d5 |
| data/whitepaper-inventory.slim.json | 284680 | 0 | no | yes | 865c8ed8e5ff1d43f1c197cc53dfeb253b669d61b500f4079b0b51d6aebfb3dc |
| data/whitepapers.json | 1106173 | 0 | no | yes | 39c37c389dd8eda3dc0a92d9f477d257393f6635e4b3d8b21121ae3dfebf96ef |
| data/whitepapers.slim.json | 593825 | 0 | no | yes | dc016364c06118fb84744cf58e03909fb8a747e6e860142a3036ae85443f5f92 |
| data/sources.json | 63351 | 0 | no | yes | b089ca6ade4567cdee450656de1e4f2a962824ee867ce0faed4feaf7b7dd2d54 |
| data/threats.json | 768748 | 0 | no | yes | fa8cc31a61f021ac1b2a61c014d7f1702edef82720c39745528dbc8b71d3f94c |
| data/attack-inventory.json | 206993 | 0 | no | yes | 0b00082189bf195bba0d5e77735dc451dcdb3b8eda7a83c9525b7726b0c4f051 |
| research/03-gap-mapping.md | 56910 | 0 | no | yes | 3e5bb0c8286ea47d08f2526147c9d05637029594ce88d042ea46e1dc98e68245 |
| data/research-provenance-overlay.json | 7456 | 0 | no | yes | 6ee47728ad729cebecc2dc5806792347d7c3cd7d778e9d7dc62fe4876e3e0e2e |
| data/research-provenance-schedule.json | 1987 | 0 | no | yes | 75af0be7319335b506ce1dace27327f044e25295b1929720d41ff9080eb2df23 |

## 5. The 4 generator scripts

| Path | Bytes | SHA-256 |
| --- | --- | --- |
| build/generate_whitepaper_inventory.py | 27060 | 60bed5c5479bb9d85720255ebf5445cd896a916a2518b7446accc93a0e591515 |
| build/build_research_index.py | 40033 | f1f44b2cc1b41dd07b2b4cd256dff77b6139aa8fe559f9f7583f4b581a5177b0 |
| build/build_research_provenance_registry.py | 15441 | 604f0831e220dc131e10796af83aa02a9ea507cfcc328513d86d67418dbfd943 |
| build/research_crosswalk.py | 12354 | 62ccd5f552cb8c88de02b103158b679dd4cf6d1cacae2c14d49b18215cf88056 |

None of the four changed between the base and the final head.

## 6. Monitor source reproduction

Method: fresh read-only clone of the monitor repository; checked that HEAD equals 7639e02a75d054ab2b313d53897c157963357f8a (also monitor master at check time); ran scripts/site_inventory.py --out on its data/whitepapers.json with no credentials and no network; compared bytes with the final head. The fixture was compared with the monitor export itself, which scripts/open_site_pr.py copies unchanged.

| Site file at final head | Bytes | SHA-256 (both sides) | Result |
| --- | --- | --- | --- |
| build/fixtures/whitepapers.json | 1547557 | a07f5f12c94a8afeeaff6bcebc54ca5c2ec7d1a4fb4419bd68e983fcae95a7dc | byte-identical |
| data/whitepapers.json | 1106173 | 39c37c389dd8eda3dc0a92d9f477d257393f6635e4b3d8b21121ae3dfebf96ef | byte-identical |
| data/whitepapers.slim.json | 593825 | dc016364c06118fb84744cf58e03909fb8a747e6e860142a3036ae85443f5f92 | byte-identical |

The projection reported updated 2026-12-23, count 544, extracted_count 202. data/whitepaper-inventory.slim.json is built by the site generator from the fixture and was confirmed by regeneration (Section 9).

## 7. Counts and membership

| Measure | Value |
| --- | --- |
| Fixture rows (all wp_id values unique) | 626 |
| include and open | 544 |
| delete_candidate and closed | 61 |
| duplicate and closed | 21 |
| all / org / research | 544 / 152 / 392 |
| cited / talks | 70 / 14 |
| principles / classic | 181 / 87 |
| gap_keys / gap_question_records | 23 / 25 |
| extracted_papers | 202 |
| canonical_crosswalk_identities | 650 (was 649) |
| registry papers_read | 544 (was 543) |
| registry public_registry_records | 647 (was 646) |
| working_internal_gap_status (held counts) | open 10, partially_addressed 14, pending 1, closed 0 (not changed by this PR) |

- Against the base, the fixture adds only WP-0626 (one id_registry entry and one paper row). No row was removed, changed, reordered, or reassigned.
- The included ID set equals the ID sets of data/whitepapers.json, data/whitepapers.slim.json, data/whitepaper-inventory.slim.json, and the research index papers. Both declared counts are 544. Every included ID appears in the registry.
- A field-by-field comparison of the nine changed data and index files shows only: the WP-0626 additions; counts that follow from them; the monitored_papers value repeated in gap records of the research index; the public summary sentence with that count; and data/index.json updated (2026-12-22 to 2026-12-23). Index distributions paper 517 to 518 and external-source 542 to 543 are the same addition.
- In the two HTML pages only digits (inventory counts) differ from the base.

## 8. WP-0626 record verification

arXiv ID 2612.30297; URL https://arxiv.org/abs/2612.30297. This record confirms how the site records the paper. It does not check the paper against arXiv.

**Result:** in both registry records access_depth is "inventory-only", reviewed_on is "" (empty), and verified_on is null. The fixture and data files have no verified_on, reviewed_on, or access_depth field. Fixture decision is "include" and state is "open". public-summary.json and research-index.delta.json contain no per-paper entry for WP-0626; only their totals changed.

### build/fixtures/whitepapers.json, id_registry entry

~~~json
{
 "wp_id": "WP-0626",
 "url": "https://arxiv.org/abs/2612.30297",
 "issue_number": 669
}
~~~

### build/fixtures/whitepapers.json, paper row

~~~json
{
 "wp_id": "WP-0626",
 "issue_number": 669,
 "issue_url": "https://github.com/billbrietstout/ai-security-whitepaper-monitor/issues/669",
 "state": "open",
 "title": "Written Under Policy, Executed Later: Tool-Written Files and What It Takes to Stop Them (arXiv 2612.30297)",
 "source_org": "Academic paper by Xuechun Luo et al. (17 authors, from the arXiv API)",
 "url": "https://arxiv.org/abs/2612.30297",
 "date_published": "2026-12-18 (arXiv v1, from the arXiv API)",
 "category": "",
 "file_type": "",
 "decision": "include",
 "decision_reason": "",
 "summary": "From the arXiv abstract (the authors' own claims, not checked): A coding agent's tool server is often confined to a project directory, yet the developer later runs what it wrote there: a build script, a generated module, a Git hook. Each step is permitted, so confinement sees no violation. We call this the write-then-execute join. Defenses exist, but we found none measured on a workload with legitimate handoffs. We trace the join in a real agent's tasks, then evaluate deployed, research and developer-tool defenses on such a workload and real repositories. Without a release step, each configuration we tested either let payloads through or broke handoffs. With one, each release policy we tried either released payloads hidden in files the handoffs need or refused those files and broke them. Confining the developer's consuming commands instead kept a developer-only secret and endpoint from the payloads without costing the handoffs that need no ambient authority. The payloads still ran, and limited to writing where the handoffs write, could alter files only there. We contribute a measurement of the join, a comparative evaluation with legitimate handoffs, and an analysis of what release requires.",
 "legacy_sheet_url": "",
 "legacy_sheet_row": "",
 "legacy_notes": "arXiv reference\n- arXiv ID: 2612.30297 (latest checked version: 2612.30297v1)\n- Authors: per the arXiv API (17): Xuechun Luo, Ray Zhang, Haoyu Zhou, William Yolland, Shashank Kedia, Ximing Chen, Hengji Wang, Sunil Kumar Garg, Yi Meng, Wenlin Chen, Shuo Chang, Hao Yan, Yijia Liu, Santanu Kolay, Gursharan Singh, Chenchen Ma, Weicheng Wang\n- Author note: the PDF title page lists 19 authors. It adds Fei Tian and Xiaorui Gan, writes YJ Liu for Yijia Liu, and places Hao Yan before Wenlin Chen and Shuo Chang.\n- Selection source: requested by Bill Stout through the Reader (December 23, 2026; Bill Stout approval t36s1)\n- SRF layer relevance: primary L3 AI Application; secondary L4 AI Platform (Research Lead interpretation, not stated by the paper)\n- Categories: Cryptography and Security (cs.CR, primary); Artificial Intelligence (cs.AI)\n- License: Creative Commons Attribution 4.0 International (CC BY 4.0)\n- Evidence level: not yet assessed. Basis: manual intake from primary arXiv metadata and the PDF text; the summary above quotes the authors' abstract.",
 "blog_url": "",
 "duplicate_issue_numbers": [],
 "axioms": [],
 "invariants": [],
 "principles": [],
 "opencre_topics": []
}
~~~

### data/whitepapers.json

~~~json
{
 "wp_id": "WP-0626",
 "issue_number": 669,
 "issue_url": "https://github.com/billbrietstout/ai-security-whitepaper-monitor/issues/669",
 "title": "Written Under Policy, Executed Later: Tool-Written Files and What It Takes to Stop Them (arXiv 2612.30297)",
 "source_org": "Academic paper by Xuechun Luo et al. (17 authors, from the arXiv API)",
 "url": "https://arxiv.org/abs/2612.30297",
 "date_published": "2026-12-18 (arXiv v1, from the arXiv API)",
 "category": "",
 "file_type": "",
 "summary": "From the arXiv abstract (the authors' own claims, not checked): A coding agent's tool server is often confined to a project directory, yet the developer later runs what it wrote there: a build script, a generated module, a Git hook. Each step is permitted, so confinement sees no violation. We call this the write-then-execute join. Defenses exist, but we found none measured on a workload with legitimate handoffs. We trace the join in a real agent's tasks, then evaluate deployed, research and developer-tool defenses on such a workload and real repositories. Without a release step, each configuration we tested either let payloads through or broke handoffs. With one, each release policy we tried either released payloads hidden in files the handoffs need or refused those files and broke them. Confining the developer's consuming commands instead kept a developer-only secret and endpoint from the payloads without costing the handoffs that need no ambient authority. The payloads still ran, and limited to writing where the handoffs write, could alter files only there. We contribute a measurement of the join, a comparative evaluation with legitimate handoffs, and an analysis of what release requires.",
 "axioms": [],
 "invariants": [],
 "invariables": [],
 "principles": [],
 "opencre_topics": []
}
~~~

### data/whitepapers.slim.json

~~~json
{
 "wp_id": "WP-0626",
 "title": "Written Under Policy, Executed Later: Tool-Written Files and What It Takes to Stop Them (arXiv 2612.30297)",
 "source_org": "Academic paper by Xuechun Luo et al. (17 authors, from the arXiv API)",
 "url": "https://arxiv.org/abs/2612.30297",
 "date_published": "2026-12-18 (arXiv v1, from the arXiv API)",
 "axioms": [],
 "invariables": [],
 "principles": []
}
~~~

In the next file, k "org" with ax 1 means the generator counts it as an organization arXiv record outside the cited research count; x "metadata" means no extraction.

### data/whitepaper-inventory.slim.json

~~~json
{
 "i": "WP-0626",
 "t": "Written Under Policy, Executed Later: Tool-Written Files and What It Takes to Stop Them (arXiv 2612.30297)",
 "o": "Academic paper by Xuechun Luo et al. (17 authors, from the arXiv API)",
 "dt": "December 18, 2026 (arXiv v1, from the arXiv API)",
 "u": "https://arxiv.org/abs/2612.30297",
 "n": 669,
 "dec": "include",
 "x": "metadata",
 "k": "org",
 "ax": 1
}
~~~

### data/research-provenance-registry.json, records

~~~json
{
 "canonical_source_id": "WP-0626",
 "aliases": [
  "WP-0626",
  "arXiv:2612.30297"
 ],
 "title": "Written Under Policy, Executed Later: Tool-Written Files and What It Takes to Stop Them (arXiv 2612.30297)",
 "publisher": "Academic paper by Xuechun Luo et al. (17 authors, from the arXiv API)",
 "org": "Academic paper by Xuechun Luo et al. (17 authors, from the arXiv API)",
 "publication_date": "December 18, 2026",
 "date_precision": "day",
 "source_version": "",
 "url": "https://arxiv.org/abs/2612.30297",
 "provenance_class": "external-source",
 "sdp_provenance": "published_source",
 "source_kind": "paper",
 "access_depth": "inventory-only",
 "reviewed_on": "",
 "verified_on": null,
 "boundary_class": "public-open",
 "lifecycle_state": "active",
 "link_status": "unchecked",
 "link_checked_on": "",
 "catalog_origin": "",
 "in_public_registry": true,
 "registry_exclusion_reason": "",
 "tier": null,
 "tier_status": null,
 "watchlist": false
}
~~~

### data/research-provenance-registry.json, public_records

~~~json
{
 "canonical_source_id": "WP-0626",
 "aliases": [
  "WP-0626",
  "arXiv:2612.30297"
 ],
 "title": "Written Under Policy, Executed Later: Tool-Written Files and What It Takes to Stop Them (arXiv 2612.30297)",
 "publisher": "Academic paper by Xuechun Luo et al. (17 authors, from the arXiv API)",
 "publication_date": "December 18, 2026",
 "date_precision": "day",
 "source_version": "",
 "url": "https://arxiv.org/abs/2612.30297",
 "provenance_class": "external-source",
 "sdp_provenance": "published_source",
 "source_kind": "paper",
 "access_depth": "inventory-only",
 "reviewed_on": "",
 "verified_on": null,
 "boundary_class": "public-open",
 "lifecycle_state": "active",
 "link_status": "unchecked",
 "aliases_note": "Aliases of one work count as one source."
}
~~~

### .github/research-index/research-index.json, crosswalk

~~~json
{
 "canonical_source_id": "WP-0626",
 "aliases": [
  "WP-0626",
  "arXiv:2612.30297"
 ],
 "source_kind": "paper",
 "title": "Written Under Policy, Executed Later: Tool-Written Files and What It Takes to Stop Them (arXiv 2612.30297)",
 "org": "Academic paper by Xuechun Luo et al. (17 authors, from the arXiv API)"
}
~~~

### .github/research-index/research-index.json, papers

~~~json
{
 "wp_id": "WP-0626",
 "canonical_source_id": "WP-0626",
 "title": "Written Under Policy, Executed Later: Tool-Written Files and What It Takes to Stop Them (arXiv 2612.30297)",
 "org": "Academic paper by Xuechun Luo et al. (17 authors, from the arXiv API)",
 "date": "December 18, 2026 (arXiv v1, from the arXiv API)",
 "url": "https://arxiv.org/abs/2612.30297",
 "extracted": false,
 "cited_by_codes": [],
 "finding_ids": [],
 "source_kind": "paper",
 "source_kind_basis": "url-host:arxiv.org",
 "whitepapers_category": "",
 "provenance_class": "external-source",
 "provenance_basis": "default-external-source"
}
~~~

## 9. Regeneration and test results

### 9.1 Run directly by the reviewer

Fresh clone at the final head, Python 3.12.16 with the CI package pins, no network, no credentials.

| Check | Result |
| --- | --- |
| Pass 1: all 13 generators of the verify drift gate (includes the three inventory and provenance generators) | no failure; git status with untracked and ignored files empty; git diff empty |
| Pass 2: the same 13 generators | no failure; status and diff empty; all 1019 tracked file digests identical to pass 1 |
| build/validate_research_provenance.py | 29/29 passed, exit 0 |
| build/validate_research_index.py | 35/35 passed, exit 0 |
| build/test_research_provenance.py | 38 tests OK |
| scripts/test_whitepaper_inventory.py | 11 tests OK |
| build/sync_llms_full.py --check | exit 0 |
| build/verify_pages.py | 94 pages checked, 0 failures |
| Working tree after tests | clean |

### 9.2 Reported by Schedule (relayed by Chief of Staff)

Schedule confirmed a byte-identical second regeneration with a clean working tree; test_research_provenance 38/38; validate_research_index 35/35; validate_research_provenance 29/29; sync_llms_full --check exit 0; verify_pages 94/94; drift gate exit 0; 626 fixture rows (544 include, 61 delete_candidate, 21 duplicate); WP-0626 only; baseline headers unchanged. These match the direct results above.

### 9.3 GitHub check runs on the final head, read directly

Read December 23, 2026, 02:16 PM PST. PR state open, mergeable_state clean, reviews: 0.

| Check run | Status | Conclusion | Completed (December 23, 2026) |
| --- | --- | --- | --- |
| Cursor Automation: Verify stale regulation dates | completed | neutral | 13:59:23 PST |
| whitepapers-fixture | completed | success | 13:59:36 PST |
| validate-principles | completed | success | 13:59:43 PST |
| threat-model | completed | success | 14:00:14 PST |
| relationship-map | completed | success | 14:04:04 PST |
| verify | completed | success | 14:13:47 PST |

In the verify job, the steps "Research provenance registry (S24 / S44)" and "Regeneration drift gate" both succeeded. The neutral run is not a success; which checks are required is a separate open prerequisite (P-11).

## 10. Hard Gate G10 separation

Scope: every tracked file outside .github/ at the final head (1008 of 1019 files), including all 8 dot-prefixed files (.droptest_5, .gitignore, .nojekyll, eval/claims-test/.gitignore, eval/claims-test/runs/.gitkeep, eval/threat-model/.gitignore, eval/threat-model/runs/.gitkeep, worker/.gitignore). JSON was parsed and walked; HTML, JavaScript, SVG, and XML escapes were decoded; Office and zip members and both PDF files were text-searched. No read or parse error.

| Search | Result |
| --- | --- |
| Exact, case-sensitive: working_internal_gap_status | 0 served files |
| Case-insensitive | 4 Python files, each only through the constant name WORKING_INTERNAL_GAP_STATUS_KEY: build/build_research_index.py, build/research_crosswalk.py, build/test_research_provenance.py, build/validate_research_index.py |
| data/ files | 0 hits |
| Held file names outside .github/research-index/ | none |
| Held files containing the field | research-index.json and research-index.delta.json (permitted); public-summary.json and README.md do not |

**G10 result: PASS.** The specification permits the Python identifier (Section 7.1, exact match for Python). This is the before-publication check only; the after-deployment check runs after promotion.

## 11. Pending before and after merge

| Item | State |
| --- | --- |
| (a) CI check runs | Complete at check time: 5 success, 1 neutral. Recheck if the head or base changes. |
| (b) Schedule byte-identical and clean-tree confirmation | Received (Section 9.2). |
| (c) Independent approving review on the final head by an account other than billbrietstout, stating this file's SHA-256 and including its content | PENDING. No review exists. The reviewer has not posted anything to GitHub. |
| (d) Bill's merge commit message contains input_record sha256:<SHA-256 of this file> | PENDING. The value cannot be written inside this file; it is supplied with the file. |
| (e) Follow-up PR A commits these exact bytes to .github/research-index/review-records/pr-475-input-record.md and checks the digest against the merge message; the file stays under .github/ and is never web-served | PENDING. |
| Bill authorizes the merge after independent human review of the generated differences | PENDING. |
| After promotion: deployment checks (specification Sections 7.2 and 7.3) | PENDING. |

Do not edit this file after review. Any change to the head, base, or inputs requires a new record and renewed confirmation. A merge commit (not a squash) keeps the develop history that later checks read.
