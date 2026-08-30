# Privacy

Shelf has no accounts, no analytics, no telemetry and no server of its own. It
does not track you, and nothing it learns about your machine is sent anywhere
for our benefit.

Your library never leaves your computer. Which games and applications you have
installed, how long ago you played them, your collections, hidden entries and
appearance settings are all stored in a single file on your own machine, under
`%APPDATA%\Shelf\library.json`. You can read it, edit it, back it up or delete
it.

## What does leave your machine

Three things, all of them requests to third parties, and none of them carrying
anything that identifies you:

**Steam's public art servers.** Cover art is fetched from
`cdn.cloudflare.steamstatic.com` using the game's Steam ID. Steam sees a request
for an image and your IP address, as any website would.

**Steam's public app search.** For a game installed somewhere other than Steam,
Shelf asks `steamcommunity.com` whether Steam has a game by that name, so it can
use Steam's artwork. **This means the name of that game is sent to Steam.** No
identifier accompanies it, and it happens once per game — the result is cached
locally and not asked again.

**GitHub.** Shelf checks this repository for new releases and for the
announcements shown in the bell menu. GitHub sees your IP address and which
version you are running.

If you never launch Shelf while online, none of the above happens.

## What never leaves

- Your list of installed games and applications
- Which games you play and when
- Your collections, hidden items and settings
- Any background image you choose, which is copied into Shelf's own folder
- Anything about your hardware, accounts or files

## Removing everything

Uninstalling Shelf through Windows removes the application. Your library file
and cached artwork remain at `%APPDATA%\Shelf` so that reinstalling keeps your
collections; delete that folder to remove them.

## Changes

This file is versioned in the repository alongside the code, so any change to
it is a visible commit in the project's history.
