# Harness rules: the one source

Every demo skill follows these rules. A skill refers to a rule by its number (for example "R7") instead of restating it; when a skill and this file
disagree, **this file wins** and the skill is the bug. Change a rule here, once. Scripts that enforce a rule are named next to it.

## Run and approvals
- **R1 Two approvals, nothing else.** Gate 1 is the story alone (`demo-from-transcript` T2b); gate 2 is the build plan (T4). After the SE's yes, run
  `node harness/scripts/run-gate.mjs approve <customer> story|plan`, never set `storyApproved` / `userApproved` by hand. The plan approval pins the
  pages, which live sections each page mirrors, drops or adds, the site and chrome choices and `sourceUrl`; a later change to those (or to the story)
  is shown to the SE and approved again. It does NOT pin which component builds a section: when another component fits a section better (it can show
  the section's images, video, cards or layout and the planned one cannot), change it in `demo-plan.yaml` and record why with
  `run-gate.mjs swap <customer> "<page path>#<live section>" --reason "<why>"`; no question to the SE, the hand-over lists the change. The plan is
  never changed to make a check pass. The only other questions after approval are R2's, R15's single looks review, R25's, the confirmations
  Marketer MCP tools demand by design (`delete_content` of the page `Data` folders listed by `local-data-check.mjs`, `set_component_variant` for a personalization or
  A/B variant: collect them and ask ONCE, near the end of the build) and a decision that is truly impossible to assume.
  *Enforced: run-gate (approval hashes, recorded swaps).*
- **R2 Marketer MCP connected first.** `list_sites` must answer before anything else; not connected → send the auth request, ask once; a timeout stops the
  run with `blockedOn: marketer-mcp-auth` and the SE resumes with `/resume-demo <customer>`. Any stop for the SE writes a `blockedOn: <reason>`
  the same way (`shared-layer-missing`, `content-hub-render`, ...); the stop hook never restarts a run that has one.
- **R3 The run ends only when `node harness/scripts/run-gate.mjs check <customer>` exits 0.** Do its items in the printed order (build first). The stop
  hook restarts an unfinished run; never end a turn, summarise or hand over while the gate is red.
- **R4 Core work is built, not deferred.** A line goes into `manual-tasks.md` under "Open" only as `BLOCKED after 2 attempts: "<error>"` with both attempts
  logged by `run-gate.mjs block`. Information that is not a task goes under `## Info`; too-large files under `## Missing assets` (written by the upload
  scripts). Nothing written into `manual-tasks.md` waives a looks difference (R15). *Enforced: run-gate (manual).*

## Writing to Sitecore
- **R5 Marketer MCP first.** Every write the MCP supports goes through the MCP (`create_content_item`, `update_fields_on_item`, `create_page`,
  `add_component_on_page`, `set_component_datasource`, `remove_component_on_page`, ...), followed by a read-back. Scripts write directly (Authoring
  GraphQL / Sites API) ONLY for what the MCP cannot do: creating the collection and site (`sites-api.mjs`), uploading media (`media-upload.mjs`,
  `content-hub-upload.mjs`), setting the variant, datasource or rendering parameters of PLACED renderings in bulk (`layout-variant.mjs apply
  --plan <json>`: one login for all pages, per item backup, patch, ONE write and a read-back; personalization `<rls>` blocks are left as they
  are), the editing host, and the base site's component showcase
  (`component-showcase.mjs`, only under `<base site>/Home/components` plus missing Headless Variant definitions, outside demo runs). Scripts may always READ Sitecore to verify (the run gate,
  `link-audit.mjs`, the `attach-images.mjs` dry run). Never write a one-off script that creates items or layouts: a component is placed on a page
  with `add_component_on_page` (the placeholder from `get_allowed_comps_by_ph`), never by writing the page's `__Final Renderings` / `__Renderings`
  yourself; only its variant, datasource or a rendering parameter goes through `layout-variant.mjs apply --plan` after placement. Components that
  belong on EVERY page of a page type may be written once into that page type's own template `__Standard Values` → `__Renderings` with
  `update_fields_on_item` (MCP) and read back: only this demo's derived page template (`site-manifest.json` → `pageTemplates`), never a shared
  one (R22); per-page placement stays `add_component_on_page`. **Page-local cleanup:** the page-local items `add_component_on_page` leaves are not
  checked and deleted one by one. After the pages are wired, `node harness/scripts/local-data-check.mjs <customer>` (read-only) lists every
  page's `Data` folder and confirms no page layout (`__Final Renderings` / `__Renderings`, personalization `<rls>` actions included) references a
  `local:` datasource or an item inside one; then ONE `delete_content` per page `Data` folder, all collected into ONE SE confirmation (R1). To read
  what is on a page or in an item, use the MCP read tools (`get_components_on_page`, `get_content_item_by_path` / `_by_id`) rather than writing
  probe scripts.
- **R6 Datasources live under the site's Data folder:** `/sitecore/content/<collection>/<site>/Data/<component folder>/<Customer> <Page> <Component>`,
  never under a page (`<page>/Data`), never in another site. Create the item first, place the component, point it at the item
  (`set_component_datasource`); the page-local items `add_component_on_page` made go with their page's `Data` folder (R5). Exceptions: the Header/Footer partial designs' own Data, and
  Navigation, whose datasource is the Home item. *Enforced: run-gate (content).*
- **R7 Link fields hold link XML.** Internal: `linktype="internal" id="{GUID}"` (a `url` next to the id is fine, a url without an id drops the whole
  datasource); external: `linktype="external" url="https://..."` or `#`; also `mailto`, `media`, `anchor`. Build values with `link-xml.mjs make`; a site
  path such as `/about-us` is always an internal link with the page id. *Enforced: link-xml check, link-audit, run-gate (links).*
- **R8 Image fields hold image XML, never a URL.** Upload first (Content Hub, or the Media Library when `CH_ENABLED=false` or when
  `ch-render-check.mjs` shows Content Hub images reach the app empty in this environment: `media-upload.mjs --force`), then write the manifest's
  `imageFieldXml`; images enter a demo only through `collect-images.mjs` (each traced to its page and section). A file over 50 MB is not uploaded to the Media Library (Experience Edge cannot publish it) and is listed under `## Missing assets`;
  the run carries on. A local file whose name ends in `.ashx` is not uploaded under that name: the upload scripts sniff its bytes and rename it in place
  (JPEG `FF D8` → `.jpg`, PNG `89 50 4E 47` → `.png`, GIF `GIF87a`/`GIF89a` → `.gif`, WebP `RIFF`…`WEBP` → `.webp`, SVG after an optional XML declaration → `.svg`),
  updating `localPath`, `localFileName` and `localFile`. Bytes that match none of those fail that entry (`uploadStatus: "failed"`, a short `uploadError`) and are not
  renamed to `.jpg`; an HTML error page is not treated as SVG. Uploaded is not attached: every image of a built section ends up in that component's Image field
  (`attach-images.mjs` proposes each write; make it with `update_fields_on_item`, R5). *Enforced: content-hub-upload.mjs, media-upload.mjs, run-gate (images, looks IMAGES).*
- **R9 Header and footer are partial designs** on template `{FD2059FD-6043-4DFE-8C04-E2437CE87634}`, listed in every Page Design. `{C3CEB23C-...}` is the
  Partial Designs folder, not a partial. Never copy header or footer renderings onto a page. *Enforced: run-gate (partials, placement).*
- **R10 Pages.** Item names are lower-case-hyphen; the display name (`__Display name`, en) is the plan's `displayName`, or else the item name in Title Case
  (`what-is-corrosion` → `What Is Corrosion`). Navigation: only `navGroup: main` pages directly under Home are visible in the main navigation; every
  other page has `Main Navigation` ticked in `NavigationFilter`. A **menu stub** (a `navTarget` page the demo never visits) holds NO components
  (`sections: []`): `create_page` + one `update_fields_on_item` (Title, `__Display name`, NavigationTitle, NavigationFilter); header and footer come
  from the partial designs through the Page Design. *Enforced: validate-site-plan P14, run-gate (placement: empty headless-main; content).*
- **R11 Localhost reads master** (the app's `.env.local` holds a preview context): no publish while building. Publishing is only for the deployed
  (Vercel) site, a hand-over task.

## Building the pages
- **R12 Mirror the live site, section by section.** A page that exists on the prospect's site is built as that page: every live section planned
  (`liveSection`) or dropped with a reason; the story only adds sections a moment needs (`added: true`). Advertisement slots are never built. The footer
  is never dropped (R9). *Enforced: validate-site-plan P12/P12b/P12c.*
- **R13 One component per section, chosen from its screenshot.** Open the section's crop (`component-crops.md`), then reuse a registry component of the
  same shape (with the client variant or look) or build a new one (`fit: new`). **The choice is a comparison, not a description:** `component-match.mjs`
  measures the live band and every base variant the same way and shortlists the closest three; pick from it, or name in `fitReason` the
  shortlisted variant you compared with ("closest to PromoCta Default: …; differs: …"), for `fit: new` too. **Layout is shape, not look:** a variant
  or look may restyle (colours, fonts, spacing, mirroring the photo left/right) but never restructure: a card row cannot become an image-and-text
  split, a static row cannot become a slider. Only when the measurement is wrong, `shapeReason` on the section says why (shown at the gate). Rich Text is only a heading and paragraphs: never images, buttons,
  cards, columns, lists, an FAQ, a logo wall, a video, a form, a carousel, never with a `look`, never section HTML in a field. A section with
  pictures needs a component with an Image field, a video a component that plays one; if the chosen one cannot, swap it (R1). Text the visitor reads
  lives in datasource fields, never in rendering parameters (a heading written into a parameter so the compare finds the section is a fake fix).
  *Enforced: validate-site-plan P16/P17, component-crops, run-gate (placement, text in rendering parameters); seen by the SE on `plan-review.mjs`.*
- **R14 Measurements come from the scripts.** `nav.json`, `header-styles*.json`, `sections*.json` are never edited by hand. A wrong result is re-measured
  with the script's override (`nav-extract --root`, `header-styles --eyebrow/--main`, `section-capture --selector`); a wrong demo is fixed in the
  variant/SCSS, never in the measurement. When a site blocks headless browsers, the scripts measure snapshots the SE takes in their own browser
  (`page-snapshot-server.mjs` + `harness/reference/page-snapshot-snippet.js`, `demo-from-transcript` T3a); never work around the site's bot
  protection. Only when no snapshot is possible may the numbers be read from the SE's screenshots into the same JSON shape, marked
  `"source": "screenshot"`. *Enforced: run-gate (verdict reference hash).*
- **R15 Looks gates.** `node harness/scripts/looks-gates.mjs <customer>` against the running app compares the header and every mirrored page. Every
  difference has one of three tiers (`_looks.mjs`):
  - **Build gap**, always built, never put to the SE: a missing section, video, images, cards, heading, button or form field, footer columns or
    labels, sample content, render errors, unreadable text. Often the fix is a component that can show it (R1 swap).
  - **Visible** (colours, content width, image side, a missing or extra button, a different heading): fixed; after two fix attempts the SE decides,
    ONCE for all pages: `looks-review.mjs <customer> --open` (one page, live and built side by side), ONE question,
    `run-gate.mjs accept <customer> all|none|<numbers> --answer "<the SE's words>"`.
  - **Cosmetic** (a heading within about a third of the prospect's size, a label colour): left as it is, never fails the gate, listed in the hand-over.
  Accepted and cosmetic differences are listed in the hand-over; never accept on the SE's behalf. *Enforced: run-gate (looks, accepted-differences.json).*

## Code
- **R16 Code only in the customer's app copy** (`industry-verticals/<customer>/`); `industry-verticals/prospera` and other customers' folders are never
  edited. Other demos are invisible: never open, list or search them. *Enforced: guard-customer.*
- **R17 The app always builds.** After every code change: `node harness/scripts/build-check.mjs <customer>` (`--quick` for a typecheck in between).
  Never commit an app that does not build; never bypass the pre-commit hook. An error in code you did not touch is still fixed when the fix is
  clear and small (say so); otherwise tell the SE what fails and where. *Enforced: pre-commit hook, run-gate (build).*
- **R18 Nothing prospect-specific in the shared harness** (`harness/`, `.skills/`, `.cursor/`, `.claude/`, `CLAUDE.md`): no prospect name, website,
  Sitecore site name or item ids, and no prospect's scripts, data dumps, notes or readmes. One-off scripts for a demo go in
  `industry-verticals/<customer>/docs/ai/demos/<customer>/tmp/` and import the helpers with
  `import { ENV, authoringClient } from "../../../../../../../harness/scripts/_lib.mjs";`. A lesson for every demo is written without the name.
  *Enforced: name-check (pre-commit hook, run-gate).*
- **R19 Skills live in `.skills/`.** `.cursor/skills` and `.claude/skills` hold generated stubs only; after editing a skill run
  `node harness/scripts/sync-skills.mjs`. *Enforced: pre-commit hook.*
- **R25 The harness never changes silently.** During a demo run, the shared harness (`harness/scripts`, `harness/reference`, `harness/templates`,
  `.skills/`, the skill stubs, `.cursor/hooks.json` and rules, `.githooks`, `CLAUDE.md`) is left as it is. A harness bug that blocks the run is
  shown to the SE: what fails, the diff (`git diff -- <files>`) and why every demo needs it. After their yes,
  `run-gate.mjs approve <customer> harness --answer "<the SE's words>"`, then `guard-customer.mjs snapshot <customer>` (the guard does not read
  approvals; without a new snapshot it keeps reporting the approved file); after a no, revert it. Never change a measuring or checking script to
  pass its own check. *Enforced: run-gate (harness-snapshot.json, taken at `init`).*
- **R28 Pages shows a component as the site does.** In the Pages editor a component keeps the layout, size and behaviour a visitor sees in
  preview: a carousel or slider shows one slide at a time with its working arrows / dots (an author moves to a slide and edits it in place), tabs
  show one panel, an accordion stays collapsed until clicked, a clamped or animated element keeps its shape. `isEditing` only adds the editor's
  placeholders for EMPTY fields the look shows (and, where a field has no visible place, a small inline editor for it); it never stacks slides,
  expands panels, unhides items or switches to an "editor-friendly" layout (no `active = i === index || isEditing`, no `hidden={!isEditing && …}`).
  *Seen by the SE in Pages; checked by the variant checklist (`sitecore-create-demo-variants`).*

## Facts
- **R20 Never invent facts.** Pains, quotes, numbers and names come from the transcript, RFP or the SE, marked stated / rfp / inferred; gaps stay gaps;
  illustrative figures are labelled. Inputs are never committed (`intake-materials.mjs` stores them git-ignored); quote at most a sentence per row, never
  paste whole RFP documents into chat. Secrets come from `harness/.env.local` and are never pasted into chat. Content is English only.

## Sitecore scope and safety
- **R21 Only this demo's own new site changes.** Never touch an existing site; no site is ever duplicated, copied, renamed or moved. (The one
  exception, outside demo runs: `component-showcase.mjs` maintains the base site's hidden `/Home/components` pages and adds the Headless
  Variant definitions the base app's code variants need.) **A site name is lowercase letters and digits only** (`acmefoods`, not `AcmeFoods`,
  `acme-foods` or `Acme Foods`); the readable name is the display name. SitecoreAI recorded no affinities for a mixed-case site name, and renaming
  a site later wipes its page affinities, so the name is right at creation. The app's `NEXT_PUBLIC_DEFAULT_SITE_NAME` is exactly that site name. Before EVERY
  Sitecore write: `node harness/scripts/guard-customer.mjs sitecore-path <customer> "<item path>"`, stop on a failure; after every phase:
  `guard-customer.mjs check <customer>`. *Enforced: guard-customer.*
- **R22 Existing components are reused as they are on the Sitecore side** (shared templates, renderings, rendering parameters under the project layer);
  only their code is replaced in the customer copy. Register something under /sitecore/layout only for a component that is NEW (not
  `status: complete` in the manifest). Marketer MCP field-name rules and the Agent API limits apply (`.skills/sitecore-reference/references/agent-api-limitations.md`).
  **The default is never changed:** nothing in the base site's templates, renderings or standard values (the Prospera / Financial project
  layer) is edited for a demo. When a registry component is the right shape but needs a field it lacks (a second image, an extra link), the
  section is `fit: extend`: a DERIVED datasource template `/sitecore/templates/Project/<collection>/Components/<Component><client variant>`
  whose `__Base template` is the component's own datasource template, plus only the extra fields (each with its Type, R26; no standard
  values). The shared rendering is reused unchanged; the site's own Data folder for that component gets the derived template in its insert
  options; the demo's client variant reads the extra field. Not for a component with a ComponentQuery (the query lives on the shared
  rendering): that is `fit: new`.
- **R23 No fire-and-forget writes.** Writes run in the foreground, one result checked (read back) per item. A script or job that exits non-zero, or a
  read-back that disagrees, is a FAILED step: fix it before saying the work is done. Only the app dev server runs in the background. Timestamps come
  from the real clock (`new Date().toISOString()`). On Windows PowerShell write a `.mjs` file instead of inline `node -e` (quotes get mangled).
- **R24 A front-end workaround for a Sitecore feature is disclosed.** Code that imitates a Sitecore behaviour (for example a cookie that drives
  personalization) is allowed only when Sitecore's own mechanism cannot work on the demo host. The Sitecore rules are still built; the workaround is
  named at the approval gate under "Personalization / behaviour" and in `demo-script.md`, with what the SE does instead in Pages.
- **R26 A new template is authorable.** An editor must be able to change every field in Pages with the right editor.
  - Every template field gets an explicit Type, read back after it is set. An empty Type is Single-Line Text, so it is never left empty.
    Pictures, icons, posters, logos, backgrounds → `Image`; links, buttons, CTAs, video URLs → `General Link`; formatted text → `Rich Text`;
    plain text → `Single-Line Text` / `Multi-Line Text`.
  - Image or link XML never goes in a field of another type, and component code never parses a field value (no regex on `src=` / `href=`, no
    "as image field" helpers). A value that reaches the app as a string means the field type is wrong: fix the template, not the code.
  - Decoration is code, not content: play buttons, arrows, chevrons, quote marks, dividers and accents are drawn by the component (SVG/CSS).
    A field exists only for something an editor would change.
  - A video next to text is a two-column component: video link + poster `Image` + the text fields, with the play button drawn in code.
  *Enforced: `link-audit.mjs` (field types against names and values; Rich Text is never checked for markup) and `run-gate.mjs` (the code).*

## Cost: keep the context small
Every model call re-reads the whole conversation, so each extra step and each long tool output costs again on every later step.
- **R27 Batch the work, trim the output.** Fewer, smaller steps mean less re-reading.
  - Independent tool calls go in ONE message (MCP reads/writes for different items, parallel file reads). Several fields of one item go in ONE
    `update_fields_on_item` call.
  - Independent checks go in ONE shell command: loop over the pages, or use the all-pages script (`looks-gates.mjs`, `run-gate.mjs check`)
    instead of one `section-capture.mjs` call per page. A loop stops at the first error and prints which item failed.
  - Print only what decides the next step: filter script output to its verdict lines (`grep -E "✔|✖|  - "`, `tail`); read a measurement or
    layout file by the slice you need (`node -e`, an offset), never whole.
  - Do not re-read a file that is already in the conversation and has not changed; do not re-run a check when nothing it covers changed.
  - Look at a screenshot only when the measured numbers cannot explain a difference, and then only the band in question.
