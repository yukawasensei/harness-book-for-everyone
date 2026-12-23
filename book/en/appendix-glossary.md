# Appendix 2: A Small Dictionary

Every technical term used in this book is listed below in alphabetical order, with the chapter where it is introduced and a plain-English reminder of what it means.

## Terms (A–Z)

- **Abort** — Chapter 5
  Pressing the Stop button so the harness signals the model and any running tools to cancel and ends the current run. Stopping is not undoing: files already changed do not revert on their own.

- **Agent** — Preface, Chapter 1
  The combined whole of model plus harness, an AI product that can take real actions on your behalf.

- **Agent loop** — Chapter 3
  The main loop inside a harness: send context to the model, check for tool calls, run any tools and return results to context, then start the next turn until the run ends.

- **Allowlist** — Chapter 4
  A list of only the tools or targets explicitly permitted for the current job; anything not on the list is denied by default.

- **Approval** — Chapter 6
  Pausing before an irreversible or high-impact action to ask a human for confirmation. It must bind to that exact set of parameters, and no reply after a timeout counts as a rejection.

- **Approval fatigue** — Chapter 6
  Asking for confirmation so often that a person stops reading and clicks "Approve" on autopilot, making the safeguard useless.

- **Backoff** — Chapter 11
  Stretching the wait time longer between each retry (such as 2, 5, and 15 seconds) with a small random variation so many clients don't overwhelm a recovering server at the same instant.

- **Baseline** — Chapter 14
  The historical scorecard produced by running your eval test set before making a change, used as the reference point for comparison.

- **Blind review** — Chapter 14
  Hiding which model or setup produced each draft (labeling them only A and B in shuffled order) while humans score them, preventing preconceptions from skewing the result.

- **Boundaries** — Chapter 4
  The first of the four principles (permissions in code). Default-deny rules set before execution that separate which tools are allowed from where they can reach and whether they can change files.

- **Budget** — Chapter 11
  A spending limit for a single run or a whole day, split into a warning line and a hard cap that automatically stops the run when reached.

- **Compaction** — Chapter 9
  Summarizing long earlier history into a short progress note when context nears its limit to free up space. Because summaries drop details, hard rules and exact figures belong in external files.

- **Context** — Chapters 1 and 9
  Everything the harness hands the model to read in the current turn: system prompt, tool definitions, history, tool results, and current input.

- **Context window** — Chapter 9
  The maximum amount of context a model can hold at once, measured in tokens and shared by both input and output.

- **Defense in depth** — Chapter 8
  Refusing to rely on a single safeguard; instead, layering permissions, approval, stop conditions, trace, and verification across the agent loop so each catches what slips past another.

- **Deterministic** — Chapter 13
  Always producing the exact same output from the exact same input. Work that code can do deterministically (like template assembly or counting) should be handled by code instead of a model.

- **Diff** — Chapter 13
  A line-by-line comparison between the before and after versions of a file, clearly marking what was removed and what was added.

- **Dry run** — Chapter 6
  Previewing what an agent plans to change without touching real files or external state, so a human can inspect the impact before approving the real run.

- **Eval** — Chapter 14
  Short for evaluation: testing changes to a model, prompt, skill, or harness using a fixed test set, clear pass criteria, repeat runs, and a baseline instead of guessing from a quick chat.

- **Fallback** — Chapter 11
  A planned backup path when retries run out, either switching to an alternative route or stopping cleanly with a clear list of missing items, never faking success.

- **Four principles** — Chapter 8
  Boundaries, Brakes, Ask First, and Show Me working together at different checkpoints in the agent loop to back one another up.

- **Hallucination** — Chapter 2
  A model generating plausible-sounding details with no real basis in fact, simply by predicting words that fit the surrounding text.

- **Harness** — Preface, Chapter 1
  The program and rules wrapped around a model to connect it to the real world and govern how it works, covering prompt, tools, context management, permissions, stop conditions, trace, and verification.

- **Human-in-the-loop** — Chapter 6
  The third of the four principles ("Ask First"): having the harness pause a run at critical points and hand the decision to a person.

- **Idempotency** — Chapter 11
  Making sure that sending the same request twice produces the exact same end result as sending it once, essential before retrying state-changing actions like uploads, orders, or payments.

- **Lethal trifecta** — Chapter 8
  Combining three abilities at once: reading private data, ingesting untrusted outside content, and sending data outward. Remove any one and your data becomes much harder to steal. Destructive actions like deleting or transferring money still require permissions and approval.

- **Max turns** — Chapter 5
  The maximum number of turns allowed in a single run, stopping an agent that spins in circles without making progress.

- **Model** — Preface, Chapter 1
  The part of an agent that interprets requests, makes judgments, and generates text (the "horse"). It only reads context and outputs text, with no direct hands on your computer.

- **No-progress detection** — Chapter 5
  Spotting when a model calls the same tool with the same arguments several times in a row and stopping early, before waiting to hit max turns.

- **Optimistic locking** — Chapter 13
  Letting a file be opened without locking it while recording its version tag; on save, if the version on disk has changed, the app blocks the save and shows a conflict warning so old drafts don't silently overwrite new edits.

- **Permissions** — Chapters 1 and 4
  Hard rules enforced in the harness that control which tools an agent may call, which data it may reach, and whether it may modify anything.

- **Prompt** — Chapter 1
  The background, task instructions, and guidelines sent to the model. A prompt influences how the model thinks, but cannot replace hard rules enforced by the harness.

- **Prompt caching** — Chapter 11
  A provider feature that charges less for the opening portion of a request when it matches the previous turn byte for byte, slowing cost growth on long runs (not offered everywhere, and writing to the cache first can cost slightly more).

- **Prompt injection** — Chapter 8
  Text disguised as an instruction that tries to steer a model away from its original task, either typed directly or hidden inside emails, web pages, or attachments.

- **Read-only** — Chapter 4
  A permission setting that allows reading files while blocking creating, editing, overwriting, or deleting.

- **Regression** — Chapter 14
  When a task that used to pass starts failing after you change a model, prompt, skill, or harness.

- **Retrieval** — Chapter 9
  Searching or filtering material first so only the relevant pieces are loaded into context, instead of dumping everything in at once.

- **Retry** — Chapter 11
  Having the harness automatically re-attempt a failed tool call on temporary errors (like a brief network drop) up to a fixed cap; permanent errors should not be retried.

- **Run** — Chapter 3
  One complete execution of an agent, from receiving a task until the agent loop exits and delivers its final reply.

- **Sandbox** — Chapter 4
  An isolated environment enforced by the operating system; required whenever an agent is given general-purpose tools like running arbitrary commands, where harness rule checks alone aren't enough.

- **Schema** — Chapter 2
  The required parameter names and formats for calling a tool. When a tool call fails schema validation, the harness returns the exact error so the model rewrites it instead of silently guessing.

- **Skill** — Chapter 10
  A saved how-to document with a short name and description, often including steps, templates, and examples; loaded on demand so only the list sits in context until needed.

- **Snapshot** — Chapters 5 and 13
  A complete saved copy of every file in a workspace at a confirmed milestone, allowing you to restore earlier versions if later edits go wrong.

- **Stop conditions** — Chapters 1 and 5
  The second of the four principles ("Brakes"): checks in the harness that end a run whenever any limit is reached, without needing the model's agreement.

- **Stop reason** — Chapters 3 and 5
  The label recorded when a run ends (normal completion, max turns, timeout, abort, or error), keeping "hit a limit" separate from "broke with an error."

- **Timeout** — Chapter 5
  A time limit on waiting, applied both per tool call and to the whole run. A timeout means no reply arrived in time, not necessarily that the action failed.

- **Token** — Chapter 2
  The smallest unit of text a model reads and writes, roughly part of an English word. Both context window size and model billing are measured in tokens.

- **Tool** — Chapters 1 and 2
  A real action the harness executes on the model's behalf, such as listing a folder, creating a directory, checking inventory, or saving an email draft.

- **Tool call** — Chapter 2
  A formatted text request from the model asking the harness to run a specific tool with given parameters; the harness validates and executes it.

- **Trace** — Chapters 1, 3, and 7
  An ordered record of every turn in a run (tools called, arguments, results, timing, and stop reason), redacted before saving so private data is never logged verbatim.

- **Turn** — Chapter 3
  One model reply together with running every tool call in that reply and returning the results to context.

- **Verification** — Chapters 1 and 7
  The fourth of the four principles ("Show Me"): harness code checking the actual finished outputs against preset criteria before a run ends, rather than trusting the model's claim that it is done.

- **Workflow** — Chapter 12
  A sequence of steps (and any planned branches) laid out by a human in advance; real products often combine a fixed high-level workflow with an agent inside each stage.
