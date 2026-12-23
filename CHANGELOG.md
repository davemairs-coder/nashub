# NAS Hub app — changelog

Newest first. Started at 4.16.0.

## 5.0.7 (December 22, 2026)

App names on Home no longer split in the middle of a word on phones (for example "Vaultwarde / n") after 5.0.6 made them bigger. A name may now use part of the space between tiles, and long words can break with a hyphen.

## 5.0.6 (December 22, 2026)

Bigger text and buttons on the older screens. Search, the app sheet, the log viewer, Jellyfin, Group Sync, TrueNAS, Speed Log, Share, the scanner and the import preview used text as small as 10 to 13 px. Labels, badges and small notes are now at least 14 px, and explanation paragraphs at least 16 px (the DDS floors). Logs and the TrueNAS commands to copy stay at 14 px so long lines still fit.

Buttons that were 36 to 44 px tall are now 48 px: the app sheet's group pills, Add and close buttons, the log viewer's Back and Copy, Stay in kid mode, the search rows, the Speed Log places and the group icon picker.

Explanation paragraphs on TrueNAS, Jellyfin, Group Sync and Speed Log are in the normal text color instead of link blue, so they no longer look tappable.

## 5.0.5 (December 18, 2026)

Editor updates no longer delay group recovery. Viewers can discard unsent changes to resume sync. The app clears old offline copies and allows for small clock differences when checking NAS reports. Bridge setup explains when to use a numeric IP address.

Shared setups keep saved sign ins with their original addresses. Jellyfin waits for you to save connection changes. Online backups remember their server. Server messages display as text and stay visible for six seconds.

You can accept an address change and clear the old sign in, or keep your address. Spreadsheet imports identify skipped rows. Older backups accept saved service addresses, and you can replace a missing online backup. A failed invite leaves your sync server unchanged. Sync server 5.0.2 shares only approved fields in setups and history.

Editors can keep their own address without changing the group address. A group owner can replace a damaged app list or restore a working version.

The device lock now protects saved sign ins when you edit an app, open connection settings or export passwords. Turning it off while keeping passwords requires authentication. If your phone loses access to the lock, you can erase saved passwords and API keys while keeping your apps and addresses. Private backups warn you before you copy or download them. Short setup links include the sync server and ask before contacting a different server.

Interrupted restores roll back to the previous setup. NAS Hub checks backup records and duplicate apps before importing. Repeated background sync errors stay quiet until sync works again. Sync server 5.0.2 rejects invalid request bodies.

Repair app list keeps the original on your device and restores readable apps and groups. Packs skip repeated apps. Spreadsheet notes update when the column is present.

Sync keeps pending edits through a restart. You can review conflicts during manual sync. Server 5.0.2 keeps the previous encrypted backup, replaces older transfer codes and checks owner activity before recovery.

Offline startup and alerts follow the installation folder. Phone controls have larger targets and visible keyboard focus. The bridge agent 1.1.1 protects its settings before writing tokens. Old NAS reports stop counting as current.

**Phone screen check (December 22, 2026, before release).** All 69 screens and states were photographed at iPhone and Android widths, in light and dark.

- Back closes an open app sheet on Home. It used to leave the app.
- An app keeps its logo and shape while you drag it, and the Done bar is no longer hidden in the demo.
- Pop-up messages are centered. The spreadsheet preview fits the screen. An empty Home has an "Add apps" button. Status no longer says "all answering" while it is still checking.
- Kid mode, Jellyfin, the scanner, Speed Log and group members use the light theme's colors. Spelling is American, so the spreadsheet column is now "Color"; the old "Colour" still imports.
- Every field has a label for screen readers, and questions keep the keyboard focus when the app redraws.
- Tests: `share-link-xss.mjs` runs to the end with the stricter address check and exits with an error if an attack works. New: `redesign/all-screens.mjs` and `redesign/gestures.mjs`. The redesign tests use Playwright's own browser; set `CHROME` to use another.

## 5.0.4 — 2026-12-11 — the floating search bar no longer shows app names peeking out around it on small phones

Found by the design system screen check (2026-12-05): at 360 x 800 in demo mode, "TrueNAS" sat under the + button and the third row's names under the search bar on the first screen.

**Why:** the search bar and + button float over the app grid. On a narrow phone the last visible row landed right behind them, so bits of the names showed in the gaps beside and above the buttons.

- **A fade behind the bar.** The page colour fades in over the 28 px above the bar and fills the space to the bottom edge, across the whole width, so whatever scrolls under the bar is hidden cleanly instead of half showing. Phones only (narrower than 700 px); it never takes taps.
- **Bottom space follows the bar.** The Home page's space under the last row is now worked out from where the bar sits (its distance from the bottom, its 52 px height and 40 px more), so in demo mode, where the bar sits higher above the demo banner, the last row still scrolls fully clear of it.
- Tests: new `test/home-bar-clearance.mjs` (no browser needed) checks the bottom space, the demo class and the fade. `test/join-without-server.mjs` now accepts 5.0.3 or later.
- Version 5.0.4 in `index.html` and the `sw.js` cache name.

## 5.0.3 — 2026-11-26 — family can join from the invite link, and the Join screen says so

Asked for by Dave (2026-11-26): a family member who tapped "Join with a sync code" on the welcome screen hit "Set your sync server first" and a box asking for a workers.dev address.

**Why:** since 5.0.0 a sync code only works once the phone knows the group's sync server, and only the invite link carries that address. So the family path, the whole point of Group Sync, dead ended for people who are not technical.

- **Join screen.** With no sync server set it now says, on the screen: "Ask whoever invited you to send the invite link. It sets everything up in one tap." The code box also takes a pasted invite link (same "Only continue if someone you trust sent it" question for a new server as tapping the link). "I have the server address" opens the old Sync server box, so nobody loses that path. With a server set, the code works as before.
- **A code with no server** (typed, or an old invite link with no server in it) stays on the Join screen with the code kept, instead of jumping to the Group Sync start page.
- **Owner's Group Sync screen.** The invite link comes first: Text Invite is the main button, then Copy Invite Link, with a line saying the invite link is the easy way for family. Copy Code and Text It follow, with a note that a code alone only works on a phone that already has the sync server set. All four are the 48px redesigned buttons; the 11px and 12px labels are now 14px and 15px.
- **Welcome screen.** "Join with a sync code" is now "Open an invite link", "From whoever set up your family's NAS Hub", and opens the same Join screen. Group Sync's start page says family joins with your invite link.
- **Join errors.** A full group says "This group has reached its device limit." (the old "the free plan allows 3 phones" was wrong: there are no plans and the server allows 999). A wrong code says "No group with that code. Check it and try again." Any other refusal shows the sync server's own words (for example "Too many wrong group codes from here. Try again in an hour."), escaped and cut to 160 characters.
- **Text It** now sends the invite link as well as the code, and drops the old "Settings → Group Sync → Join Group" line, so a family member who gets the text can join in one tap.
- The invite and code buttons pass their values with `jsq()`, like the other inline handlers since 5.0.2.
- Tests: new `test/join-without-server.mjs` (no browser needed) checks the new words, that "free plan" is gone, the welcome row, the button order and sizes, and runs `parseInvite()` and `joinErrorText()` on codes, pasted links, bad servers and server errors. `test/redesign/invite.mjs` and `adding.mjs` follow the new words.
- Version 5.0.3 in `index.html` and the `sw.js` cache name.

## 5.0.2 — 2026-11-26 — a member's device id can no longer run code on the owner's phone

Found in the plugin review (Claude, 2026-11-26); fix asked for by Dave ("Fix those three").

**Why:** the owner's Members screen built its Let edit and View only buttons as `onclick="setMemberRole('${esc(id)}')"`. The browser turns `&#39;` back into `'` before it runs the handler, so a device that joined with an id like `x');…//` could run code on the owner's phone the moment they tapped the button, with the owner's token and saved NAS passwords in reach.

- New `jsq()` helper: a value going into an inline handler is written as a real JavaScript string (`JSON.stringify`), then escaped for the attribute.
- Used for the member role buttons and for the other handlers that took a value from outside the app: the TrueNAS app picker, the Jellyfin tile address and log list, the hosts list and the backup id. Jellyfin log names are now escaped where they are shown.
- Sync server 5.0.1 (same PR) refuses any device id that is not letters, digits, `_` and `-` (64 at most) and drops old ones from the roster.
- Tests: new `test/inline-handler-xss.mjs` (no browser needed) tries five crafted ids and checks that no inline handler still uses the old pattern; the sync server's new `test/device-id.mjs` checks the refusal and the roster clean-up.
- Version 5.0.2 in `index.html` and the `sw.js` cache name.

## 5.0.1 — 2026-11-24 — works with sync servers from before 5.0.0

Found on the 5.0.0 preview (Claude, 2026-11-24): **Save and test** refused the sync server that groups made before 5.0.0 still live on, because only 5.0.0 servers answer `GET /` with their name. A family upgrading to 5.0.0 could not reconnect to its own group.

**Why:** the 5.0.0 note below says to keep the old address in the Sync server box; that has to actually work.

- **Save and test** first asks `GET /` (5.0.0 servers). If that does not name a NAS Hub server, it looks up an unknown short share link; a NAS Hub sync server of any version answers 404 "That share link has expired or never existed". Anything else is still refused.
- Online backup now says it is kept on **your** sync server, not "the NAS Hub server".
- Tests: `test/redesign/manage.mjs` checks an old-style server is accepted and a random site is refused.
- Version 5.0.1 in `index.html` and the `sw.js` cache name.

## 5.0.0 — 2026-11-24 — free and open source

Asked for by Dave (2026-11-23): no sales, so the app becomes a free open source project.

**Why:** there is no paying market for NAS Hub. One free build with everything in it is simpler to keep and more useful to people.

- **Every feature is included.** The licence check, the Pro tier, the licence screen and the Unlock Pro flow are removed. Kid mode, 24 hour uptime, down alerts, rollback, editor rights and making your own tile packs need no key.
- **Group Sync is something you host yourself.** There is no shared sync server any more. Manage → Sync & backup → Group Sync has a **Sync server** box: enter the address of your own copy (the `sync-server` folder), tap Save and test. Short share links, online backup, the NAS bridge and down alerts use the same address. With no address set those features say "Set your sync server first" and send nothing anywhere.
- **Invite links carry the server.** A link that names a server this device has not used asks first.
- **About** replaces License in Manage: version, MIT license, a link to the code and the one credit line.
- The "Is NAS Hub working out for you?" prompt is off: it sent people to the closed store's review page.
- The bridge agent is 1.1.0: `install` takes the sync server address as a third value, and nothing is sent without one.
- Sync server 5.0.0: licence and store routes removed, every group gets the same 999 device cap, `GET /` answers with the service name so the app can test an address.
- Tests: `test/redesign/manage.mjs` covers About, the unlocked features and the server box; new `test/redesign/invite.mjs` covers invite links. The licence tests (`unlock.mjs`, `e2e-unlock.mjs`, `rate.js`, the sync server's `claim.mjs`) are removed with the code they tested.
- Version 5.0.0 in `index.html` and the `sw.js` cache name.

**If you used Group Sync before 5.0.0:** your group lived on the old shared server. Set up your own sync server and create the group again there, or keep the old address in the Sync server box for as long as that server stays up.

## 4.22.0 — 2026-11-21 — real app logos


**Why:** the redesign used simple line icons for every app until a logo licence was checked; people recognise their apps by logo.

- Tiles, the app sheet, the status list, All apps, the catalog, the custom app form, kid mode and search show each app's real logo.
- 51 logos from Dashboard Icons (Apache-2.0) are bundled in `logos/` with `logos/LICENSE.txt`, cached for offline use, and included in the deploy list and the self-host zip. Nothing is loaded from a CDN.
- Custom apps get a logo when the name plainly names the product (Homebox; GL.iNet routers such as Flint and Opal). Others keep their simple icon.
- Choose icon starts with "App logos"; picking a simple icon or an emoji turns the logo off for that app.
- A logo name from a share link, sync or backup is accepted only if it is one of the bundled files.
- Version 4.22.0 in `index.html` and the `sw.js` cache name.

## 4.21.0 — 2026-11-21 — Tailscale: settings and a separate setup guide


**Why:** the Tailscale screen mixed your settings with a long how-to, in one scroll. It was the one screen phase 4 left as it was.

- **Tailscale** (Manage → Access → Tailscale) shows only the settings: hostname and protocol, home NAS IP, the apps on a Tailscale address, and four "Setup guide" rows.
- **Setup guide** is its own screen with the four numbered steps and the tips. Back returns to Tailscale.
- Fixed two untrue lines: the guide promised a "TS badge" on tiles (removed in 4.17.0), and the hostname text called the network button a switch.
- Search finds "Tailscale setup guide".
- Version 4.21.0 in `index.html` and the `sw.js` cache name.

## 4.20.0 — 2026-11-21 — redesign phase 5: adding apps

Spec phase 5, the last (Quiet Shelf).

**Why:** a new user met a five-step welcome, a two-column catalog of small cards, a form with a wall of 40 icons, and a Save button that ignored the first tap.

- **First run** is one screen: "Put your NAS apps one tap away", with four ways in (catalog, find them for me, shared link, sync code), a link to the demo, and "Start with an empty shelf".
- **Add apps** has three groups: Pick them yourself (catalog, Starter packs, Custom app), Find what's already running (TrueNAS, Portainer, network scanner), Bring a list (shared link, spreadsheet).
- **App catalog** is a one-column list with search, category buttons and Add / Added.
- **Starter packs** restyled with readable chips and buttons.
- **Custom app and edit form:** calmer, with sentence-case labels at 15 px; the icon is chosen in a sheet ("Choose an icon", or type any emoji); colours are radio buttons.
- **Fixed (also in the live app):** the first tap on "Add to NAS Hub" right after typing in a box did nothing. The form's redraw now waits until the tap is over.
- **Fixed:** the yellow colour swatch showed brown in light mode.
- Version 4.20.0 in `index.html` and the `sw.js` cache name.

## 4.19.0 — 2026-11-21 — redesign phase 4: Manage as screens

Spec phase 4 (Quiet Shelf).

**Why:** Manage was six accordions of colour-washed buttons, the browser's own grey boxes asked the questions, and there was no consistent way back.

- **Manage** is three short lists (Your apps, Connection, NAS Hub). Each row shows what's inside and its state. Appearance, the welcome screen and the AI help file are rows; the version shows once, in the header.
- **Five section screens:** Add apps, Organize, Access, Sync & backup, Monitoring, each with a back arrow. Face ID is a switch. Monitoring with no sync group offers "Set up a sync group".
- **Back:** every screen except Home has a back arrow beside its title that goes up one level, or back to where the screen was opened from. The phone's back button does the same and stops at Home (not in the demo).
- **No more browser confirm boxes:** restore, remove licence, leave or delete a group, restore a version, editor rights, delete a pack or online backup, and a new agent token all ask in the app's own sheet, with the same wording.
- **Restore from code** is a sheet. **Addresses → Change** is a sheet ("My NAS moved").
- **All apps** has a drag handle; the arrow keys still move a row for keyboard and screen-reader users.
- **Groups** with none shows one card with "Create a group".
- Online backup, spreadsheet and down-alert controls restyled to match; their text is 15 px.
- Search finds Backup & restore, Down alerts and Face ID lock.
- Version 4.19.0 in `index.html` and the `sw.js` cache name.

## 4.18.0 — 2026-11-21 — redesign phase 3: status list and app sheet

Spec phase 3 (Quiet Shelf).

**Why:** the Home sentence said something was wrong but gave nowhere to go, and the app panel was a stack of boxed buttons and shouting capital labels.

- **Status list:** tapping the Home sentence ("11 of 12 apps are up ›") opens a list with the apps that need attention first (with their recent checks and when a down app last answered), then every answering app as one plain row, then apps not set up yet. Each row opens the app's sheet.
- **App sheet:** the app panel is now a bottom sheet: big icon and name, status, the saved sign-in with Copy beside each line, one "Open" button, "Jump straight to" shortcuts as pills, the address with Copy, then the existing live info, recent checks and 24-hour history. Favourite and Edit sit at the foot.
- **Drag down to close** the app sheet and the network chooser (from the grab bar or the header). Tap outside, ✕ and Escape still work.
- The demo strip hides while a sheet is open, so its buttons can be tapped.
- Version 4.18.0 in `index.html` and the `sw.js` cache name.

## 4.17.0 — 2026-11-21 — redesign phase 2: the new Home

Spec phase 2 (Quiet Shelf). Dave decided on 2026-11-21 that Home loses the per-tile dots and bars.

**Why:** Home carried six status marks per tile and three bars saying the same thing; a stranger couldn't see at a glance whether anything was wrong.

- **Status sentence** ("All 12 apps are up" / "11 of 12 apps are up" + "qBittorrent isn't answering. Check again") replaces the online strip and the per-section counts. The trouble banners underneath are unchanged.
- **New tile:** the icon on a light plate and the name. No dot, star, coloured edge, uptime bars, Tailscale or Jellyfin badge. A down app greys out with a red-tinted plate and a "Down" badge; slow, stopped and similar states show as a word under the name. Names wrap to two lines.
- **Favourites appear once:** a favourite is left out of the sections below. Starring moved to the app's panel.
- **Network pill and chooser:** the Home / Away / Auto bar is one pill that opens a sheet with the three choices (Escape and tapping outside close it). Without a Tailscale host the pill offers "Set up Away".
- **Bottom bar:** search and the + add button moved from the header to the bottom of Home, where a thumb reaches them. Other screens keep their header buttons.
- **Wide windows** (900 px and up): status on the left, the apps on the right, wider grid.
- The Add App / Custom App buttons at the foot of Home are gone; both are in the catalog (+).
- Version 4.17.0 in `index.html` and the `sw.js` cache name. 4.16.0 was never deployed; this release carries it.

## 4.16.0 — 2026-11-21 — redesign phase 1: new look, nothing moved

Spec (Quiet Shelf).

**Why:** the app looked clunky: emoji as icons, four typefaces, two half-matching colour sets and a dark band in light mode. Phase 1 fixes the look without moving anything, so it can ship on its own.

- **One set of colours for light and dark.** New tokens (`--ground`, `--surface`, `--ink`, `--accent` …) on `:root` and `:root.light`; the old `--t1 … --bad` names now point at them. Every hard-coded colour in a style was mapped to a token by `test/redesign/recolor.py` (hue + lightness + which property it sets). Bright status fills (uptime bars, live badges) are left as they were for phase 2.
- **Three bundled typefaces** in `fonts/` (Syne for titles, Instrument Sans for text, IBM Plex Mono for addresses and codes), OFL, licences in `fonts/LICENSES.txt`. The Google Fonts link is gone, so fonts work offline; the service worker precaches them.
- **Line icons instead of emoji** (Lucide, ISC). Swapped at draw time by a small observer, so saved apps, share links, backups and copied text keep their emoji. A person's own typed emoji with no line icon is left alone. Icon-only buttons keep a spoken name.
- **Light mode no longer has a dark band** under short screens: the theme class is now on `<html>` too, and the page background comes from the ground colour. The phone's status-bar colour follows the theme.
- **320 px header fits** (it was 7 px too wide; the bolt is hidden below 340 px).
- Version 4.16.0 in `index.html` and the `sw.js` cache name. 4.15.0 (Unlock Pro, switched off) was never deployed; this release carries it, still switched off.
- Deploy lists updated: the README `wrangler` copy step and `make-selfhost.sh` include `fonts/`. `_headers` lets phones keep the font files for a year.
