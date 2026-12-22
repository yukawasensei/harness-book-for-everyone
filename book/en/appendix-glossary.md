# Appendix 2: A Small Dictionary

This book uses plain English wherever possible. When you read product docs or tech articles elsewhere, you will often run into a different set of labels for the exact same ideas. This dictionary lists our terms in the order they appear in the book, with the words other people often use in parentheses so you can match them up.

- **harness** (often called: agent framework, runtime, orchestration layer, wrapper) — Preface, Chapter 1
  The set of rules and gear wrapped around a model to control what it can touch, when it must stop, and how its work is verified. Put a different harness on the same model, and it behaves like a different creature.

- **model** (often called: LLM, large language model, AI model) — Preface, Chapter 1
  The part that understands your words, makes judgment calls, and writes replies (the "horse"). It only takes text in and sends text out; on its own, it has no hands and cannot touch your computer.

- **agent** (often called: AI assistant, autonomous agent, bot) — Chapter 1
  The model and the harness working together as one package, fitted out and ready to actually get work done.

- **tool** (often called: function, API, tool call) — Chapter 2
  An errand the harness can run on the model's behalf, like counting files in a folder or checking an inventory sheet. Because the model cannot act directly, it fills out a request slip from the menu, and the harness does the legwork and returns the receipt.

- **bounced slip** (often called: validation error, schema rejection) — Chapter 2
  When a model fills out a request slip with missing details or the wrong format, the harness does not quietly fix it behind the scenes; it bounces the slip straight back for a clean rewrite.

- **lap** (often called: turn, step, iteration, agent loop) — Chapter 3
  One complete cycle of say (model writes a slip), do (harness runs it), and see the result (model reads the receipt and decides what comes next). An agent repeats laps until the model hands in a final reply or the harness calls a halt.

- **record** (often called: trace, log, execution trace) — Chapter 3, Chapter 7
  The ordered ledger where the harness writes down what the model asked, what the harness did, and what came back on every lap. When something goes sideways, the record shows where it broke; keep passwords, account numbers, and private details out of it.

- **Boundaries** (often called: permissions, sandbox, guardrails, allowlist) — Chapter 4
  The first of the four principles, built from two separate decisions: which tools the agent can use, and where those tools are allowed to reach. Checks happen *before* any action runs, blocking out-of-bounds slips on the spot.

- **look-only** (often called: read-only, read-only permission) — Chapter 4
  A zone where the agent may browse and read files, never edit, overwrite, or delete them. Being allowed to look does not mean being allowed to change.

- **instructions** (often called: prompt, system prompt) — Chapter 5, Chapter 8
  The written guidance you give a model explaining what to do, what tone to use, and how to approach a task. Instructions are polite advice, never a substitute for hard rules bolted onto the harness.

- **Brakes** (often called: stop conditions, circuit breakers, hard limits) — Chapter 5
  The second of the four principles: hard stopping rules built into the harness so an agent cannot spin in circles, wait forever on a stuck tool, or keep heading in the wrong direction.

- **lap brake** (often called: max turns, step limit, iteration cap) — Chapter 5
  A hard ceiling on how many laps a run can take. Hit the cap, and no new lap starts. This is the cure for spinning in place.

- **clock brake** (often called: timeout, tool timeout, run timeout) — Chapter 5
  Two stopwatches: one on each single tool run, one on the whole job. When time runs out with no reply, the harness pulls its hand back. This is the cure for waiting forever.

- **hand brake** (often called: cancel, abort, interrupt) — Chapter 5
  The on-screen "Stop" button built for humans. Click it at any second to halt the current action immediately while keeping finished work safely in place.

- **Ask First** (often called: human-in-the-loop, HITL, approval gate) — Chapter 6
  The third of the four principles. After checking Boundaries, the harness pauses before deleting, spending money, or sending anything out so a human can see the consequences and say yes. No reply counts as no.

- **Show Me** (often called: verification, observability, acceptance gate) — Chapter 7
  The fourth of the four principles. Never take a model's cheerful "All done!" at face value; rely on two pieces of real evidence: the run record and a result check.

- **result check** (often called: output verification, artifact check, assertion) — Chapter 7
  An automatic count and inspection performed by the harness at the end of a run against countable rules set up front, such as file counts, no duplicates, and files that actually open.

- **the four principles** (often called separately: guardrails, gates, sandboxes, permissions, verification) — Chapter 8
  Boundaries, Brakes, Ask First, and Show Me working together as one safety net. They back each other up so safety never depends on the model being smart every single time.

- **sneaky orders** (often called: prompt injection, indirect prompt injection) — Chapter 8
  Commands hidden inside an outsider's email, web page, or file trying to trick the model into obeying them as if they came from you. Do not rely on polite instructions alone; back them up with Boundaries and Ask First.

- **desk** (formal name in Chapter 9: **context**; often called: context window, token window) — Chapter 9
  Everything the model can see at once while working, fixed in size at the factory. Pile it too high, and the oldest pages (often your starting rules) slide off the edge. Pull only the pages you need and always leave empty space to write.

- **summary** (often called: compaction, summarization, context compression) — Chapter 9
  When the desk is nearly full, the harness boils a thick stack of past receipts down into one thin progress card, files the old stack away, and clears room to keep going.

- **instruction sheet** (formal name in Chapter 10: **skill**; often called: playbook, SOP, prompt template) — Chapter 10
  A reusable how-to guide stored in a drawer and pulled onto the desk only when that kind of job comes up. An instruction sheet teaches good craft; the harness guards the hard lines.

- **retry** (often called: retry with backoff, exponential backoff) — Chapter 11
  When an outside service fails, the harness tries again a limited number of times, waiting longer between each try. If it still fails, it stops cleanly or flags what is missing, never guessing.

- **total budget** (often called: cost budget, spend cap, token budget) — Chapter 11
  A dollar ceiling for the whole job. Cheap laps add up fast when a run loops; a total budget warns you as you get close and halts automatically at the cap.

- **snapshot** (often called: version, checkpoint, restore point) — Chapter 13
  A saved copy of the entire workspace taken whenever you click Accept. If a later edit goes sideways, you can restore any file straight back to how it was.

- **checkup** (often called: evaluation, eval, benchmark, regression test) — Chapter 14
  Rerunning the same fixed set of tasks several times after swapping a model or changing the harness, and comparing the new report card against the last one. The app checks right vs. wrong; humans judge good vs. bad.

- **cover the names** (often called: blind review, blind eval, A/B blind test) — Chapter 14
  Hiding which model or setup produced each draft when humans compare quality, locking in scores before lifting the lids so expectations don't bias the result.
