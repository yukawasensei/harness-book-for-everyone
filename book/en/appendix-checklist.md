# Appendix 1: The One-Page Checklist

Before handing a new job to an agent (or whenever you swap in a new tool or model), walk down this list and check off each box. Every item takes a plain yes or no. Whenever you answer no, shore up that piece of the harness before you start.

## Boundaries (permissions)

- [ ] Are tool permissions default-deny, using an allowlist that enables only the tools needed for this job instead of handing over extras? (Chapter 4)
- [ ] Is file access locked to a specific folder scope, with read-only areas kept separate from areas the agent may change? (Chapter 4)
- [ ] Do boundary checks run before a tool call executes, resolving shortcuts and relative paths to their real targets before checking scope? (Chapter 4)
- [ ] If the agent has a general-purpose tool like "run arbitrary commands," is it isolated inside an operating-system sandbox? (Chapter 4)
- [ ] Have I checked the lethal trifecta so the agent does not combine private data, untrusted outside content, and outbound sending, while backing it up with defense in depth against prompt injection? (Chapter 8)

## Brakes (stop conditions)

- [ ] Are max turns, per-tool timeout, and whole-run timeout enforced in harness code rather than only requested in a prompt? (Chapter 5)
- [ ] Is there an abort button I can press at any time, and does pressing it actually signal running tools to cancel? (Chapter 5)
- [ ] Were turn and time limits chosen from test runs, leaving sensible headroom without letting the agent spin unchecked? (Chapter 5)
- [ ] When a run stops, does it report a clear stop reason, what finished, and how to resume, separating "hit a limit" from "broke with an error"? (Chapter 5)

## Ask First (human-in-the-loop)

- [ ] Do irreversible or high-impact actions (deleting, spending money, sending messages out) require approval before executing? (Chapter 6)
- [ ] Are out-of-bounds requests blocked straight away by boundaries without popping up prompts that cause approval fatigue? (Chapter 6)
- [ ] Does each approval card clearly state the action, exact targets, and consequences, bind to that exact set of parameters, and treat no reply after a timeout as a rejection? (Chapter 6)
- [ ] Have actions that can be made reversible been turned into a "To Delete" folder or drafts, and do irreversible batch edits run a dry run first so I can preview the impact? (Chapter 6)

## Show Me (verification and trace)

- [ ] After every run, can I inspect a turn-by-turn trace and code-driven verification against the real outputs instead of trusting the model's "All done"? (Chapters 3 and 7)
- [ ] Are countable pass criteria written before launch, sending exact gaps back for rework when checks fail, with a cap on rework attempts? (Chapter 7)
- [ ] Is the trace redacted so passwords, card numbers, phone numbers, and other private details are never logged verbatim? (Chapter 7)
- [ ] When a tool call fails schema validation, does the harness return the exact error so the model rewrites it instead of silently guessing and fixing it? (Chapter 2)

## Running well and before launch

- [ ] With large sets of documents, does the agent use retrieval to load only what matches, reserve output space in the context window, and store hard rules and exact figures in external files rather than only in compaction summaries? (Chapter 9)
- [ ] Are repeatable methods saved in on-demand skills while unbreakable rules remain enforced in harness code? (Chapter 10)
- [ ] Does every core fact have a single source of truth, are finished drafts saved as plain files a human can edit, and do batch jobs verify each piece as it finishes? (Chapter 10)
- [ ] Does fault handling separate temporary errors from permanent ones, using capped retries with backoff and random jitter on temporary errors, idempotency before retrying state-changing actions, and a clean fallback when retries run out? (Chapter 11)
- [ ] Are both a budget warning line and a hard spending cap set, and do I track "blocked an error" separately from "finished the job"? (Chapter 11)
- [ ] For multi-file revisions, do I have diff views, snapshots, optimistic locking against silent overwrites, and deterministic code handling template assembly and counts instead of a model? (Chapter 13)
- [ ] After changing a model, prompt, skill, or harness rule, do I change one thing at a time, repeat a fixed eval set against a baseline to catch regressions, and keep code scoring separate from blind review? (Chapter 14)
- [ ] When a team shares the agent, are authentication, isolation, and per-person daily quotas bolted onto the outer layer? (Chapter 15)
