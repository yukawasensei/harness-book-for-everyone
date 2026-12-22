# Appendix 3: Answers

Here are suggested answers for every "Try it" section in the book. For open-ended questions, there is no single right wording. Each answer gives a worked example and explains what makes other answers right too.

## Chapter 1

1. **Sort them out:** A is a **horse problem**; B and C are **harness problems**. In A, the model itself made a tone-deaf judgment call. In B, the harness failed to lock down folder boundaries and let the agent wander onto the desktop. In C, the harness never gave the model a tool to check live weather, and a model cannot reach outside information on its own.
2. **Spot the harness:** Example: using a web-enabled AI app to look up live train schedules. The **harness** is what actually opens the web page and fetches the schedule; the model only asks for it and summarizes the result. Any example that goes beyond plain chatting (searching the web, building a spreadsheet, editing a file, sending an email) counts as right as long as you point out that the harness performed the real action.
3. **Explain it to a friend:** Example: the horse isn't dumb; the harness is missing a rein that says "stop and ask before sending." Swapping in a smarter horse won't fix a missing rule; it will just fire off messages faster. Any answer that separates the harness from the model and explains why changing the rule (not the model) fixes the problem is right.

## Chapter 2

1. **Fact or guess?** It is **guessing**. A plain AI chat box with no web search and no file access is locked inside a closed room; it cannot see today's prices at your local market, so it fills in the blank with a plausible-sounding price range from its reading.
2. **Split the work:** The **model** understands May's request, writes a request slip asking to list the 2020 photos in the "Photos" folder, and turns the returned receipt into a tidy reply for May. The **harness** passes May's message through the slot, takes the slip, opens the real folder on May's computer, lists the matching files, and slides the receipt back to the model.
3. **Fix it or bounce it?** **Bounce it back** and make the model write the exact date. Guessing what "next Friday" means risks buying a nonrefundable ticket for the wrong day; worse, if the harness quietly fixes sloppy slips, the model never finds out it broke the format and keeps writing them the same way.

## Chapter 3

1. **Count the laps:** Roughly **3 laps**. Lap 1: model passes a slip to check whether "Family Portrait" is in the "2020" folder; harness checks and returns "Found." Lap 2: model passes a slip to copy "Family Portrait" into "Favorites"; harness copies it and returns "Done." Lap 3: model sees the result, writes no new slip, and replies to May that it is done. Adding a fourth lap to double-check the copy also counts as right.
2. **Who stopped it?** In A, the **model** stopped by handing in a final reply with no new request slip. In B, the **harness** stopped the run by blocking a dangerous action and cutting off the next lap.
3. **Pick the spot:** **Before the action.** The rule has to catch the request slip the moment the model hands it out and *before* the harness deletes anything. Checking after the action or at the end of a lap is too late, because the photo would already be gone.

## Chapter 4

1. **Spot the gap:** It is missing **where those tools are allowed to reach** (folder boundaries and look-only vs. okay-to-change zones). Limiting the tools without putting up a fence means the agent can still use "view files" to read tax returns, contracts, or private folders, and even email their contents to an outsider. (Sending email is also a no-undo action, which Chapter 6 locks down further.)
2. **Look only or okay to change?** "Bank Statements" should be **look-only**; "Summary Reports" should be **okay to change**. Bank statements are raw originals you only want the agent to read, never alter or overwrite. Summary Reports is the working folder where the finished report belongs.
3. **Check before or after?** **Not a solid plan.** Boundary checks must run *before* the action. Once a file is opened and read, the private details are already in the model's view and may already appear in a reply or a record. Asking a model to "forget what it saw" afterward does not undo the leak.

## Chapter 5

1. **Pick the brake:** A needs the **clock brake**, B needs the **lap brake**, and C needs the **hand brake**. In A, the tool froze mid-lap so the lap count never moved; only a timer pulls the hand back. In B, the agent is spinning in circles, which a lap ceiling stops. In C, it is heading the wrong way right in front of you, so clicking Stop is the fastest cure.
2. **Set a cap:** Example: reading 12 monthly bills, combining them, and checking the result takes roughly 15 to 20 laps, so adding half for breathing room lands around **25 to 30 laps and 3 to 5 minutes**. Two laps is way too tight (it would stop before reading even a few bills); 500 laps is way too loose (a stuck loop could burn hours and money). Any reasonable numbers work as long as you estimate the normal size, add breathing room, and explain why both extremes fail.
3. **Compare the messages:** **B** feels much safer. Clicking Stop means a rule worked as designed, not that the app crashed. B tells you why it paused, how far it got, and exactly where to pick up without starting over.

## Chapter 6

1. **High stakes or low stakes?** A and D are safe to do on its own; B and C must pause and ask May first. Looking up phone numbers and tidying a draft menu are easy to change if anything looks off. Messaging the family group chat (sending something out) and paying a $100 deposit (spending money) cannot be undone once they happen.
2. **Fix the pop-up:** It's missing three things: what exact action it's taking, which emails it will touch, and what happens if you click Yes. Example rewrite: "Ready to permanently delete 18 suspected spam emails (click to view the list). Once deleted, they cannot be recovered. Proceed? [Delete] [Cancel]" (even better: move them into a "Spam to Delete" folder instead). Any rewrite that spells out the action, the targets, and the consequences works.
3. **Which rule fires first?** Block it outright. Do not pop up a box to ask. The rule is Boundaries first, Ask First second. Since the Desktop is already outside the fence, Boundaries stops it right there instead of pestering you with extra pop-ups that train you to click Yes on autopilot.

## Chapter 7

1. **Catch the bluff:** Check the **record** and the **result check**. The record proves whether the agent actually opened all 12 monthly bills or skipped one; the result check verifies that the finished table really holds 12 months of numbers, with no missing rows or broken file.
2. **Pick the countable checks:** A, C, and D belong in the harness; B does not. A, C, and D are concrete, countable facts the harness can verify in a second. "Warm and outgoing" is a matter of human judgment, so leave that part to people.
3. **Spot the leak:** It copied private financial details (an account number and balance) straight into the record. If May ever shares that record for troubleshooting, her private info goes with it. Rewrite it to note only the action and outcome, such as: "Lap 3: Read bank statement successfully; extracted monthly total."

## Chapter 8

1. **Find the blind spot:** Without **Ask First**, the agent could still stay inside the bookstall's allowed area yet send clumsy replies directly to customers or permanently delete a real customer's email by mistake, with no way to undo it. Without **Show Me**, it could say "All emails handled!" while quietly skipping a few messages or making up that a book is in stock, leaving Joe in the dark.
2. **Fix the setup:** Example harness: **Boundaries** enables only four tools (read receipts, check expense policy, write a review list, save draft return emails), keeps direct payments and direct sending switched off, locks access to "This Month's Expenses," and marks original receipts as look-only. **Brakes:** set a lap cap, a time cap, and a live Stop button, and skip any unreadable receipt onto a review list. **Ask First:** list valid claims for a human to approve and pay, and save problem notices as drafts for a human to send. **Show Me:** set a pre-run check confirming processed items equal total receipts, and keep a record with no bank account numbers or private info. Any version that puts all four principles to work and reins in direct payments and direct emails is right.
3. **Spot the defenders:** **Boundaries** stops it first, because Joe switched off permanent email deletion and set incoming email text to never count as commands. Even if deletion were turned on later, **Ask First** would freeze the run and ask Joe before wiping anything. If the model kept retrying after getting blocked, **Brakes** would cut it off. And the **record** under **Show Me** would flag that sneaky email so Joe could spot it.

## Chapter 9

1. **Find the cause:** The model's **desk** (context) has a fixed size. Reading through 800 old emails filled the tabletop until Joe's opening rule ("only 2024 or later") either slid off the edge or got buried under a mountain of clutter, out of the model's sight.
2. **Pick the tidier approach:** B saves far more desk space. It uses "find first, fetch second," filtering by date and keyword before bringing only a dozen relevant emails onto the desk, keeping Joe's opening rules in view and leaving plenty of room to think.
3. **Why leave elbow room?** The model doesn't just read on the desk; it also needs blank space on that same tabletop to think, write request slips, and draft its answer. Pack the desk 100 percent full of notes, and it runs out of room to write, leading to cut-off or rambling replies.

## Chapter 10

1. **Sheet or harness?** A and D belong on the **instruction sheet**; B and C must be enforced by the **harness**. Balancing flavors and adding a warm greeting are matters of style and taste, which plain coaching handles well. Keeping out of other folders (a boundary) and verifying exactly three dishes and one soup (a countable check) are hard rules that the harness has to enforce every time.
2. **Spot the future headache:** When prices change, it is way too easy to update one or two documents and forget the third. Soon the three price lists disagree, and the agent quotes outdated prices whenever it checks the stale copy. Fix it by giving every fact one single home: one master price list that everything else checks.
3. **Check now or check later?** Check each note right after it's done. If the formatting drifts off on Note 3, waiting until Note 30 means redoing nearly the whole batch. Checking after every single note catches the slip on Note 3 and fixes it on the spot before it snowballs.

## Chapter 11

1. **Pick the retry plan:** B is smartest. Spacing out up to 3 retries handles brief hiccups without hammering an overloaded site like A does, and stops honestly with the exact page number instead of skipping and bluffing like C.
2. **Do the budget math:** A normal run should cost about **$20** (100 orders × 2 laps × 10 cents = $20). A good **total budget** cap sits around **$30** ($20 for the normal run plus half again as breathing room, with an early warning before the stop). You must get $20 for the normal cost; any cap between $25 and $35 is solid as long as you explain why you left a buffer without leaving spending wide open.
3. **Ask the follow-up:** Ask: "And out of those runs, how many times did it actually finish the real job?" Zero accidents only proves the boundaries held. If it blocked five mistakes and finished zero tasks, you still need to figure out why the agent keeps trying to wander out of bounds.

## Chapter 12

1. **Match the principle:** A is **Brakes** (lap brake and clock brake to stop spinning and waiting); B is **Boundaries** (fencing file access strictly inside the current project); C is **Ask First** (pausing at each stage for a human decision); D is **Show Me** (counting shots and runtime directly from the files instead of taking the model's word).
2. **Why one stage at a time?** If it ran straight from brief to storyboard by default, any change you wanted to make to the story's conflict or ending would force you to throw away the script, bible, and storyboard it already wrote, wasting both time and money. Delivering one stage at a time lets you steer early.
3. **Why not auto-start?** Separating "Accept" from "Start the next stage" keeps control in your hands and keeps clicking Accept free (no model call, no spend). After accepting a stage, you might want to tweak a line yourself or pick up tomorrow; clicking Accept shouldn't force the next run to start immediately.

## Chapter 13

1. **Spot the collision:** Your editor still holds the older copy from before the agent ran. Saving without a conflict banner would quietly overwrite the agent's fresh edits (such as the character rename) with your older text, and neither of you would notice until much later.
2. **Find the guard:** Reelloom's **cross-file check** catches it. It verifies that every speaking character in a shot is listed in the bible and that their listed scenes include that scene. Seeing that Lu Cen is missing Scene 3, it flags the exact file and shot before delivery.
3. **Who should do the work?** Changing a jacket color only alters a fixed visual detail in the bible, not the plot or camera work, so the app can stamp the new description straight into the look-only storyboard without calling the model. Changing Scene 2 to a power outage by candlelight rewrites the action, dialogue, and shots. A stencil can't invent new story beats, so a human or the model has to edit the script and storyboard.

## Chapter 14

1. **Steady or lucky?** Share the real test from this chapter: a model ran 20 tasks 5 times each (100 runs total), passed 99 times, and on the 100th suddenly claimed it didn't have a tool that was sitting right on its menu. Because models don't take the exact same path every run, passing once proves nothing about steadiness; you have to run tasks several times.
2. **Split the scorecards:** A and C belong to the **app (right vs. wrong)** because required sections and starred tasks are countable, black-and-white checks. B and D belong to a **human (good vs. bad)** because judging what your manager cares about most and whether the writing feels crisp are judgment calls no program can grade reliably.
3. **Cover the names:** If coworkers already know which announcement used the shiny new instruction sheet, expectations will quietly tilt their vote toward it. Hiding the labels behind "A" and "B" until scores are locked in keeps bias out so you see which version is genuinely better.

## Chapter 15

1. **Fill out a real sheet:** There is no single right answer. What matters is that all seven lines are concrete and countable. For meeting notes, for example, you would specify reading only the "Meeting Transcripts" folder, saving a plain file instead of emailing the team directly, a lap and time cap, checking that every action item lists an owner and due date, how to stop if a service fails, and a dollar cap for the run.
2. **Pick your first test:** **A** is far better for your first harness. Sorting your own reading notes is small and reversible; if the first run is messy, you can delete the table of contents and try again with zero harm. B involves emailing customers and issuing payouts, both irreversible high-risk actions that should never be a first test.
3. **Going multi-user:** Without **knowing who's at the door**, strangers could walk in and use or read the tool. Without **separate rooms**, the five volunteers could see or accidentally overwrite one another's drafts and private records. Without a **daily limit per person**, one volunteer's stray click or repeat loop could burn through the whole club's budget for the day.
