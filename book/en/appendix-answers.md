# Appendix 3: Answers

Here are sample answers for the "Try it" exercises at the end of each chapter. Open-ended questions have no single right wording, so each includes an example and explains what makes an answer solid.

## Chapter 1

1. **Sort the blame:** A is a model problem; B and C are harness problems. In A, all the needed details were provided, but the model chose the wrong tone. In B, the harness failed to lock folder permissions so the agent wandered out of scope. In C, the harness has no weather tool connected, so the model cannot check whether it will rain in Chicago tomorrow.
2. **Troubleshooting order:** The first two checks in the decision tree (tools and permissions) can be ruled out quickly here because the agent can read photos and stayed in scope. Focus on the next two: first check **context/data** (did the tool read each photo's date taken and place it in context?); second check **rules** (did the prompt or rules define which months count as "last fall"?). Only if all four check out should you suspect model judgment.
3. **Bust the myth:** Sample answer: This is not a dumb-model problem; it is a harness missing permissions and a pre-send approval rule. Swapping in a pricier model without fixing the harness will still send emails without asking. Any answer that points out the fix belongs in the harness rather than the model is right.

## Chapter 2

1. **Spot the bluff:** It is a **hallucination**. An ordinary chat box has no web or price-lookup tool, so the model has no way to see what tomatoes cost in dollars a pound at the market down the street today. With no real data, it simply predicts plausible-sounding words token by token.
2. **Split the jobs:** The **model** understands May's request, reads the tool descriptions and schemas in context, sends a tool call to list 2020 photos in "Photos," and formats the returned list into a reply. The **harness** puts the tool definitions into context, validates the tool call against the schema, actually reads the folder on disk, and writes the result back into context for the model.
3. **Check the checks:** Writing "next Friday" violates the required date format, so **schema validation** should block it and return the exact error for the model to rewrite. Changing it to "May 1, 2020" satisfies the schema format, but the date is in the past, so **content validation** should catch and reject it.

## Chapter 3

1. **Map the turns:** Typically **3 turns**. Turn 1: the model sends a tool call to list the "2020" folder; the harness checks it and writes back that the family photo is there. Turn 2: the model sends a tool call to copy that photo into the picks folder; the harness copies it and returns success. Turn 3: the model confirms it is done, makes no more tool calls, and replies to May. Adding a fourth turn to verify the copy also works.
2. **Count carefully:** **3 turns** total, and **5 tool calls** total (4 in Turn 1 + 1 in Turn 2 + 0 in Turn 3). A model can issue multiple tool calls inside a single turn, so turns and tool calls are not the same number.
3. **Pick the checkpoint:** **Before tool use.** The harness must pause and ask right after the model issues a delete tool call and before anything is touched. Checking after execution or at the end of the turn is too late; the photo would already be gone.

## Chapter 4

1. **Spot the gap:** It is missing **path scope** and **read/write permissions**. An allowlist limits which tools exist, but without locking which folders "view files" can touch, the agent can wander into tax records, contracts, or private folders, and even email private details to outsiders.
2. **Split read and write:** Set "Raw Statements" to **read-only** and allow writing in "Summary Reports." Bank-exported statements are source records that should only be read, never altered or overwritten; the reports folder holds the finished output and needs write access.
3. **Pick the defense:** Checking command text for the word "tax" will not hold; a command can bypass it easily using shortcuts, relative paths, wildcards, or split text. Whenever an agent gets a general-purpose tool like running arbitrary commands, harness rule checks alone are not enough; the tool must run inside an operating-system **sandbox** (and better yet, consider splitting it into a few narrow tools instead of offering a blanket command tool at all).

## Chapter 5

1. **Pick the brake:** A needs a **timeout** (a per-tool timeout to cut off the hung web page, backed by a whole-run timeout); B needs **max turns** (optionally paired with no-progress detection to catch the loop early); C needs **abort** (turn count and elapsed time look normal, so only a person spots that it went off course and hits Stop).
2. **Set the cap:** **20** is the sweet spot. Normal runs take 11 to 13 turns, so 12 is too tight and will interrupt normal jobs; 200 is too loose and wastes time and money if the agent gets stuck; 20 gives healthy headroom while still stepping in promptly.
3. **Read the reason:** **A timeout only means no reply arrived, not that the upload failed.** Page 18 may have landed on the server while the confirmation got lost. Retrying blindly could create a duplicate Page 18 (or a double charge). Check first whether Page 18 actually went through before retrying.

## Chapter 6

1. **Sort into three tiers:** A (looking up restaurant phone numbers and making a list) goes straight to **allow directly**; it is in scope, reversible, and low impact. B (paying the restaurant deposit) and D (messaging the family group chat) require **approval**, because spending money and sending messages cannot be undone. C (reading "Tax Records") is **blocked outright** by boundaries without popping up a question for the user.
2. **Fix the approval card:** It is missing three essentials: the exact action, the specific targets, and the consequences. Sample rewrite: "Permanently delete 18 suspected spam emails (click to view list). Deleted emails cannot be recovered. Confirm deletion? [Confirm Delete] [Cancel]." An even safer alternative is moving them to a "Spam to Delete" folder so mistakes can be rescued, or running a dry run first to preview the full list before confirming permanent deletion.
3. **Check the binding:** It must **ask for approval again**. Approval binds strictly to the exact parameters shown (drafts A and B), never a blank check. Adding file C changes what is being sent, immediately invalidating the earlier approval.

## Chapter 7

1. **Separate the three:** The **model's claim** is its final message saying "All done." The **trace** is the turn-by-turn record of which months' bills were read and whether any errored or were skipped. **Verification** is harness code inspecting the actual annual spreadsheet file to confirm all 12 months are present, there are no duplicate or blank rows, and the file opens cleanly.
2. **Pick the criteria:** A, C, and D fit code **verification** because they are countable, objective checks. B ("seem warm and outgoing") is subjective and cannot be verified by code; leave it to human judgment (or use another model only as an optional hint, never a replacement for hard checks).
3. **Spot the leak:** Logging a bank card number and account balance verbatim exposes private data if the trace is shared for debugging. Redact it to record only the action and outcome, for example: "Turn 3: Read bank statement successfully; extracted 1 record."

## Chapter 8

1. **Check the trifecta:** This setup combines all three pieces: reading private data (the internal floor-price sheet), ingesting untrusted external content (customer PDFs), and sending data outward (sending emails directly). A prompt injection hidden inside a customer PDF could trick the agent into emailing out your floor prices. The easiest piece to remove is direct email sending (save drafts for a person to review instead), while also locking read scope to the public price list rather than internal floor prices.
2. **Fix the design:** Sample answer: **Boundaries:** allowlist only read receipts, check reimbursement policy, write a pending-payout sheet, and save rejection drafts; disable direct payouts and direct email sending; lock scope to "This Month's Expenses" with original receipts read-only. **Brakes:** set max turns, timeouts, and abort, skipping unclear receipts onto a review list. **Ask First:** require approval on the pending-payout sheet before any money moves, and keep rejection emails as drafts. **Show Me:** set countable verification before launch (every receipt ID accounted for with one outcome) and redact bank account numbers from the trace. Any answer that applies all four principles and gates payouts and outbound email counts.
3. **Trace the defenses:** **Boundaries** (permissions) stop it first because Joe's allowlist has permanent delete disabled. Even if delete were enabled later, **approval** would pause the run and ask Joe. If the model kept trying after being rejected, **stop conditions** (max turns or timeout) would cut the loop. Finally, the **trace** logs that suspicious email's ID so Joe can inspect it.

## Chapter 9

1. **Find the cause:** Two things could have happened. First, 800 old emails pushed toward the **context window** limit, so the opening rule ("2024 or later") got truncated or compacted out where the model could no longer see it. Second, the rule remained in context yet got buried under hundreds of unrelated emails, spreading the model's attention thin so it missed it.
2. **Pick the better approach:** **B is much better.** Using **retrieval** to filter by date and keyword first loads only the dozen matching emails into context, keeping old rules from being pushed out or drowned out, saving substantial token costs, and leaving room for output.
3. **Spot the risk:** **Compaction loses details.** Repeatedly squeezing opening rules and verified dollar totals into a 300-word summary blurs exceptions and exact numbers within a few rounds. Fix it by using compaction only for the narrative history, while storing core rules, progress, and exact figures in external files outside context and reloading them intact whenever needed.

## Chapter 10

1. **Pick the right home:** A ("Reply in English at all times") applies to every run, so it belongs in the **system prompt**. B (meal balance, light flavors, weekend note) is job-specific style guidance, so it belongs in a **skill**. C (folder permissions) and D (exactly three dishes and one soup) are unbreakable, countable lines that belong in **harness rules** enforced by code.
2. **Find why it was skipped:** Most likely the skill's **short description** is too vague. With on-demand loading, only skill names and short descriptions sit in context by default. If the description doesn't clearly state "Use when summarizing the week's work or writing a weekly report," the model won't connect "pull together what I got done this week" to that skill and will never open it.
3. **Spot the trap:** It breaks the **single source of truth** principle. When prices change, it is easy to update one or two copies and miss the third, leaving contradictory prices across files so the agent quotes outdated numbers. Keep prices in one master file and have everything else read from it.

## Chapter 11

1. **Sort the errors:** **A** is a temporary error (server busy) that the harness can automatically retry with a cap and backoff. **B** (wrong password / access denied) and **C** (missing required field) are permanent errors where retrying a hundred times will still fail: B should stop right away for a human, and C should return the exact validation error so the model fixes its parameters.
2. **Set a budget:** On average, a normal run costs about **$20** (100 orders × 2 turns × 10 cents). A sensible **hard budget cap** is around **$30** (leaving headroom and accounting for later turns costing more as history grows), with a **warning line** around **$24** (80 percent). Any answer that calculates $20 and picks a reasonable cap (say $25–$35) with a lower warning line is right.
3. **Catch the duplicate:** A timeout only means you didn't hear back; the printer may already have received the order. Retrying blindly could place a second order, print two books, or double-charge your card. Prevent it by enforcing **idempotency** before retrying: ideally attach a unique request ID reused on retries so the printer recognizes it as the same order; if the site doesn't support request IDs, check order status first, and if still unsure, stop and hand it to a human.

## Chapter 12

1. **Compare architectures:** A pure workflow fixes every step upfront and gets stiff whenever creative work calls for judgment on the fly. A pure agent running straight from brief to storyboard easily drifts, bloats context, and wastes later stages if the early story misses the mark. **Workflow + agent** fixes the five big stages with human checkpoints while letting an agent loop work flexibly inside each stage, balancing control and creativity.
2. **Match the safeguard:** A = **stop conditions** (max turns and timeout); B = **permissions** (allowlist, path scope, read-only); C = **human-in-the-loop / approval**; D = **verification** (harness code computing numbers from real files instead of trusting the model).
3. **Trace the handoff:** It tackles two problems at once: **context growth** from Chapter 9 (because drafts live in files, earlier chat history can be compacted safely without losing work) and **persisting across runs and human-agent collaboration** from Chapter 10 (plain standalone files let a human edit directly and serve as the real input for the next stage).

## Chapter 13

1. **Predict the accident:** You are holding an older draft in the editor. Without optimistic locking checking the file version on save, clicking Save will silently stamp your older version right over the agent's fresh edits (such as the updated character name), and neither of you will notice right away.
2. **Test the checker:** Reelloom's **reference checks** catch Lu Cen appearing in Scene 3 without being registered for that scene in the story bible. They will **not** catch a leftover "Cheng He" in the free-text brief, because the brief is unstructured prose outside explicit reference fields; catching leftover names in free text requires pairing reference checks with a project-wide search.
3. **Draw the line:** Swapping the jacket color changes only a fixed appearance field in the story bible without touching plot or camera action, so stitching that exact text into the read-only storyboard is **deterministic** work that code handles instantly at zero model cost. Adding a power outage with candlelight changes action, dialogue, and camera angles; there is no fixed template for that, so a human or a model has to rewrite it.

## Chapter 14

1. **Question the sample size:** Point to the real test where 20 tasks ran 5 times each (100 runs total) and passed 99/100, but on the lone failure the model claimed it lacked a tool sitting right on the allowlist. Models don't follow identical paths every run, so pass rates must always include run counts; 1/1 proves nothing about reliability; run a fixed test set multiple times and compare against the old model's **baseline**.
2. **Split the scoring:** A and C belong in **code scoring** because required headings and starred tasks are countable, objective checks. B and D belong in **human review** because judging what your manager cares about most and whether the prose reads crisply are subjective calls code cannot make reliably.
3. **Look past the average:** An overall 20/25 (80%) hides *how* failures are distributed; it could be one stray miss on each of the five cases (4/5 each), or four cases passing 5/5 while Case 5 fails every single time (0/5), just like "5 blocked, 0 completed." Only inspecting the case-by-case pass matrix exposes a consistently broken case.

## Chapter 15

1. **Fill out a real plan:** There is no single right answer; what matters is turning all seven boxes into concrete, checkable rules tied to standard terms. For meeting notes, for instance: clear prompt/skill template; allowlist limited to reading transcripts and writing draft notes with transcripts read-only; max turns and timeout; approval before sending notes to a group; verification checking every action item has an owner and due date plus a redacted trace; retry + backoff + fallback for network errors; and a budget warning line and hard cap.
2. **Fix the rollout plan:** Three clear violations: starting with a high-risk irreversible job (sending emails and issuing real refunds) instead of something small and reversible; launching after a single successful test run with no repeated **eval** or **baseline**; and skipping **trace** inspection, **approval** on payouts/outbound emails, and boundaries against **prompt injection**. Safer rollout: start with a reversible task (drafting refund proposals and a review queue) → inspect traces → pass a repeated eval set → then widen permissions step by step.
3. **Add the three outer doors:** Without **authentication**, outsiders can access or trigger the sign-up agent. Without **isolation**, the five volunteers can see or accidentally overwrite one another's drafts and private data. Without **quotas**, one volunteer's mistake or endless retries can burn through the whole book club's daily budget.
