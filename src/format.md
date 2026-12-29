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
