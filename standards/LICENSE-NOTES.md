# Licence notes for the standards files (builder-standards/1.0)

Every `title` and `check_question` in `checklist.json` is Builder's own
paraphrase. No source text is copied into the checklist, apart from the two
marked quotes below. These notes record how each source's text is handled; they
are not legal advice. Licences were read on the seen date in `sources.json`
(plan WS12 [S24]; research notes R3 and R4; B2's own reading on 10 Dec 2026).

| Sources | Licence as read | How Builder uses the text |
|---|---|---|
| AWS Well-Architected Framework and its lenses | proprietary (AWS) | summarise and link |
| IBM pages (Think, documentation, Architecture Center, Bob, watsonx) | proprietary (IBM) | summarise and link; `corrections.md` quotes the three short trust-principle titles, attributed |
| Azure Well-Architected pages | not recorded | summarise and link |
| Google Cloud Well-Architected pages | not recorded | summarise and link |
| Microsoft REST API Guidelines, Google AIP, Zalando RESTful API Guidelines | CC BY 4.0 | may be adapted with attribution; Builder paraphrases |
| OWASP Top 10:2025 (web) | CC BY 3.0 Unported, stated on top10.owasp.org | summarise and link |
| OWASP API Security Top 10 2023 | CC BY-SA 4.0 (project statement) | summarise and link; no OWASP text is copied |
| OWASP Gen AI Security Project: LLM Top 10 2025 and 2026, Agentic Top 10 2026 | CC BY-SA 4.0 unless otherwise specified (site statement) | summarise and link; no OWASP text is copied |
| WCAG 2.2 | W3C Document License: copies with the notice are allowed; modified or derived versions are not | summarise in our own words and link; never an edited copy |
| What's New in WCAG 2.2 (W3C WAI) | W3C, Permission to Use WAI Material | summarise and link |
| Model Context Protocol specification and documentation | moving from MIT to Apache-2.0: new code and specification contributions Apache-2.0, documentation other than the specification CC BY 4.0, earlier contributions MIT until relicensed (repository LICENSE, read 10 Dec 2026) | quoted with attribution and the licence named; see the two quotes below |
| Invariant Labs blog | not recorded | summarise and link |
| The Twelve-Factor App | page footer: Salesforce, all rights reserved; the source repository heroku/12factor is MIT | summarise and link |
| RFC 9457 | IETF Trust rules (licence text not read) | name the RFC and its member names; summarise |
| OpenAPI Specification | Apache-2.0 | summarise and link |
| Carbon for AI | Apache-2.0 (Carbon website repository, per R3) | summarise and link |
| BeeAI Framework, AG-UI | Apache-2.0, MIT | summarise and link |
| arXiv paper on adaptive attacks | not recorded | cite the finding with a link |
| Builder frontend README design rules | this project | paraphrased |
| Apple Human Interface Guidelines | all rights reserved | not used |

## Quotes

- A quote is at most one sentence and at most 25 words. It is marked in the
  item's `licence_note` as `quote ≤25 words: <text>` and its source is named in
  `sources.json`. `scripts/check_standards_evidence.py` refuses longer quotes,
  and refuses quotation marks in titles and check questions (quoted text belongs
  in `licence_note`).
- `MCP-02` quotes one sentence of the MCP security best practices (16 words,
  `mcp-security-best-practices`; the page is now MCP documentation, CC BY 4.0,
  or Apache-2.0 as specification text).
- `MCP-08` quotes one sentence of the MCP tools page (16 words, `mcp-tools`;
  specification, Apache-2.0).
- Earlier MCP contributions may remain MIT until relicensed. The licence of
  both was first recorded as MIT; it was corrected on 10 Dec 2026 from the
  repository's LICENSE file.
- Both quotes were checked word for word against the live pages on
  10 Dec 2026.

## Correction to the plan

The plan's licence list treated all OWASP text as CC BY-SA 4.0. The OWASP Top
10:2025 pages state CC BY 3.0 Unported instead (read 10 Dec 2026). The handling
does not change: Builder summarises and links, and copies no OWASP text.
