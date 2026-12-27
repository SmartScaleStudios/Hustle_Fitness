# Hustle Fitness v0.12.11 — Exercise database audit and release report

## Audit summary

| Measure | Count |
|---|---:|
| Original imported source records | 887 |
| Original active, structurally complete candidates | 872 |
| Recommended removals from the active library | 13 |
| Retained active library candidates | **859** |
| Previously incomplete records still excluded | 15 |
| Strict expert-verified records | 0 |

The 13 records are retired from the active searchable library, not physically deleted. All 887 source rows, IDs, descriptions/instructions, classifications, and provenance remain in `data/exercises.json`. This avoids invalidating existing local references in custom routines or historical data.

## Removed from active library and reasons

| Retired exercise | Consolidated into | Reason |
|---|---|---|
| Wide-Grip Barbell Bench Press | Barbell Bench Press | Same flat barbell bench-press pattern and equipment; the only catalog distinction is a wider hand position. Standard grip remains available as the canonical exercise. |
| Wide-Grip Decline Barbell Bench Press | Decline Barbell Bench Press | Same decline barbell bench-press pattern and equipment; the distinction is grip width only. |
| Incline Dumbbell Bench With Palms Facing In | Hammer Grip Incline DB Bench Press | The two records have identical step-by-step instructions, equipment, primary muscle classification, and movement pattern; they are naming duplicates for the same neutral/hammer-grip incline dumbbell press. |
| Incline Dumbbell Flyes - With A Twist | Incline Dumbbell Flyes | The records have the same instruction sequence, including wrist rotation, equipment, and movement pattern. The "with a twist" title does not identify a distinct exercise in the supplied instructions. |
| Seated Flat Bench Leg Pull-In | Seated Leg Tucks | The two records have identical instructions, equipment, and primary muscle classification; this is a naming duplicate for the same seated bodyweight leg-tuck movement. |
| Wide-Grip Standing Barbell Curl | Barbell Curl | Same standing barbell curl with the same supinated grip and elbow path; only hand spacing differs. |
| Close-Grip Standing Barbell Curl | Barbell Curl | Same standing barbell curl and equipment; only hand spacing differs. Other materially different curl implements and orientations remain in the library. |
| Close-Grip EZ Bar Curl | EZ-Bar Curl | Same EZ-bar curl pattern, equipment, grip orientation, and elbow path; the distinction is selection of the inner rather than outer handle. |
| Stairmaster | Step Mill | Both records describe the same step-climbing machine/cardio modality. Step Mill is retained as the generic exercise name; the StairMaster brand-style label is not a distinct movement. |
| Incline Push-Up Medium | Incline Push-Up | Same elevated-surface push-up pattern; medium/shoulder-width hand placement is an execution cue rather than a separate movement. Close-grip and reverse-grip incline variations remain. |
| Incline Push-Up Wide | Incline Push-Up | Same elevated-surface push-up pattern; the only distinction is wider hand spacing. Close-grip and reverse-grip incline variations remain. |
| Push-Up Wide | Pushups | Same floor push-up movement and bodyweight equipment; the only distinction is wide hand spacing. The close-triceps push-up remains separately available. |
| Pushups (Close and Wide Hand Positions) | Pushups; Push-Ups - Close Triceps Position | This single record combines two hand-position variants in one entry instead of describing one distinct exercise. Both standard and close-triceps push-ups already have dedicated records, so the combined entry is redundant and ambiguous. |

## Standardized names (not removed)

| Original title | Standard title | Treatment |
|---|---|---|
| Barbell Bench Press - Medium Grip | Barbell Bench Press | Same stable source ID; original title preserved in `source.originalName`. |
| Barbell Incline Bench Press - Medium Grip | Barbell Incline Bench Press | Same stable source ID; original title preserved in `source.originalName`. |

## Manual review candidates retained in the active library

These entries were intentionally not removed. Their apparent overlap, ambiguous naming, metadata mismatch, or potentially meaningful setup/mechanics warrants a qualified review before any additional consolidation.

1. **Barbell Guillotine Bench Press / Neck Press.** Overlapping press path and target area; verify bench angle, range, and setup before deciding whether both are distinct.
2. **Barbell Squat / Barbell Full Squat.** Potentially overlapping squat descriptions; retain both until depth and execution criteria are checked.
3. **Close-Grip Front Lat Pulldown / V-Bar Pulldown.** Both are close/neutral cable pulldowns, but handle orientation and elbow path may differ.
4. **Full Range-Of-Motion Lat Pulldown / Wide-Grip Lat Pulldown.** The full-range title may describe a coaching cue rather than a distinct exercise; inspect the full instructions before any consolidation.
5. **Bent Over Two-Dumbbell Row / Bent Over Two-Dumbbell Row With Palms In.** Neutral hand orientation may change elbow path, comfort, and emphasis; retain pending a technical comparison.
6. **One-Arm Kettlebell Military Press To The Side / One-Arm Kettlebell Para Press.** Related kettlebell press patterns with unclear source naming; require coaching review to determine whether the trajectories differ.
7. **Band Good Morning / Band Good Morning (Pull Through).** The pull-through label may indicate a different hinge setup and resistance line; retain until setup is confirmed.
8. **Standing Inner-Biceps Curl / Seated Dumbbell Inner Biceps Curl.** The naming and posture differ, but the intended movement and implement should be confirmed.
9. **Barbell Curls Lying Against An Incline / Lying High Bench Barbell Curl.** Potentially overlapping high-bench/incline barbell curl variants; review bench angle and arm position.
10. **Bodyweight Flyes.** The exercise name conflicts with its source equipment classification (EZ curl bar); verify the intended setup and correct metadata.
11. **Bottoms Up.** The name is too generic to identify the movement or equipment reliably; preserve pending source clarification.
12. **Cable Judo Flip.** Unusual movement name and complex technique; preserve pending confirmation of the intended exercise and coaching instructions.
13. **Weighted Squat.** Generic label and broad equipment classification make it difficult to distinguish from specific loaded squat variations; retain pending metadata clarification.
14. **Rocky Pull-Ups/Pulldowns.** Combined naming suggests multiple movement modes in one catalog entry; clarify whether it describes a unique sequence.
15. **Car Drivers.** Specialized movement with unclear implement/setup; retain rather than removing it for being uncommon.
16. **Calf-Machine Shoulder Shrug.** Unusual apparatus/setup pairing; verify that the intended shoulder-shrug variation is accurately named.
17. **Wide Stance Stiff Legs.** Unclear exercise naming; verify intended stance and hinge/squat mechanics.
18. **One Arm Pronated Dumbbell Triceps Extension / One Arm Supinated Dumbbell Triceps Extension.** Forearm orientation may materially change comfort and loading; preserve both until an expert confirms whether the distinction is meaningful.
19. **Dumbbell Bench Press with Neutral Grip.** Retain as a potentially useful shoulder-friendly grip variation; confirm that its instructions make the distinction clear.
20. **Incline Push-Up Reverse Grip.** Reverse hand orientation is more than a width-only change; retain pending confirmation of a safe, well-defined setup.
21. **Close-Grip EZ-Bar Curl with Band.** The band changes the resistance profile, so this should not be merged with a standard EZ-bar curl without review.
22. **Chest Push (single response) / Chest Push (multiple response).** Single versus repeated throws may represent power versus power-endurance work; keep both until training intent is verified.
23. **Calf Press / Calf Press On The Leg Press Machine.** The names suggest potentially different machine setups; preserve both until apparatus and foot-placement requirements are compared.
24. **Stiff-Legged Barbell Deadlift / Romanian Deadlift.** Closely related hip hinges, but knee angle, starting position, and range can provide meaningful distinction; preserve pending review.
25. **Wide-Grip Pulldown Behind The Neck / Wide-Grip Lat Pulldown.** Behind-neck and front-to-chest pulldowns use different shoulder positions and end ranges. Preserve both; have a qualified coach review suitability and instructions.
26. **Wide-Grip Rear Pull-Up / Pullups.** The behind-neck endpoint differs from the standard chest-directed pull-up. Preserve pending technical review rather than collapsing distinct ranges.
27. **Rope Crunch / Cable Crunch.** Both use a kneeling rope cable crunch, but instructions differ in spinal/hip cues and mention rotational options; retain until confirmed whether one is a duplicate or an oblique variation.
28. **Triceps Pushdown - V-Bar Attachment / Triceps Pushdown.** The V-bar may provide a different hand orientation and wrist comfort than a straight/angled bar; retain pending review.
29. **Palms-Down Dumbbell Wrist Curl Over A Bench / Seated Dumbbell Palms-Down Wrist Curl.** Same loading direction and implement, but forearm support arrangement differs; confirm whether the setup difference warrants a separate entry.
30. **Palms-Up Dumbbell Wrist Curl Over A Bench / Seated Dumbbell Palms-Up Wrist Curl.** Same loading direction and implement, but forearm support arrangement differs; confirm whether the setup difference warrants a separate entry.
31. **Palms-Down Wrist Curl Over A Bench / Seated Palms-Down Barbell Wrist Curl.** Same barbell wrist-extension direction, with a different forearm-support setup; retain pending review.
32. **Palms-Up Barbell Wrist Curl Over A Bench / Seated Palm-Up Barbell Wrist Curl.** Same barbell wrist-flexion direction, with a different forearm-support setup; retain pending review.
33. **3/4 Sit-Up / Sit-Up.** The partial-lowering technique changes time under tension and range of motion; keep as a possible execution/difficulty variant rather than deleting it as a duplicate.

## User principles checked

- Barbell, dumbbell, and Smith machine bench press remain separate active exercises.
- Minor grip-only records are consolidated only where the underlying movement and instructions support a high-confidence same-exercise decision.
- Isolation, machine, rehabilitation, beginner-friendly, cardio, powerlifting, Olympic-lifting, unilateral, and meaningful range/difficulty variants are not removed based solely on popularity or shared muscle groups.

## Technical implementation

- No app component, chart, workout storage, workout history, or localStorage schema was changed.
- The existing exercise-library adapter already displays only `source_complete_candidate` records; retired entries are marked `retired_redundant` and carry canonical target links.
- The master JSON keeps all source rows, source IDs, descriptions, instructions, and metadata. Two standard barbell bench names were updated; their original titles are retained in `source.originalName`.
- `data/exercise-cleanup-audit.json` is the machine-readable audit. `data/catalog-inventory.json` and `data/validation-latest.json` distinguish active, retired, and incomplete records.

## Verification

Executed successfully:

- `npm run validate:exercises` — passed: 887 source records, 872 original complete candidates, 859 active candidates, 13 retired records, 15 incomplete records, zero duplicate IDs, zero duplicate normalized names, and zero broken retirement links.
- `npm run build` — passed; the production `dist/` was rebuilt with the cleaned catalog and audit data.
- `npm test` — passed the complete regression suite, including performance history, data integrity/recovery, exercise-add, custom workout builder, release metadata, exercise formatting, prior batch regressions, development-server security, both line-chart systems, relative-date range behavior, How To instructions/tabs, workout/session notes, and the new exercise-cleanup tests.
- The new catalog test invokes the actual `loadExerciseLibrary` adapter with the updated dataset and confirms that exactly 859 entries appear, retired IDs are excluded, canonical replacements remain available, and equipment/machine/isolation/rehabilitation/range options remain present.

A manual browser or physical-device walkthrough was not performed. The change is limited to catalog data, validation/reporting, documentation, and release metadata; the actual library adapter is covered by the automated integration test. No app screen or workout interaction code was changed.
