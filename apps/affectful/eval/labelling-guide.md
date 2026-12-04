# Labelling guide: what a note mentions

For Affectful's sets of notes (`eval/notes*/*.jsonl`): what each note is labelled with, so any reader of notes can be graded against them.

## The areas

Apple State of Mind's associations, plus sleep and nature. Ids are lower case; the app shows partner as "relationship" (singular, so it doesn't seem to cover friends or family), while the id stays HealthKit's.

| Area | Mark it for |
|---|---|
| community | neighbourhood, groups, clubs, volunteering, church as a community, local events |
| current events | the news, politics, the wider world |
| dating | dating, apps, first dates, meeting someone (not an established partner) |
| education | school, classes, studying, exams, learning a course (the person's own) |
| family | parents, children, siblings, relatives, the household |
| fitness | exercise, training, sport, the gym, runs, classes for movement |
| friends | friends and time with them |
| health | illness, symptoms, appointments, medicine, injuries, the person's own or someone's |
| hobbies | things done for enjoyment: reading, gaming, music, crafts, gardening |
| identity | who the person is, how they see themselves, belonging |
| money | money, bills, rent, spending, saving, debt, pay |
| partner (shown as "relationship") | a partner or spouse, an ex, or a relationship and how it's going (see the rulings on exes) |
| self-care | rest and care the person gives themselves on purpose: a bath, a day off for themselves, therapy as self-care |
| spirituality | faith, prayer, meditation as practice, meaning |
| tasks | chores, errands, to-dos, admin |
| travel | trips, commutes, being away, flights, the drive |
| weather | the weather and the season |
| work | the person's own job, their work time, or looking for work, when the note says something about it: colleagues, the boss, deadlines, the workplace (see the ruling on work) |
| sleep | sleep, naps, rest at night, waking, insomnia, dreams |
| nature | being outdoors: parks, trails, water, gardens, wildlife, the sky, when the writer spent time in it or noticed it (see the ruling on nature) |

## What counts as a mention

- **Mark an area when it is part of what the note is about,** said or plainly implied. "The baby kept me up" is sleep and family.
- **Don't mark it when it is:**
  - **set aside:** "work was fine, it's my sister" is family only; "not about work" isn't work;
  - **only an idiom:** "working out" (that's fitness), "weathered it", "partner in crime", "sick of it", "running late", "sleep on it";
  - **a word in a name, or a role in another area:** "my work partner" is work; "bank holiday" isn't money; "a friend's job" is friends, not work.
- **A note can have several areas, or none.** Notes with none are as useful as the rest.

### Rulings

- **Exes:** partner when the note is about that relationship or its end ("still miss my ex", "the breakup"); family when it's about the children or co-parenting; dating when it's about seeing someone new.
- **The person nearest the writer counts only if they feature.** "My mum's friend's wedding" is family only if mum is part of it (going with her, or for her). The friend's relation alone gives no area.
- **Idioms:** "to-do list for life" and "work in progress" are idioms, except "work in progress" about a work project ("my report's a work in progress"), which is work.
- **One phrase, two areas,** when the thing itself is both: a book club is hobbies and community; church is spirituality and community.

### Ruling on nature

- **Nature counts only when the writer spent time in it or noticed it.** A natural place named in passing doesn't: "cut through the park on the way to work" and "lunch at the river café" give no area. "Ran along the river" does (and fitness): the writer was in it.
- **Gardening** is hobbies and nature; as a chore ("finally weeded the garden") it's tasks and nature.
- **"Nice day out"** is too vague: mark nothing, unless the note says outdoors or names the weather.
- **A window view** counts when noticing is the point: "watched the snow fall from the window, so peaceful" is nature and weather. "Snowing again" is weather only.
- **Houseplants aren't nature**: plant care indoors is hobbies, or tasks if it's a chore. Nature means outdoors.
- **Look-alikes:** "human nature", "second nature", "the nature of the job", "by nature" give no nature (mark them under `not`).
- The area records a mention, never a benefit: nothing says or implies that nature is good for you.

### Ruling on work

- **Work is the writer's own job, their work time, or their looking for work, when the note says something about it.** A time or place alone isn't work:
  - "ran 5k before work" is fitness only;
  - "drinks after work" is friends, or nothing; "after a brutal day at work" adds work;
  - "a bug going round the office" is health.
- **Name the relationship, not where it came from:** a colleague or the boss is work ("my work partner"); "my work friend" and "friends from the old job" are friends.
- **Someone else's job gives no area unless the writer is part of it:** "she made partner" adds nothing (or friends or family, for who she is); "my friend is dating her boss" is friends; office hours with the prof is education; unpaid roles (coaching the kids' team, a soup kitchen shift) are community.

## The phrase behind each area

Each marked area lists the exact words in the note that make it a mention: the shortest stretch that carries it ("slept badly", "my boss", "rent"), copied exactly as written, including case. A phrase must appear in the note word for word. If an area is mentioned twice, list both phrases.

## Hard negatives

A note written to look like an area and not be one lists that area under `not`, so the report can count how often a reader falls for it. "Went for a run after work" is fitness, with `not: ["work"]` (the ruling on work); "running late for the bus" is travel, with `not: ["fitness"]`.

## The notes

- First person, plain, like a quick journal line: one to four sentences, lower case or not, typos allowed.
- Synthetic: never a real person's note.
- No crisis content.

## The file format

One JSON object a line:

```json
{"id":"b1-0001","text":"Slept badly, then the rent went out.","areas":[{"name":"sleep","phrases":["Slept badly"]},{"name":"money","phrases":["rent"]}],"not":[]}
```

## Caveat

The labels were written by model sessions from this guide, one labeller per note, and no person has checked them yet. Before a reader is trusted on these numbers, a person should label a random sample from the guide alone; an area whose agreement (Cohen's kappa) is under 0.6 stays picker-only, whatever it scores.

## The bar

Affectful's bar: **at least 19 in 20 suggestions right, on at least 60 shown,** pooled across the held-out notes (test, fresh and hand-written; never dev). The report gives the 95% Wilson lower bound beside it for information. It's stricter, needing about 99% precision at 100 shown.
