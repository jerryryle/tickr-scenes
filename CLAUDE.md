# tickr-scenes

## Publishing

This repo is always the source of truth for its scenes. When publishing, overwrite the published
scene with the version built here: don't check whether the published scene has changed, and don't
diff it against the source or carry editor changes back into `src/`.

`scene_publish` still needs the current `document.sha256` as its `base`. Pull into
`scenes/<scene>/build/scene/` just for that, then run `make <scene>` (which regenerates `scene.ts` from `src/`),
build, make the thumbnail, and publish.

A scene whose build packs assets of its own (such as Long Day's `world_<hash>`, in
`scenes/long-day/build/world/`) needs each uploaded with `asset_add`, under its file name, before
its source is published or sent as a draft. The source reads the asset by that name, so without it
the scene fails to start. A packed asset is named after its contents, so a new one is added beside
the old one; adding it changes only the scene's draft. The packed assets are the files directly in
that folder other than TypeScript, as the build's `scene.json` lists them; Long Day's
`world-packed.ts`, `designs-packed.ts` and `maps/` beside them are not assets.

The same publish removes every packed asset the new build no longer uses. After adding the new
assets, remove with `asset_remove` each scene asset that the build's `scene.json` does not list,
and then publish once. Removing an asset changes only the draft, so an old asset stays on boards
until the next publish.

## Extra worktrees

Every git worktree gets its own `node_modules`, installed with `npm ci` at that worktree's root.
Never symlink `node_modules` from one worktree into another, not even for a throwaway checkout
used to render or test another commit.

The build reinstalls the dependencies whenever `package-lock.json` is newer than
`node_modules/.package-lock.json` (`scripts/deps.mk`). A fresh checkout writes `package-lock.json`
with the current time, so the first `make` in a new worktree always runs `npm ci`. Through a
symlink, `npm ci` empties the other worktree's `node_modules` and leaves that worktree unable to
build. If it happens anyway, run `npm ci` at the root of the worktree that lost its
`node_modules`.

## Visual changes

A visual change is made, rendered and shown, and then the work stops until the user says what is
next. The render covers the change itself and refreshes the whole set of views the user last
looked at, such as a sheet of every truck. A change to something that moves, such as a door, a
crew chore or a puff of smoke, is shown as a video of it moving (`make -C scenes/long-day stage`
makes one of a stop), and stills are added only where they help. The user often iterates on a look several times before
committing, so `make check-<scene>` runs only when they ask for it or the work moves to a commit.

## Look decisions need renders

No question that changes the picture goes to the user until every option has been rendered and
sent with it. A **look decision** is any choice whose answer changes what the board shows: cutting
or dimming lights, dropping or simplifying objects, swapping an effect for a cheaper one, or
changing a count, a distance or a resolution. The rule has no exceptions for small changes, for
speed work, or for an option judged too slight to notice. The user decides from what they see,
and a description is not something they can see.

A look decision is sent only with all four of these:

1. **Every option rendered**, the current look included, from the same seed, hour and camera,
   side by side in one image or video. Anything that moves is shown as a video.
2. **The moments where the options differ most**, found by diffing the options' frames over the
   whole render. If the diff finds no visible difference, the change is invisible: it is made and
   reported, and no question is asked. If the render holds too little of what the change affects
   (no traffic for a headlight change, no crowd for a crowd change), more visits are rendered until
   it does, and the report says which visits were rendered.
3. **Every frame looked at** before it is sent, so the renders show what the question claims.
4. **A plain account of each option**: what the viewer sees and what they lose, and its cost or
   saving on the board in milliseconds, measured and with the measurement named.

A question sent without all four is broken work, like a build that fails. It is withdrawn, and the
missing renders are made before it is asked again. When renders cannot be made, the report says why
and asks nothing about the look.

## Board performance

A scene's design, and above all a new world, material or effect, is checked against what a board can
draw: `docs/board-performance.md` holds the budgets (draw calls, triangles, attached objects,
programs, shadows, antialiasing, texture uploads) and what each WebGL and three.js construct costs
on the board. A frame's CPU and GPU time add up there, a draw call costs about 20 µs of CPU, and a
new program's first draw costs from about 1 ms for a short shader to about 270 ms for a long one.
`scripts/boardbench/` holds the tools that measured them, and its README says how to run them again
on a board.

## Correct, simple and fast enough is the bar

Designs, code and reviews all aim at the same three things: a scene that behaves correctly in the
conditions it actually meets, code no more complex than that behaviour needs, and no wildly
wasteful work. The behaviour asked for is itself open to question when a simpler one would serve.

- **Correct means correct in normal play.** Normal play is every seed, every city in Long Day's
  catalogue (`scenes/long-day/src/world.ts`), a whole day from first frame to last, and every
  value a `DEFINE` or a scene setting admits. A defect there is always in scope. The city
  generator now only drafts cities (`scenes/long-day/tools/draftcities.ts`), so a layout it could
  produce but no catalogue city has is outside normal play.
- **Rare failures outside the scene are not a goal.** A scene does not need to ride out the board
  or the tickr service misbehaving. A reviewer does not ask for handling of it, and machinery
  added only for it is complexity to remove.
- **Cheap handling of a rare case is welcome.** Handling one is fine when it stays inside the code
  path that already exists and adds no mechanism or new state: a guard on a value the code already
  has, or a safer order for two steps it already takes. A reviewer neither asks for such handling
  nor flags it for removal.
- **Complexity is a cost the finding must pay for.** A fix that adds a mechanism, new state or a
  new way to fail has to prevent a defect that is likely or visible. Weigh a trigger by how often
  real seeds produce it, never by whether it can happen at all.
- **Inefficient means wildly inefficient.** In scope is work that is wasteful by an order of
  magnitude or that grows with data it does not need: scanning every object in the city each frame
  to answer for one, rebuilding geometry or materials every frame that could be built once, or
  unbounded growth over a long day. A constant-factor saving nobody would see in the frame rate is
  below the bar.
- **A simpler design is worth a small change to the requirement.** When a requirement drives much
  of the complexity and a nearby one would serve the same purpose with far less, say so: before
  building it, and in a review of existing code, as an entry in the improvements list. Name the
  requirement to change, the complexity it removes and what the user gives up. This is pushback,
  never a unilateral change. The user decides, and the work follows the requirement they choose.
- **Security and privacy sit outside this bar.** A leaked secret or mishandled credential is
  surfaced however unlikely its trigger.
- **What falls below the bar is left out.** A reviewer does not report it, not even as accepted,
  and a design adds no machinery for it.

## Writing style

Applies to everything written in this repo: READMEs, code comments, commit messages, and chat.

Write clear, normal prose in complete, flowing sentences. The rules below name the specific habits
that make writing read as machine-generated. Every one of them is about *how* a thing is said.
None of them licenses saying something different: if the only way to satisfy a rule is to drop a
fact, soften a claim, invent a detail, or blur a number, keep the fact and find another phrasing.

### Lead with the point, then descend

A unit of writing (a document, a section, a paragraph) opens by stating its point, and everything
below it supports that point. A reader who stops at any depth still holds the most important
things read so far.

- A paragraph's first sentence is its claim. Do not open with the mechanism, the history, or the
  argument and leave the claim for the middle. A heading labels; it does not assert.
- The plain version comes before the precise one. State the idea in one plain sentence, then give
  the exact version with its qualifiers.
- Keep altitudes apart. What the code does, why it is so, and what happens at the edges each get
  their own paragraph or list instead of being braided into one.
- One idea per bullet. A bullet that runs ten lines across five topics is a section that lost its
  headings.
- Facts of one kind share one home. Tunables and odds (such as `layouts` in `src/styles.ts`) live
  in one place, and prose points there instead of restating each number.
- A summary orients; it does not compress. Name the two or three ideas everything else hangs off
  and say where the detail lives.
- The opening claim is intelligible before its support arrives. An epigram satisfies point-first
  grammatically and fails it in substance.

### State the mechanism, then the motive

Describe what the code does first, affirmatively, in the indicative. The failure a design
prevents, or the flaw in a rejected alternative, gets at most one sentence after the rule, never a
narrated disaster scenario and never instead of the rule. Never state current behaviour only as
the negation of a failed alternative: say what it does, then (if it earns the space) why the
alternative lost.

### Say less

- Say it once. Delete any sentence that restates the one before it with different words, a vivid
  image, or a number attached.
- Say it once across files and sections too. A mechanism is described in full in exactly one
  place; every other mention is one clause plus a pointer to that place.
- A README states what the code does and why, not the code itself. If deleting a sentence would
  change no reader's understanding of the design, it is a code comment at the enforcement site.
- Report the result. Add reasoning only where it changes what the reader does next, or where they
  asked for it. Do not narrate the decisions taken along the way.
- In a reply, lead with the answer or the table. Do not restate the question or re-narrate what
  the reader said. Rationale they asked for is not filler: keep it, in flowing sentences.
- Stop when the content stops. No closing summary, no "in conclusion", no forward-looking closer.
- Cut manufactured balance. A drawback goes in because it is real, not as ballast.

### Terms and names

- Define a term at its first use, including a verb promoted to a noun of art.
- One name per thing, one thing per name, document-wide.
- A term with an established technical meaning keeps that meaning; a neighbouring concept gets its
  own name.
- Disarm collisions with language and framework terms at first use (a three.js `Scene` versus a
  tickr scene, for example).
- Name a condition by its standard, searchable term.
- Introduce the cast before the role names. A document about how components interact enumerates
  them once before any section leans on their names.

### Limits and numbers

- A limit is a number or a pointer to where the number is defined. "A far smaller ceiling" is a
  comparison, not a value.
- Quote a value only where the argument uses it, and cite the file for the rest.

### Sentence shapes to avoid

- Negative parallelism: "not just X, but Y", "it isn't X, it's Y", "X rather than Y". "X, never Y"
  is the same shape. State the claim on its own; a real, surprising contrast may stay, but not as
  a recurring template.
- Rule of three: three adjectives or three parallel clauses where one or two carry the meaning.
- Participial tails: ", ensuring the cache stays warm", ", making it easier to extend". Cut it, or
  give it a subject and a full stop.
- Verb inflation in place of "is" and "has": "serves as", "acts as", "represents", "boasts",
  "features", "leverages", "utilizes". Prefer an active, concrete verb where one exists.
- Elegant variation: renaming the same thing on each mention. Repeat the term.
- The em-dash splice. Write two sentences.
- The clipped sentence for emphasis: "That's it."
- The suspended spine. Keep a sentence's completion next to the claim it completes; an
  interruption between subject and verb longer than a few words becomes its own sentence.
- The enumeration in the spine. State the class in the sentence and give the members their own
  sentence.
- Stacked subordination: one colon, one em-dash pair, or one parenthetical per sentence, and a
  parenthetical never contains another delimiter.
- The unanchored anaphor. "It", "that" and "this" must resolve to the nearest noun without
  competition, and never across a paragraph break. When the antecedent is a whole clause, repeat
  the noun.
- Fragments. Every sentence has a subject and a finite verb, including comment lines, list items,
  table cells and commit-message bullets. Brevity never buys the verb.

### Words that give it away

Strike on sight, in any inflection: crucial, pivotal, vital, essential, key (as an adjective),
significant, comprehensive, robust, seamless, powerful, rich, vibrant, intricate, meticulous,
nuanced, profound, enduring, groundbreaking, renowned, delve, underscore, showcase, foster,
garner, bolster, enhance, ensure, enable, leverage, utilize, align with, resonate with, landscape,
tapestry, ecosystem, realm, journey, testament, cornerstone, backbone, deep dive, valuable
insights, best-in-class.

Also strike the announcement of significance ("the important part", "worth noting", "notably",
"importantly", "here's the thing", "plays a critical role in") and connective throat-clearing
("Additionally", "Moreover", "Furthermore", "That said", "At its core", "Ultimately").

### Claims

- No vague attribution ("experts argue", "best practice suggests"). Cite the thing: a file and
  line, a test, a commit, a render you made. If there is nothing to cite, say it is your judgement
  or drop the claim.
- No hedge-then-assert.
- No borrowed authority in a recommendation. "We should X because Y" beats "X is the standard
  approach".
- No coined shorthand for a convention ("the usual way"). State the convention's content or name
  the sibling that already follows it.
- A sentence survives the deletion of its cross-references. State the claim in words, then cite.
- Every "so" and "therefore" is checkable from what the page has already said.
- A recorded decision opens with why the winner wins and the constraint that forced the choice,
  and only then walks the rejected alternatives.

### Formatting

- Number every list in chat, reports and reviews, including nested ones, so the user can refer to
  an item by its number ("#3", "2.1"). Never use an unordered list there. A tickable entry puts
  its number in a heading (`### 3. [ ] …`), since `1. [ ] …` renders without its number.
- Sentence case for headings.
- Bold marks a term where it is defined. It is not emphasis to sprinkle through a paragraph.
- Prose by default. A bulleted list is for items that are genuinely parallel and genuinely a set.
- Straight quotes and apostrophes. No emoji as structure, no horizontal rule before a heading, no
  decorative glyphs mid-sentence.
- Nothing normative lives only in a skippable container such as a blockquote or parenthetical
  aside; it also appears as a sentence in the prose.
- A cross-reference quotes its target heading verbatim. A bare "(below)" names its target section
  instead.

### Editing someone else's words

When you revise existing text, meaning is fixed and only wording moves. Do not drop a qualifier
that was doing work, do not turn a hedged claim into a flat one or the reverse, do not round or
restate a number, and do not merge two claims into one that covers less than both. When a
sentence is graceless because the underlying fact is awkward, leave it graceless and say so.
