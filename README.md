# Shelf

One shelf for every game you own, arranged however you want.

Games end up scattered across Steam, Epic, the Xbox app, and a few loose
installers, and none of those launchers will show you the others. Shelf scans
all of them, puts every game in one grid, and lets you organize it your own way
instead of by whoever happens to be selling it.

## Status

Early. The scanner works; the UI is being built.

**Working now**

- Steam — reads `libraryfolders.vdf` and `appmanifest_*.acf`, including games on
  secondary drives. Pulls install size and last-played time.
- Epic — reads the launcher's `.item` manifests. Filters out DLC and plugins,
  which Epic lists alongside actual games.
- Xbox / Microsoft Store — enumerates `C:\XboxGames` and resolves each one to a
  launch AUMID via the shell.
- Ubisoft, Riot, Rockstar, Roblox — none of these publish a readable library
  format, but all of them register an uninstaller, and that uninstaller carries
  the ID the launcher needs to *start* the game. Siege's uninstall string ends
  in `uplay://uninstall/635`, so it launches with `uplay://launch/635/0`.

Each source is scanned independently, so one broken launcher doesn't take the
whole scan down with it. Titles that appear in more than one place — Steam
games also register uninstallers — are attributed to whichever scanner has the
better metadata.

**Next**

- Grid UI with cover art
- Custom collections — arrange games into your own groups
- Hide entries you don't want on the shelf

## Try the scanner

```
node scan-test.mjs
```

Prints every game it finds, with source, size, and last-played date.

## Built with

Node 24, Electron, React. Windows only for now — the scanners read
Windows-specific launcher paths and the registry.
