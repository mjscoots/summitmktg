# Roadmap

## December 24 signed-in app overhaul (batch 2, not published)
- [x] Team: Active Roster and Signed Contracts views, photo filter, photo banner
- [x] Sal's Team name sync; leaders rename their team from the Team header
- [x] Pre-Season Rewards screen from real progress
- [x] Home daily cockpit: next action, streak, top five
- [x] Training surfaces restyled; locks, gray-out and voice call logic unchanged
- [ ] Owner decision: let managers see who signed (needs a database change)

## December 24 signed-in app overhaul (batch 1)
- [x] Archive Doors mode, Log a sale and Knocking now
- [x] Phone tab bar redesign
- [x] Minimal loaders, cache defaults, tab preloading
- [x] Chat overhaul
- [x] Notifications overhaul

## December 24 surgical public frontend fixes (not published)
- [x] Update 2027 seat copy, login labels, hero contrast and Body Language note
- [x] Move recruiting paths higher and remove empty mobile gaps
- [x] Add accessible carousel arrows and clickable dots
- [x] Verify mobile layout, local tests, compilation and protected-file identity without live writes

## December 22 leaderboard, Jan 1 points, Day 1 Segway (draft only, not published)
- [x] One database change: everyone active on both boards, Jan 1 2027 AZ start, AZ time, earn-once rules, caller checks, Day 1 rookie standings
- [x] Dead points calls replaced on the video player, 1:1 prep, 1:1 scheduling and pitch review
- [x] Leaderboard is This Week and All Time only, with the start countdown and the Day 1 Segway banner
- [x] Points guide, Rewards hero and Home points card updated
- [ ] After Jan 1: confirm live that a second watch of the same video earns 0 (cannot be exercised before the start date)

## December 22 full audit (draft only, not published)
- [x] Measured live visitor speed, errors, database health and every signed-in screen's backend requests
- [x] Parts of one screen share one backend read (account, role, notification settings, bell, chat counts, streak, rank); reminder checks wait until the screen has loaded
- [ ] Owner: publish, so the live site gets this and the earlier faster-entry work
- [ ] Owner decision: database tidy-up (6 duplicate indexes, sign-in rule checks re-run per row on 431 rules); no slowdown at today's size, not changed

## December 22 one Manage item (draft only, not published)
- [x] Manage dropdown removed; one plain Manage row last in the sidebar, the More page and the phone menu, hidden from first-year reps
- [x] Leads, Interviews, Weekly 1-on-1 Forms and Forms & 1:1s out of every menu; the Leads page stays at its address
- [x] Manage page is the Interviews and Weekly 1-on-1s toggles plus Pitch practice history; old Forms addresses redirect and keep their toggle
- [x] Back targets and tests updated

## December 22 unified roles, required profile, optional paperwork, team activity (draft only, not published)
- [x] One Role choice (Manager / Veteran or Rookie) on Team, the admin user edit and invites; role and experience change together in the database
- [x] Managers can create Manager / Veteran invites; those sign-ups are approved managers at once
- [x] Name, phone and photo required for every non-owner, with no skip; paperwork has Skip for now everywhere
- [x] Team open to everyone with last active times; owner-only Contracts tab
- [ ] Owner: publish the updated invite sign-up step with the draft (it stops resetting approval for Manager / Veteran links)

## December 22 Rookie view for managers (draft only, not published)
- [x] Rookie view switch at the top of Learn Your Pitch for managers and up, off by default, kept for the browser session
- [x] On: map, fork, lessons, direct links and video checks locked as for a first-year rep; off: full access
- [x] Tests for manager, owner, rookie and returning rep; browser check as owner at phone width

## December 22 training access, manager part of Learn, faster entry
- [x] Only first-year reps are locked in Learn Your Pitch, Sales Manual and Videos; View all removed
- [x] Manager part of Learn behind one audience setting, enforced on its pages and courses
- [x] Entry checks start together at sign-in and are remembered for the session
- [x] Report content holes and video check results without changing content or the grader
- [ ] Owner decision: database rule so manager lessons cannot be read outside the app screens (needs a database change, not made)

## December 22 Project monitoring
- [x] Verify invite error handling and industry scope against current code and server definitions
- [x] Preserve rejected-password details and synchronize workspace changes before publishing local scope
- [x] Run five isolated regression tests, browser checks and compilation; resolve only the two selected findings

## December 20 lead-card intro call script
- [x] Copy the exact existing intro notes, script and follow-up into a local module
- [x] Add one shared script sheet and buttons to all four lead-card views
- [x] Verify TypeScript and Vite build without app interactions or data writes

## December 20 surgical Learn and phone fixes
- [x] Enforce chapter locks and direct-link gates regardless of role or View all (replaced Dec 22: only first-year reps are locked)
- [x] Make headers opaque and phone canvas/navigation safe areas solid
- [x] Polish Learn backgrounds, cards and primary buttons
- [x] Check mocked lock rules, build and protected files without data access

## December 19 interview process and practice
- [x] Add the exact guide and browser-only practice for every signed-in rep
- [x] Add entry points in Forms, Manage and Recruits without changing existing content
- [x] Check practice progression, role links and compilation without accounts, data writes or publishing

## December 19 loading and phone viewport
- [x] Replace the specified waiting screens with lightweight black/orange wordmark artwork
- [x] Extend every phone route to the viewport edges while preserving safe-area content clearance
- [x] Verify phone and desktop layout, reduced motion and build without signing in, data writes or publishing

## December 18 direct entry and manager connection
- [x] Remove the rookie approval wall and frontend approval writes while preserving rejection, first-path and paperwork gates
- [x] Update the sign-up subtitle and add the optional manager selection prompt
- [x] Add the admin-only Connect managers tab using the existing placement sheet
- [x] Verify the frontend diff, protected checksums and automatic build only; no app interaction or data changes

## December 18 sign-up and first path
- [x] Three-step first path: Peter's Intro, Sunblock Interview, Final Commitment, then Take me there
- [x] Home screen icon opens /start-app; Add to home screen button on the sign-up card
- [x] Email and password sign-up with Forgot your password kept
- [x] Code review, protected checksums and automatic build only; no app interaction or data changes

## December 17 overnight upgrade
- [x] Add seat-form keyboard and sticky-action polish, founder thumbnail dimensions, and chapter-check scrolling without changing data or copy

## December 17 mobile polish fixes
- [x] Rename chapter 1 to Intro and update its lock-line expectation
- [x] Keep To do filters and sort on one row, wrap chat and pitch text, and cue leaderboard scrolling
- [x] Clear More content above the phone bar with safe-area bottom padding
- [x] Review the frontend diff, protected checksums and automatic build only; no app interaction, tests or data changes

## December 16 round 2: parts grader model, view all, chapter-only record, leaderboard
- [x] Parts grader moved to the current Gemini Flash model
- [x] Parts are read only; chapters complete and unlock on the latest chapter video check of 75 or more
- [x] Owner and admin View all switch in Learn Your Pitch, in this browser tab only, writing nothing
- [x] Leaderboard: Sales this week grayed out and disabled, Recruiting tab hidden
- [x] Code review, type check and chapter rule test only; no app interaction, migration or data change

## December 16 chapter video check
- [x] One new table for chapter video check results, readable only, written only by the grader
- [x] Chapter video grader that sends the real video to the AI service with a 75 pass mark
- [x] Recorder row at the end of each chapter and the 75 rule for unlocking the next chapter
- [ ] One live grading test, waiting on the owner's request

## December 16 owner review: cut and clean
- [x] Calm Home to the welcome card, announcements, continue learning and to do list
- [x] Five identical phone tabs for every role; Events, Ask and Manage open from More
- [x] Learn locked look for everyone, Learn Your Pitch as seven chapters, video-only recording
- [x] Plain chat list and room header, Manage shows only The Blueprint, phone header chips hidden
- [x] Code review, type check and chapter rule test only; no app interaction or data changes

## December 16 frontend polish round 2
- [x] Update the requested waiting, Learn and driver copy and hide placeholder reward lines
- [x] Keep industry and Fiber actions in code without rendering them
- [x] Align desktop sidebar panel and main-column spacing in both sidebar states
- [x] Review only the code and protected files, without app interaction, tests or data changes

## December 16 frontend polish
- [x] Update requested public and training copy, accessible fields and recruiting defaults
- [x] Add checklist Back controls, Ask phone tabs and seven-tab phone sizing
- [x] Remove the duplicate desktop wordmark and defer the veteran video until playback
- [x] Review code and protected files only, with no app interaction, tests or data changes

## Public referral credit and scheduling
- [x] Preserve pillar and personal referral attribution through the rookie application save
- [x] Add a mobile-friendly Calendly embed with browser-only name and email prefill
- [x] Verify pure referral and prefill rules without submitting applications or creating rows
- [x] Document the handoff in docs/FINAL_REPORT.md and leave the app unpublished
- [ ] Shared-data security read scopes await the owner's choice; no database rules changed

## December 5 training rebuild and app cleanup
- [ ] Rebuild Learn around sequential AI-graded pitch practice, locked Sales Manual and Videos, and one-tap manual chapters
- [ ] Add the approved pitch practice tables, functions, private storage and grading endpoint without writing app data
- [ ] Add the manager and veteran Manage tab, Blueprint access and read-only downline pitch practice
- [ ] Hide pillar, pitch approval, workspace application and tree entry points while retaining their files, routes and account approval flow
- [ ] Verify protected files and run only the TypeScript check and production build

## Draft manager tools and training follow-up
- [x] Add Ask navigation, shell-owned Back controls and one device-only install step
- [x] Add manager downline tree using existing reads with honest missing-data states
- [x] Mount manager video tools with own-video edits and archive-only admin controls
- [x] Add Seats reset help and local sign-up-link text builder, retaining invite actions
- [x] Assign referral managers after successful approval without changing gates
- [x] Correct practice prompts, lesson rendering and completed mastery review
- [x] Review code and protected hashes only; no app interaction, data calls or publishing

## Public link previews and input polish
- [x] Update only requested head metadata and preserve the uploaded share image unchanged
- [x] Replace redirect-only sitemap entries with the existing start page
- [x] Add requested autofill attributes, inline tap padding and YouTube lazy loading without changing logic
- [x] Review file changes and protected hashes only, without running the app, tests or database calls

## Self sign-up with approval retained
- [x] Add public email-code sign-up and session-persistent referral metadata without changing invites or gates
- [x] Add personal sign-up copy buttons and admin approval attribution
- [x] Update only the requested pending-approval paragraph and review code/protected hashes on main without running the app or tests

## Rep access, paperwork and optional home onboarding
- [x] Update password links, signed-in root redirect and roster-invited approval handling
- [x] Add session-cached paperwork gate and acceptance page using existing tables only
- [x] Make profile setup optional, add one home-only welcome/setup/tour flow and owner settings
- [x] Expose reps' own attributed leads, replace portal leaderboard with shared resources and clean visible technical wording
- [x] Review code and verify protected cover hashes without tests, app interaction, SQL or publishing; automatic build passed
- [x] Add the owner-approved roster invite function and deployment setting without invoking it or setting its secret

## Exact manager interview checklists
- [x] Archive all three existing pages unchanged and retain manager-only legacy routes
- [x] Bundle the exact attachments and render all fields with memory-only answers, copy, clear and print
- [x] Review code, attachment identity and protected cover hashes without app interaction or backend changes; automatic build passed, Vitest is not configured so no conditional test was added or run

## November 30 public content pack
- [x] Replace non-cover public page copy and metadata while retaining held sections and existing actions
- [x] Keep industry and parent presentation static so shared content cannot restore removed claims
- [x] Update public page blurbs and review the diff only, without app or backend access or publishing

## Public chooser, contact actions and lane next steps
- [x] Add booking and Instagram actions beside Recruiting and industry Apply links without replacing existing actions
- [x] Route header Apply to a query-preserving rookie/veteran chooser; leave cover mobile Apply unchanged
- [x] Carry the chosen lane through success navigation and show sourced lane next steps
- [x] Review code only; no app interactions, backend calls or publishing

## Portal documents and device-only weekly 1:1s
- [x] Bundle four attachments unchanged, extend Markdown, add six document routes and training links
- [x] Add weekly hub, manager-gated pillar form, shared local autosave/copy/print/clear forms and 1:1s navigation
- [x] Verify static compilation, pure rule tests and attachment identity only; no preview interactions, data writes or publishing
- [ ] Shared-data security findings remain blocked by the owner's prohibition on database changes

## Public recruiting conversion + dormant Meta support
- [x] Add immediate Apply, role/parents links, existing Pest proof and mobile scroll action; preserve boot cover
- [x] Wire dormant public PageView, successful Lead and scheduling-click hooks with configuration example
- [x] Verify public journeys, no-ID silence, tests and unchanged signed-in behavior; do not deploy
- [x] Owner chose Leave unchanged for shared-data security findings; findings remain active, signed-in access unchanged

## Pass 229
- [x] Simplify Pest and Fiber presentation; change Life action to Apply without changing industry fetch/type
- [x] Verify both requested widths, application preselection and console; save report and three encoded images
- [x] Keep unpublished; unrelated shared-data security access remains blocked on owner decision

## Pass 228
- [x] Connect Learn more to the contact-first application without changing cover motion
- [x] Restrict captured-contact readers, updates, deletes and alerts to the owner
- [x] Gate the existing Recruiting list and show contact links, reached step, age and source
- [x] Verify the anonymous probe, admin/owner access and exact probe cleanup; record all measurements
- [x] Global rate_limits net-zero failed: existing limiter expired 4 older rows; reported without inventing replacements

## Pass 227
- [x] Replace statement progress with the real burst callback and reversible CSS entrance
- [x] Verify both viewports, timing samples, sweeps, reduced motion, keyboard navigation and layering
- [x] Save all measurements and seven base64 screenshots; keep unpublished
- [x] Pass 227 accepted by owner; timing observations documented, no older work queued
- [x] Owner chose Leave unchanged on November 10 for shared season results, pay references and badges; findings remain active

## Pass 226
- [x] Move the statement into the 200svh stage with the exact requested progress mapping
- [x] Remove the hairline, bridge, ridgeline and old statement gates; hide the scene in white
- [x] Measure both viewports and save all eight encoded screenshots and the full report
- [x] Pre-burst overlap resolved by Pass 227 callback-driven entrance
- [x] Strict 400ms scene observation documented as not passed; Pass 226 closed by owner, no older work queued

## Pass 225
- [x] Simplify the opening and matching static fallback without changing stage motion
- [x] Replace the statement sequence with a permanent centred, once-only entrance
- [x] Remove popup questions and public figures; connect Learn more to industries
- [x] Measure both widths and record every result in docs/FINAL_REPORT.md; do not publish

## Monitoring fixes
- [x] Remove the permanent black body override while preserving the static homepage
- [x] Keep personal shortcuts out of the shared Resources query
- [x] Recheck light edges and signed-in Resources without database writes

## Pass 181 (done, commit fa5b771b)
- [x] Palette V6, Archivo type, TRNTY logo, centred cover, Who runs it, How pay is set
- [x] Append Pass 181 report to docs/FINAL_REPORT.md

## Pass 182
- [x] LogoBurst runs on every cover load (drop trnty_intro_seen gate)
- [x] Remove Estimate your earnings section and gated calculator from the cover
- [x] Colour audit below the hero (black, greys, white, one gradient element per section)
- [x] Hero eyebrow NOT ON A JOB BOARD., gradient redaction reveal, Get in button label
- [x] Verify and append Pass 182 report

## Pass 185
- [x] Replace pixel assembly and burst with 28/56 clipped vector shards
- [x] Separate the logo hero and statement into full-screen sections
- [x] Update statement, doors, and ticker copy
- [x] Remove Who runs it, pay, season, and work sections
- [x] Verify and append Pass 185 report

## Pass 187
- [x] Soften the hero to statement transition and add the scroll cue
- [x] Write the statement headline and supporting lines in sequence
- [x] Remove the cover ticker and move the industries line
- [x] Add bounded pointer drift to the logo, peak glow, and industry tiles
- [x] Stabilize and measure the question sheet at 390 and 1280
- [x] Verify performance, reduced motion, build, gzip, and append the report

## Pass 188
- [x] Remove pay content from the public application pages
- [x] One step by step flow on both routes with the end choice
- [x] Store experience and wants a call, redeploy the form handler
- [x] Verify, report, no publish

## Pass 189 - pay mechanics off public routes
- [x] Calculator renders removed from /recruiting and IndustrySwitcher
- [x] Pay copy scrubbed on /recruiting and /industries/:slug
- [x] /parents and /ticket left as is, every hit listed for the owner
- [x] /apply now redirects to /apply/rookie
- [x] Typecheck, build, browser sweep, baselines unchanged, report written

## Pass 190 - the cover seam
- [x] One surface: hero, statement and main paint nothing, world wrapper paints once
- [x] Grid masked over the last 25vh, canvas masked over its lower 30 percent
- [x] Light world tint is a falloff to pure white by 60vh, nav band no longer a bordered box
- [x] Statement centred with the space above the headline capped at 18vh and 20vh
- [x] Pixel proof at 390 and 1280, no surface step above 0.60 percent, report written

## Pass 191 - statement composition
- [x] Rebalance the setup, two-line payoff, single support note and button
- [x] Add the industry eyebrow and keep its lower-page instance
- [x] Put the cover nav in one 56px row at every width
- [x] Measure 360, 390, 430 and 1280, reduced motion and the Pass 190 seam
- [x] Typecheck, automatic production build and report, no publish

## Pass 192 - scroll statement and public palette
- [x] Drive every statement reveal directly from reversible section progress
- [x] Remove the statement eyebrow and change the payoff to SO WE JOINED / ALL THREE.
- [x] Replace public purple with blue, black and white without changing the signed-in app
- [x] Measure six progress checkpoints, four widths, reduced motion, frame cost and seam proof
- [x] Typecheck, automatic production build and report, no publish

## Rookie application admin handoff
- [x] Trace the public rookie form through the protected submission function to the admin Applications inbox
- [x] Allow the current preview, published Trinity URL and Trinity custom domains to submit
- [x] Deploy the submission function and verify the live handoff without creating an application

## Pass 193 - timed statement sequence
- [x] Replace scroll progress and sticky layout with a replayable six second timeline
- [x] Replace SVG handwriting with selectable text, soft masks and one shared animation frame loop
- [x] Add the two-layer blue button glow and reduced-motion fallback
- [x] Measure timing, frames, centring, seam, gzip and baselines; append the report

## Pass 194 - statement bug fixes
- [x] Prove and remove the handwriting first-paint flash
- [x] Start once at 60 percent statement visibility and preserve replay on return
- [x] Keep the mountain scene mounted and active through the statement
- [x] Capture both widths, measure frames and seam, append the report

## Pass 195 - burst to writing handoff
- [x] Replace the live blur swell with a pre-painted radial edge and transform-only scale
- [x] Start the guarded statement clock with the burst and retime the sequence
- [x] Capture the first 1400ms and full monotonic sequence at both widths
- [x] Measure burst frames, seam, reduced motion, gzip and baselines; append the report

## Pass 196 - Resources page
- [x] Audience gate on managed_links made real
- [x] category column added and Links tab grouped
- [x] Sixteen operating resource rows inserted
- [x] tel: links tappable
- [x] Report in docs/FINAL_REPORT.md
- [x] Pass 197: single pinned cover stage, burst at s 0.34, type polish, report

## Pass 198 - faster fixed opening
- [x] Reserve all four statement blocks from frame one
- [x] Shorten the stage and retime the sequence
- [x] Replace the mask and dot with per-character handwriting
- [x] Verify motion, layout, surface, reduced motion and baselines; append the report

## Pass 199 - typed setup and brand slam
- [x] Replace the statement with two stable phases and continuous character typing
- [x] Add the character shatter, brand impact and final composition
- [x] Shorten pinned travel and trigger the question sheet immediately after exit
- [x] Verify timing, layout, motion, accessibility and baselines; append the report

## Pass 200 - cover repair
- [x] Fix the shatter variable cycle and guarantee phase isolation
- [x] Group typed words, remove the caret and rebuild the scroll cue
- [x] Retune the sequence and add the scroll-linked statement exit
- [x] Verify the cover and append the report

## Pass 201 - permanent statement section
- [x] Move the statement out of the pinned cover into normal document flow
- [x] Start the sequence once from statement visibility and latch its final state
- [x] Remove the scroll-linked exit and give the latched statement its own white surface
- [x] Verify scrolling, motion, reduced motion and baselines; append the report

## Rep progress dashboard
- [x] Show each rep their industry applications, earnings goal and personal Resource links
- [x] Let reps add and manage their own personal Resource links
- [x] Add the owner team progress view to Command Center
- [x] Apply ownership-safe access rules and verify rep and owner views


## Pass 202 - statement timing, fit and onward cue
- [x] Sweep every requested width and both heights before and after the fit repair
- [x] Retune the statement clock and prove the 1500ms still hold
- [x] Add and verify the one-way statement scroll cue
- [x] Verify latch, reduced motion, frame cost, build, gzip and baselines

## Pass 203 - hero logo inversion
- [x] Replace the shared tint with synchronized blue-letter and white-mountain fills
- [x] Verify fill colors, shard seams, reverse behavior and burst inheritance
- [x] Verify contrast, frame cost, build, gzip and baselines

## Pass 204 - statement layout, arrival and finish
- [x] Separate fixed typing and final-composition zones
- [x] Fit both typed lines to one line after fonts load
- [x] Shorten the stage and start the statement sooner
- [x] Add the static three-layer ridgeline floor
- [x] Replace character debris with one block exit
- [x] Stagger the brand impact and limit the button glow
- [x] Verify viewport fit, timing, latch, reduced motion and baselines
- [x] Keep the site unpublished

## Pass 205 - sign-in hit target and statement reset
- [x] Restore the fixed navigation stacking and normal statement flow
- [x] Make the empty toast viewport inert while keeping visible toasts interactive
- [x] Remove cover typing, line fitting and the unused PenLine component
- [x] Retune the two-line statement and final composition
- [x] Verify hit targets, timing, layout, reduced motion, performance and baselines
- [x] Keep the site unpublished

- Pass 208: dropped duplicate narrow status constraint on rep_vertical_enrollments so approval works; four active-only readers flagged for the owner.

- [x] Pass 210 - industry switcher shows all three doors to a rep in one industry, muted chips route to /app/industries with no writes

## Pass 211 - chat feel
- [x] Keep the last five opened rooms in memory, warm opens paint with no spinner
- [x] Skeleton on the chat home while the conversation list loads
- [x] One scroll per incoming message, never when the reader has scrolled up
- [x] Unread divider indexes the rows that actually draw
- [x] One message shape for the fetched and the live path
- [x] Open room lives in the address, LAST_ROOM_KEY removed

- Pass 212: nav consolidated to three groups, dead season filter removed, purpose line on every nav item, folded screens kept reachable from their parents.

## Pass 213 - call board filters (done)
- [x] Rank, Status and Has phone filters, options read from the data
- [x] Rank sort, coldest first, revenue sort kept
- [x] Rank, status and position chips on each card
- [x] Matched count next to the board total
- [x] Original sheet line in the lead detail, manager and above
- [x] Default board view no longer hides the imported leads; no-hire rows hidden unless asked for

## Pass 214 - site texture and contrast
- [x] Add one non-interactive grain layer across every route
- [x] Widen semantic surface separation in both appearances
- [x] Add restrained fades to the app shell and page headers
- [x] Measure shared text, button, badge and chip contrast in both appearances
- [x] Verify cover behavior, screenshots, build and unchanged row count

- [x] Pass 215: dark surface ladder raised (page->card 1.158, card->raised 1.144), grain made visible in dark (screen blend, 0.05, spread 4-5/255), secondary text raised to 229 9% 60%, light untouched, cover regression 8/8

## Pass 220 - front-door application flow
- [x] Add cold-entry homepage copy and an immediate Get in action
- [x] Add a fixed shared public header with Apply beside Sign in
- [x] Remove timer gating from every homepage application action
- [x] Verify hit targets, latch sweeps, overflow, routes, and unchanged row counts

## Pass 222 - kill the blank first paint
- [x] Import the landing route eagerly, leave other routes split
- [x] Static black first screen in index.html: headline, support line, real /apply/rookie anchor
- [x] Removed only by a successful cover mount, no timeout; stays if the app never mounts
- [x] Prove no flash of the block on cold /apply/rookie and /login
- [x] Measure raw-HTML grep, throttled time to a hit-testable apply link, headline counts through swap, backgrounds, 16 header hit tests, Get in at 0/200/1000/4000ms, latch sweeps, 390 overflow, proof line, row counts

## Home points climb and weekly board nudge
- [x] Add configurable placeholder all-time climb tiers and a Home card using the existing points hook
- [x] Add the weekly subtitle and client-computed personal nudge to the existing weekly leaderboard fallback
- [x] Review code only, with no app interaction, data writes or backend changes

## New Rep Pipeline
- [x] Add the manager-only read-only pipeline page using existing first-week rows and profile names
- [x] Add manager navigation, the protected route and the disabled Add a rep dialog
- [x] Review code only, with no app interaction, data writes or backend changes

## Rewards and swag placeholders
- [x] Add signed-in achievement cards using existing training rows, badge definitions and the own-user badge RPC
- [x] Add Rewards navigation, the Home climb link, disabled claims and the static manager claim queue
- [x] Review code only, with no app interaction, data writes or backend changes

## December 18 invite-only signup (draft)
- [x] Refuse every new account without a server-written signup pass; spend the signup link with the account
- [x] Owner and admin manager links, manager rookie links, no links for rookies
- [x] Invite page collects a password; manager links promote and approve on signed paperwork
- [x] Remove the open sign-up form and point old sign-up paths at sign-in
- [ ] Owner decision: keep or also close the owner account tools (add user, import, roster invite)

## Learn Your Pitch map (Dec 21)
- [x] Make the pitch map the page: six sections, fork, two columns, Backyard naming, no Roadmap chapter
- [x] Keep stored chapter numbers 1, 3, 4, 5, 6, 7 and the 75 pass mark
- [x] View all for owner and managers; mini-map on every lesson
- [x] Tests for locks, View all, fork content and naming; phone width check at 380px

## Learn Your Pitch speed and tab titles (Dec 22)
- [x] Share pitch steps, progress and video checks between Learn, the map and lessons; draw the map at once with sections pending until checks arrive
- [x] Per-page tab titles; the sign-in title only on /login

## Menus, Learn and 1-on-1s (Dec 22)
- [x] New video card on Home; tall phone videos keep their shape in the player
- [x] Manager Material in blue on Learn for everyone but first-year reps; training removed from Manage
- [x] Team as its own menu item, Manage as a dropdown, New Rep Pipeline and Pitch videos out of the menus, Leads marked coming soon
- [x] Forms shows Interviews and Weekly 1-on-1s only; 1-on-1 form reads in full with no rep picked
- [x] Back returns to the previous page; All Reps view on Team
- [ ] Owner decision: let returning reps (veterans) see rosters and save or read Forms data, which needs a change to the data access rules
