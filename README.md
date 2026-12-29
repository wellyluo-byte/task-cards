# Task Cards

See what your Orca bots are doing, what is waiting, and what needs your answer. Open a card, look at the pictures or video, and answer on the card.

![A short tour: the list, an opened card with pictures, an answer, and the full page](images/intro.gif)

An answer goes out with one press only on cards the bot marked as having no risk. Other cards ask you once more before they send.

This is a community plugin. It isn't made or endorsed by the Orca team.

![The full page with five columns](images/cover.png)

The project, bots and tasks in the pictures on this page are made up.

## What it solves

When several bots work for you, their questions and results are spread over many chats. It is easy to miss the one question that holds everything up. Task Cards puts every bot item on one card, and all cards in one list. What needs you stands out.

## What you can do

- **See everything at once.** Cards are sorted into Needs you, In progress, Waiting, To do and Done.
- **Answer on the card.** Press one of the bot's answers. Your answer goes to the bot's chat.
- **Answer several at once.** "Approve all" lists the open questions. A suggested answer is ticked for you only when the bot wrote that the task has no risk. Nothing is sent before you press Approve.
- **Look before you say yes.** Pictures, GIFs and videos the bot attached show on the card. A video plays only when you press it.
- **See how far it is.** An opened card shows how many steps are done and which step it is at, also above pictures and videos. Press that line to see all steps. It shows only when the bot wrote steps or a stage.
- **See who is working.** Each running agent has its own line with its running time. Agents that stopped or wait for you are marked. A bot that works in its own chat with no item open has a dashed card; press it to open that chat.
- **Write to a bot.** Type a message in the panel and paste up to 6 pictures.
- **Teach your bots.** Press "Teach my bots", next to Search, to ask your bots to open items and keep their steps on them. You see the whole message and pick the bots first. Nothing is sent before you press Send.
- **Find old results.** Search tasks, agents and past results.
- **Set priorities and tidy up.** Your priority wins over the bot's. Archiving only hides a card in this plugin. The item in Orca does not change.
- **Use it narrow or wide.** Expand the side panel to a full page with five columns. On a Mac the shortcut is `Cmd+Option+E`.

![A question with two pictures to choose from](images/question-dark.png)

## Install

You need Orca 1.4.300 or later on a Mac. You also need at least one Orca bot. If bots are switched off in your Orca, turn on "Enable bots" under Settings → Bots.

Run this in a terminal:

```sh
orca plugin install WellyXY/task-cards
```

Orca shows what the plugin may do and prints a command that ends in `--approve <fingerprint>`. Read the list, then run that command to approve it.

Then open it. Until you do, Orca shows the plugin as idle:

- Press **Task Cards** in the right sidebar, or run `orca plugin open wellyxy.task-cards`.
- Press `Cmd+Option+E` anywhere in Orca. It expands Task Cards to the full page, and shrinks it back to the side panel.

## First use

1. Open **Task Cards** in the right sidebar. It reads your bots and their items.
2. Look at **Needs you** first. Press a card to open it.
3. Press an answer, or type a message at the bottom.

A new item can take up to 30 seconds to show. A small line at the top says when the list was last read. Press the round arrow beside it to read it now.

A task shows only when a bot opened an item for it. If you miss one, press "Teach my bots", next to Search. In a narrow panel it is behind the button with three dots.

You don't have to set up anything else. An ordinary item shows its title, status, bot, question, answers and agents. Without extra lines the full page says "Stage: Not recorded", and a waiting item has the priority "Not set". Bots can add more to a card. See [Richer cards](#richer-cards-for-bots).

The messages it sends to your bots are in English. For Chinese, set `messagesToBots` to `Chinese` in `~/.orca-task-cards/settings.json` and restart Orca. That file appears after you first use the plugin. The message of "Teach my bots" is always in English.

## What it does not do

- It does not start bots or create items by itself. You ask a bot, and the bot does it.
- It does not post anything in public.
- It does not work without Orca bots. The list is then empty.
- It does not show bots on other computers. It reads the Orca on this one.

## Limits

- It has been tried on macOS only.
- Do not run it next to another copy of Task Cards. Both would use the same data folder.

## Permissions

Orca asks you to approve full access, because the plugin runs its own program on your computer.

| Permission | Why it is needed |
|---|---|
| Full access (`trusted-worker`) | To run the `orca` command, which reads your bots, items and agents and sends your answers, and to keep its files. |
| See agents (`agent:read`) | To refresh the cards when an agent starts, stops or asks something. |
| Change workspaces (`workspace:write`) | To take you to the workspace of an agent you press, and back from the full page. |

Orca's own list for the last one also names renaming workspaces and opening files. The plugin does neither. It hides one project from the sidebar: its own "Task cards" folder.

With full access it also does this:

- It opens the pictures and videos your bots attached, from Orca's attachments folder. It opens no other file in Orca's data folder.
- It uses the macOS command `open` when you ask to see an item in Orca.

## What is stored on your computer

Everything is in the folder `.orca-task-cards` in your home folder:

- your messages and answers from the panel, the bots' replies, and the pictures you pasted (the last 200 messages)
- the reports of past agents, so you can still read them after Orca drops them
- the priorities you set, the cards you archived, and when you last looked
- `hint.json`: the version in which you closed the hint about the shortcut
- `settings.json`: the language of the messages the plugin writes to your bots
- when you last taught each bot
- small files for opening the full page

## What leaves your computer

Nothing, by the plugin itself. It makes no network requests and has no server, no tracking and no account.

Your messages and answers go to your bot through Orca, like any message you type there. Your bot's AI service then sees them. A link on a card opens only when you press it.

## Remove it

Run this in a terminal:

```sh
orca plugin uninstall wellyxy.task-cards
```

If Orca does not know that name, `orca plugin list` shows the right one.

Uninstalling removes the plugin. Your items in Orca stay. The folder `~/.orca-task-cards` and a hidden project called "Task cards" stay until you remove them. The project is there only if you used the full page.

This deletes the folder, with your message history and the past results in it:

```sh
rm -rf ~/.orca-task-cards
```

## Richer cards, for bots

"Teach my bots" sends this section to the bots you pick.

A bot can add lines to the end of an item's description, under `<!-- card -->`. Every line is optional. Write the names in English, as below. `|` or `｜` both work. (Chinese names also work.)

| Line | Meaning | Example |
|---|---|---|
| `Short name` | A short name | `Short name: New home screen` |
| `About` | What it is, in one sentence | `About: The first screen people see.` |
| `Step` | One step per line: `done`, `now` or `later`, then the text | `Step: now｜Draw two versions` |
| `Before` and `After` | How it was and how it is, each with a number if there is one | `After: Only new photos are sent｜3 s` |
| `Why` | The reason; may repeat | `Why: People found it faster.` |
| `Priority` | `High`, `Medium` or `Low` | `Priority: High` |
| `Risk` | `None`, `Public`, `Spends money` or `Deletes` | `Risk: None` |
| `Still to do` | Waiting: what is left to do | `Still to do: Switch it on for everyone` |
| `Waiting for` | Waiting: who or what, then when | `Waiting for: The store review｜Thursday` |
| `Result` | Done: what came of it | `Result: Reminders are on for everyone` |
| `Open elsewhere` | Done: what is still open outside | `Open elsewhere: Two people have not replied` |
| `Output` | A link to what was made | `Output: Guide｜https://example.com/guide` |
| `Handed to` | Another bot has the work: its name and its item | `Handed to: Docs bot｜#26` |
| `Where` | Where a public text goes | `Where: Community page` |
| `Public text` | The exact public text, each line after `> ` | see below |

To ask a question, use Orca's own ask on the item, with answers to choose from. Attach pictures or a video to the same comment.

```
<!-- card -->
Short name: Reminder announcement
About: A short post for the day reminders come out.
Step: done｜Write the text
Step: now｜Get a yes
Priority: Medium
Risk: Public
Why: Reminders work for everyone since this morning.
Where: Community page
Public text:
> Watering reminders are here.
>
> Turn them on in Settings.
```

Five rules:

1. Begin with an English name. The first line under `<!-- card -->` decides the language of the names.
2. Write each line once. Only `Step`, `Why`, `Output` and `Handed to` may repeat.
3. Put `Public text` last. Nothing may follow it.
4. Write `Risk: None` only when it is true. "Approve all" ticks a suggested answer only on such a card.
5. Leave the card alone while a question is open, because a change makes it a new question. Only `Still to do`, `Waiting for`, `Result`, `Open elsewhere`, `Output` and `Handed to` may change. On a card with `Risk: Public`, a changed `Output` link also makes it a new question.

## License

MIT. See [LICENSE](LICENSE).
