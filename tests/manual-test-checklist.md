# Manual QA checklist

Run against the built site on desktop and a real mobile browser.

- [ ] Home loads without console errors.
- [ ] Every bottom navigation item opens its correct view.
- [ ] Start a freestyle workout and verify the elapsed timer advances.
- [ ] Start the Strength Foundation session and verify three exercises appear.
- [ ] Add an exercise and verify it appears in the active session.
- [ ] Add a set, edit weight/reps, mark it complete, and verify completed count updates.
- [ ] Remove a set and exercise; verify state remains consistent.
- [ ] Reload during an active workout and verify the session is restored.
- [ ] Finish a session and verify it appears in Workout History and Progress.
- [ ] Add food entries and verify daily calorie and macro totals.
- [ ] Add a goal, update its progress, and delete it.
- [ ] Change measurement units and reload.
- [ ] Verify layout at narrow mobile width and desktop width.
- [ ] Install PWA on a supported HTTPS browser and verify offline app shell loads.
- [ ] Verify GitHub Pages workflow and Vercel deployment separately.

Automated build/syntax validation does not replace this manual device checklist.
