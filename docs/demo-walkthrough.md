# A focused product demonstration

1. Start the planner with the editable example people. Show their local working hours, choose a duration and compare the suggested local times with explicit UTC offsets.
2. Block a participant’s unavailable interval over a suggested meeting. Show that overlapping starts disappear and boundary-adjacent starts can remain valid.
3. Add a person in another zone, adjust working days or hours, and inspect the new overlap. Explain the transparent mid-shift ranking and the earliest-first alternative.
4. Refresh to show local recovery. Export the workspace, then attempt an invalid import and confirm the valid workspace remains. Explain revision checks between tabs and the limits of browser-local persistence.
5. Download an actual calendar file. Show its UTC DTSTART/DTEND and the absence of any invitation-sending integration.
6. Run the tests. Explain the spring-forward gap, fall-back ambiguity, fractional offsets and UTF-8 folding checks. Distinguish tested date/time behavior from a claim of universal calendar interoperability.

The application is a single-device planning tool, not a shared booking service. Its public demo should use example data when demonstrating exports or screenshots.
