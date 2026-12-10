# Corrections to older material (builder-standards/1.0)

Facts that changed, or that older notes and prompts get wrong, so that prompts
and reports built from this checklist never repeat stale claims. Each line
names its source ids in `sources.json`. "Read" means fetched and read on the
seen date; "snippet" means search-result text only.

## IBM (plan WS12, from research notes R4, read 10 Dec 2026)

- **The IBM Garage Method practice library is effectively retired.** Its old
  practice and field-guide URLs now serve the generic IBM Garage consulting
  page, with no retirement notice (`ibm-garage-old-tdd-url`,
  `ibm-garage-old-field-guide-url`, `ibm-garage`). The retirement date is
  unknown. Its practices (pair programming, test-driven development,
  automation, Kanban, stand-ups and playbacks) are cited only as history, from
  the 2019 IBM Developer article (`ibm-developer-garage-2019`). No checklist
  item cites the practice library as current.
- **IBM's AI ethics pillars are now four:** Transparency (which now includes
  explainability), Fairness and Human Value Alignment, Robustness, and Privacy
  (`ibm-responsible-tech`). The five-pillar list (explainability, fairness,
  robustness, transparency, privacy) is the older version (snippet).
- **The trust principles use new wording.** IBM's current page lists three
  Principles of Trust, quoted here as short attributed titles
  (`ibm-responsible-tech`): "The purpose of Technology is to augment human
  capabilities"; "Technology should be based on responsible data governance";
  "Technology should be open and transparent". The 2018 wording (augmenting
  human intelligence; data and insights belonging to their creator; new
  technology being transparent and explainable) is older
  (`ibm-trust-principles-2018`, snippet).
- **The AI Ethics Board is now named the Responsible Technology Board.** The
  current page names it (`ibm-responsible-tech`); the date of the renaming is
  unknown (`ibm-ai-ethics-board`, snippet).
- **The Architecture Center moved** to `ibm.com/architectures`, with its content
  under `ibm.com/think/architectures` (`ibm-architectures`). IBM's
  Well-Architected Framework has six pillars: Hybrid and Portable; Resiliency;
  Efficient Operations; Security and Compliance; Performance; Financial
  Operations and Sustainability (`ibm-well-architected`).
- **ACP is retired: use A2A.** The Agent Communication Protocol is now part of
  A2A under the Linux Foundation, and its repository is archived (`acp-repo`,
  `ibm-research-acp`). Use A2A for agent-to-agent work and MCP for tools
  (item IBM-I16).
- **IBM Bob's mode names differ between releases;** cite the release
  (`ibm-bob-modes`).
- **watsonx.governance** is a reference for catalogue and monitoring ideas
  only, not something to adopt (`ibm-watsonx-governance`).

## OWASP editions (read by B2 on 10 Dec 2026)

- **Web: the OWASP Top 10:2025 is current.** The project page says the most
  current released version is the 2025 edition (`owasp-top10-project`), and
  `https://owasp.org/Top10/` redirects to it (`owasp-top10-2025`). The 2021 list
  is older; the OWASP-WEB family follows the 2025 categories A01 to A10.
- **API: the OWASP API Security Top 10 2023** is the edition used; research
  note R3 found no 2025 or 2026 edition (`owasp-api-top10-2023`).
- **LLM: the 2025 list is used; a 2026 list exists and is not adopted.** The
  user confirmed on 10 Dec 2026 to keep the 2025 list; adopting 2026 would be
  a new checklist version with an id remap. The
  OWASP-LLM family keeps `OWASP-LLM01` to `OWASP-LLM10` equal to LLM01:2025 to
  LLM10:2025 (`owasp-llm-top10-2025`), because Builder's phase gates and later
  rubrics cite these ids with their 2025 meaning (for example `OWASP-LLM06` is
  Excessive Agency). The OWASP Gen AI Security Project also publishes the "2026
  Top 10 Critical Security Risks for LLM Applications"
  (`owasp-llm-top10-2026`). Only its titles were read; they reorder the list
  and add one entry:

  | 2026 entry | 2025 entry with the same title |
  |---|---|
  | LLM01:2026 Prompt Injection | LLM01:2025 |
  | LLM02:2026 Sensitive Information Disclosure | LLM02:2025 |
  | LLM03:2026 Excessive Agency | LLM06:2025 |
  | LLM04:2026 Supply Chain | LLM03:2025 |
  | LLM05:2026 Data and Model Poisoning | LLM04:2025 |
  | LLM06:2026 Unbounded Consumption | LLM10:2025 |
  | LLM07:2026 Misinformation | LLM09:2025 |
  | LLM08:2026 Hidden Context Exposure | none (LLM07:2025 System Prompt Leakage has no 2026 entry of the same title; whether this entry replaces it was not checked) |
  | LLM09:2026 Vector and Embedding Weaknesses | LLM08:2025 |
  | LLM10:2026 Improper Output Handling | LLM05:2025 |

  The mapping is by title only; the 2026 entry pages were not read. Adopting
  the 2026 list is a reviewed change with a new checklist version, because it
  renumbers ids that the phase gates cite. That choice is the user's.
- **Agentic: the OWASP Top 10 for Agentic Applications 2026** (ASI01 to ASI10)
  is the agentic list read (`owasp-agentic-top10-2026` and one source per
  entry). The OWASP-AGENT family has one item per entry, in the list's order.
  The contract also allowed OWASP's agentic AI threats-and-mitigations guidance;
  it was not read in this pass, so nothing is taken from it.

## Licence correction

The plan treated all OWASP text as CC BY-SA 4.0. On 10 Dec 2026 the OWASP Top
10:2025 pages state CC BY 3.0 Unported, the OWASP Gen AI Security Project site
(the LLM and agentic lists) states CC BY-SA 4.0 unless otherwise specified, and
the OWASP API Security project states CC BY-SA 4.0 (`LICENSE-NOTES.md`). The
handling is the same for all three: summarise in our own words and link.

## Not verified (nothing is taken from these)

- IBM's full ADLC guide, which sits behind a form.
- The IBM Design Language technical-diagram rules (the page was too large to
  fetch).
- IBM Cloud's "Documenting your architecture decisions" (HTTP 500).
- Whether the AWS Agentic AI Lens can be selected in the AWS Well-Architected
  Tool (an AWS blog snippet and the lens page disagree).
- The date IBM renamed the AI Ethics Board; the 2018 trust wording and the
  five-pillar list (snippets only).
- The exact date ACP joined A2A (25 August, 29 August or 1 September 2025 in
  different sources).
- Which OWASP list the watsonx.governance agent scan uses.
- Google's AI and ML perspective pages for cost and performance (not read).
- OWASP's agentic threats-and-mitigations guidance (not read in this pass).
- The 2026 OWASP LLM entry pages (titles only).
