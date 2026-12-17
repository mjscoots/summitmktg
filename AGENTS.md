Public cover: keep raw stage progress as the single scroll source and remap only the CoverLogo prop; drive statement visibility exclusively from its burst callback so the statement follows the actual swell without changing logo internals.
Recruiting contact privacy must be enforced in RLS, privileged readers and notification recipients, not just navigation, because SECURITY DEFINER and service-role paths bypass table policies.
Public industry and parent presentation must use static approved copy, and public recruiting content must omit pay-bearing text and testimonial names locally, so shared payloads cannot restore removed public claims or alter signed-in workflows.
Public contact actions share one scheduling lookup per page with a valid-web-URL fallback; application lane handoff uses query parameters only, so navigation context never requires additional backend writes.
Public Meta measurement lives in publicMetaPixel and is called only from public navigation and existing success/click handlers; missing IDs and unresolved advertising regions fail closed so dormant configuration cannot transmit data.
Portal weekly 1:1s use a shared field schema and device-only storage, with print styles scoped to those forms; this keeps summaries and controls aligned without changing existing team workflows or global styling.
Portal documents are bundled raw and manager-only entries are gated in PortalDoc; this preserves attached source copy and prevents direct-route access from bypassing navigation visibility.
Sanitize bundled portal documents at the PortalDoc rendering boundary and share display-name replacement with the library; internal notes stay hidden without altering source files, link destinations, or access gates.
Manager interview checklists parse bundled Markdown locally and keep answers only in React memory; unchanged legacy pages remain on unlinked manager-only routes to preserve prior workflows.
The root route eagerly renders the untouched cover and redirects only hydrated, non-archived, non-rejected signed-in profiles without a ref parameter; referral visits must retain the public cover.
Active paperwork and own acceptance reads are cached in memory per sign-in and refreshed across gate consumers; use the existing tables without seeding text or altering database policies.
ProfileCompletionGate is a pass-through; optional welcome, GuidedSetup and the controlled GuidedTour mount only on DashboardPage, with one permanent completion flag to prevent competing first-open flows.
Roster-invited approval bypass reads only session user app_metadata.roster_invited; never use editable user metadata for that bypass.
Non-owner RecruitsPage loads only get_my_leads; shared boards and other reps' referrals remain owner-only to protect captured contacts.
Portal resources read active shared managed_links with existing audience filtering; production tables remain on the leaderboard rather than the resource list.
The roster invite endpoint uses a server-held shared-secret guard before any privileged lookup; absent configuration must leave invitations inactive and roles unchanged.
Self sign-up uses email OTP metadata and a browser request marker; finish only the matching new user's phone and referral text before existing gates run, so existing accounts and privileged profile fields stay untouched.
Approval attribution resolves referral codes only in the admin queue and falls back to profile text, so public sign-up never reads another user's code or writes recruiter IDs.
AppLayout provides AppBackContext and owns history-aware Back controls; PageBackButton stays visible only outside the shell to prevent duplicate navigation.
Install guidance captures the browser prompt before React mounts and uses device-only dismissal state; keep manifest-only installability and existing push workers untouched.
My tree uses existing edge RPCs and permitted profile/training reads, never fabricated missing metrics; root switching is limited to admin/owner and existing visible manager candidates.
Training video managers edit their own rows without changing authorship; admin/owner removal archives the row and never deletes a video or its storage object.
Referral team assignment runs only after a successful explicit approval, only for an unassigned profile, and RPC failures do not undo approval.
Completed mastery review uses the existing recorder with a review flag that returns before uploads and writes; completed training remains reachable without unlocking unfinished lessons.
AppLayout sets the sidebar width variables for both expanded and collapsed states, and AppSidebar never overrides the panel width; the fixed panel and its flow spacer must stay aligned.
Phone bar is PHONE_BAR for every role (five tabs); moreTopRows owns Events, Ask and Manage. Pitch chapters are pure grouping in pitchChapters over existing steps. Owner-hidden UI stays in code behind a false constant, never deleted.
Chapter video checks are written only by the grade-pitch-chapter function with the service role and the pass mark lives in one constant per side; clients get read-only access so a rep cannot record their own passing score.
Pitch chapter completion, unlocking and Learn Your Pitch completion derive only from the latest pitch_chapter_checks score per chapter (pitchChapters.ts in the app, the previous-chapter check in grade-pitch-chapter); part passes gate nothing. The owner/admin View all switch is a sessionStorage flag keyed to realRole that opens content for viewing and never writes.
