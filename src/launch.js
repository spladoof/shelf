import { spawn } from 'node:child_process';

const isExecutable = (target) => /\.exe$/i.test(target);

/**
 * Start a game and detach from it, so closing Shelf never closes the game.
 *
 * Targets come in three shapes: a plain executable (Rockstar), an executable
 * plus arguments (Riot), or a URI the shell already knows how to open -
 * steam://, uplay://, com.epicgames.launcher://, shell:AppsFolder\..., https://.
 * Explorer resolves all of the URI forms, including shell: paths that `start`
 * handles inconsistently.
 */
export function launchGame(game) {
  if (!game.launch) throw new Error(`No launch target for ${game.name}`);

  const [command, args] = isExecutable(game.launch)
    ? [game.launch, game.launchArgs ?? []]
    : ['explorer.exe', [game.launch]];

  const child = spawn(command, args, {
    detached: true,
    stdio: 'ignore',
    cwd: isExecutable(game.launch) ? (game.installDir ?? undefined) : undefined,
  });

  child.unref();
  return child.pid;
}
