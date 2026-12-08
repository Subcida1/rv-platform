# OriginRV work order — rebuild `tools/watts-to-amps.html`

Paste the block below as the opening message of a new conversation. It is self-contained: the new
conversation has no memory of the one that produced it.

---

## THE PROMPT (copy from here)

Continue OriginRV tool work. The last job rebuilt the fuel cost calculator; this one takes the same
treatment to **`tools/watts-to-amps.html`** and its engine `assets/js/wattsamps.js`.

Repo `/home/user/Documents/OriginRV/rv-platform`, branch `main`, live on GitHub Pages at originrv.com. Read the
`originrv-site-ops` skill before touching anything, and its `references/tool-pages.md`.

### Start with the offload gate, not with code

Load `work-offload-router` first. This is a design job (the whole subject of the audit below is what the
tool should be for), so it is a hand-UP to Claude desktop, and it also needs a web pass to read the ten
comparison tools. Dispatch BEFORE designing. Do not build a fix off your own reasoning and collect the
reply afterwards.

Measure the surfaces fresh at the moment of use (`offload_status`, `python3 tools/lane-quota.py`,
`python3 tools/claude-quota.py`). Never quote a usage number from an earlier read.

### T's complaint, in his words

> "at present it seems a bit, random? with all the check boxes for various appliances. We should stick
> to the subject."

He is right, and the reason is specific. Read the state below and you will see it.

### What the page is now

**The H1 promises a converter. The page is mostly a load budget.**

- H1: "Watts to amps, and what your hookup can run"
- The engine header says its ONE job is "convert watts and amps either way at the voltage the reader
  picks, and show whether the appliances they check fit inside the campsite service they picked." That is
  TWO jobs, and they are different questions asked by different people at different moments.
- The page's own sections are `Convert either way`, `Your campsite service`, `The one formula, and the
  two numbers people mix up`, `Starting surge, the hidden number`, `Where to go next`.

**Inputs, as built:**

| # | Control | Notes |
|---|---|---|
| 1 | `e-volts` select | 120 V default (`selected`), 240 V, 12 V |
| 2 | `e-watts` text | "Watts, if you know it" |
| 3 | `e-amps` text | "Amps, if you know it instead" |
| 4 | `e-service` select | 15 / 20 / **30 default (`selected`)** / 50 amp |
| 5 | `e-appliances` | **12 checkboxes**, rendered by JS from an `APPLIANCES` array |

**The 12 checkboxes** (label, running W, start W) — this is the part T calls random:

13,500 BTU air conditioner (1250/2500), 15,000 BTU air conditioner (1500/3000), Microwave (1200/0),
Coffee maker (1200/0), Electric water heater 6 gal (1400/0), Space heater (1500/0), Hair dryer
(1500/0), Converter charging batteries (1000/0), RV refrigerator on electric (500/1000), Television
(100/0), Toaster (1100/0), Induction cooktop one burner (1500/0).

They are sorted by nothing a reader can see. Three of them are 1200 and two are 1500, so the column
reads as arbitrary. There is no grouping (kitchen, climate, personal, charging). There is no way to
enter an appliance that is not on the list, and the list is the sum total of what the tool can add up.
The word "waste-grid" and the class `waste-box` are reused from another tool, which is a tell that this
panel was borrowed rather than designed.

### The specific defects to put in front of the designer

1. **Two tools in one frame.** A conversion (watts <-> amps at a voltage) needs one number and no
   service. The load budget needs a service, a set of appliances and a surge rule. Bundling them means
   the conversion answer is buried under a checkbox wall, and the budget answer is unreachable for
   someone who only wanted 12.5 A at 120 V. **This is the "random" feeling.** Rule on whether they
   split into two URLs, two tabs on one page, or stay together with the conversion genuinely first.
2. **The appliance list is arbitrary because nothing orders it.** No grouping, no sort the reader can
   see, no way to add a missing appliance, and a hardcoded 12 rows in the ENGINE rather than data. Any
   fix has to decide what the list is FOR (a quick common case? a complete budget?) and then order it to
   serve that.
3. **Contradiction inside one row.** The engine comment says the A/C start is "2x running per Ask The RV
   Engineer" and the page prose says "two to three times their running watts". The 13,500 BTU row uses
   2,500 (2x) and the prose says 2,500 "or more" (up to 3x). Same fact, two numbers, neither is the
   other's source. **The page and the engine must agree, and the cited source must actually say it.**
4. **`e-volts` silently defaults to 120 and `e-service` to 30**, both via `selected`, which is the exact
   defect the fuel tool just had removed: a default that changes the answer. Decide if either is
   legitimately a default (a 30-amp RV service might be the true most-common case) or whether it must
   open empty like the fuel tool's type select does.
5. **The two text inputs are not exclusive.** Type 1500 in watts and 12.5 in amps and the engine uses
   WATTS (`if (watts !== null && watts > 0)` wins), silently ignoring the amps field the reader also
   filled. Nothing says which wins. The fuel tool fixed exactly this class by making the reader's own
   figure win AND saying so out loud.
6. **12 V is offered but the maths is wrong for it.** The conversion is linear and fine, but a 12 V
   DC appliance and a 120 V AC appliance are different worlds, and the shore-power budget below it is
   meaningless at 12 V. Check what happens to the budget panel when 12 V is chosen; if it is nonsense it
   is a defect.
7. **Checkbox state is not remembered and the page reloads empty**, while the fuel tool now remembers
   the reader's own facts. Consistency question: the appliances ARE your own facts.
8. **`sumChecked` sums `max(startW, runningW)` per appliance with no diversity factor.** Real RV
   practice is that not everything surges at once. The engine's own `startSum` is the naive sum, and its
   verdict text then tells the reader to stagger starts to cover a number it just invented. Rule on
   whether that is honest or whether the surge claim has to be narrowed to the largest single surge.
9. **Class reuse.** `waste-grid` / `waste-box` are another tool's names. If the layout survives, the
   classes should be the tool's own or a shared, honestly-named component.
10. **`reviewed` line says Nov 28, 2026** — stale if the page changes.

### What already exists that the rebuild must respect

- **The tool-page honesty rules** in `originrv-site-ops/references/tool-pages.md`: an estimate panel under
  the calculator and ABOVE the FAQ and sources; no claim the arithmetic cannot support; every number
  source-named with a link that returns 200; a refusal named on the page rather than left unexplained.
- **The four new engine rules** the fuel tool now follows, which are the house style as of 2026-11-30:
  a range in gives a range out; no default that changes the answer; a figure the reader supplied is
  never replaced and the page says which one it used; only one row is ever called a budget and it is the
  top of the printed range.
- **The test harness pattern**: `scripts/test-fuel-cost.js` runs the page JS in a `vm` sandbox with a DOM
  stub and pins the RENDERED panel text, not just the arithmetic. Copy that shape. **One hard lesson from
  the last job: a DOM stub that cannot lose a child element cannot catch a bug that loses one.** Build
  the stub so it models the real DOM for whatever the new UI uses (if the star/required-mark pattern
  appears, the stub must be able to lose it).
- Gate: `bash scripts/ci.sh`, success is the literal last line `every check passed`. Takes 25 to 30 min,
  so run it in the background and do not sit on it. Assets are content-hash stamped; run
  `python3 scripts/stamp_assets.py` after touching any asset. A page that changes needs
  `python3 scripts/verify-content.py --verify tools/watts-to-amps.html --by "<note>"` or the content gate
  goes red.
- Commit and push are T's call. Never `git commit -a` / `git add -A`; this tree is shared with other
  sessions.

### The standing non-negotiables

- RVs, never "rigs". OriginRV, one word. No em dashes, no en dashes, no middots ANYWHERE, including HTML
  comments. Write about the RV, not about the page.
- T does not code. Plain language, no jargon without a one-line explanation.
- Pushback is the job. If a premise in this brief is wrong, say which and why.
- Verified proof only. Literal command output or it did not happen. UNVERIFIED beats a fake PASS.

### The deliverables, in this order

1. **A ruling from Claude desktop** on: what this tool is FOR (one job or two, and if two, how they are
   packaged); what happens to the 12 checkboxes; whether the service and voltage defaults survive; how
   the two text inputs resolve; whether the surge claim can be made honestly.
2. **The top 10 watts/amps and RV load-budget calculators you actually know of**, each with what it gets
   right, what it gets wrong, and whether the idea is worth stealing. Be blunt when a famous one is bad.
   Note honestly which of these are car or house tools rather than RV tools.
3. **The RV-only insight.** The fuel tool's was the fuel stop (a fill-up, not dollars per mile). What is
   the equivalent here: the question an RVer has that no house watts-to-amps calculator answers? Rank it
   against the honest fact that this page has almost no search demand either.
4. **The design in one piece**: field order, output rows, the exact copy voice, what the headline says in
   each case, what the page says when it refuses. Name which current controls and rows DIE.
5. **An ordered slice list**, each slice independently shippable and gate-green on its own, naming the
   files it touches and the test that proves it. Slice 1 must remove the worst live inconsistency.

Do not add features for their own sake. An earlier pass was told explicitly that every addition gets
copied across the other 14 tool pages, so a new control has to earn its place 15 times.

## (end of prompt)
