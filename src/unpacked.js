/**
 * Resolve a path that an external process has to be able to open.
 *
 * In a packaged build our files live inside app.asar, which is a virtual
 * filesystem only Node and Electron understand - PowerShell handed a path
 * into it simply finds nothing, and fails quietly. Anything spawned outside
 * Electron therefore has to be listed in the build's asarUnpack globs and
 * read from app.asar.unpacked instead.
 *
 * In development there is no archive and the path is already correct.
 */
export function unpackedPath(path) {
  return path.replace(/app\.asar([\\/])/, 'app.asar.unpacked$1');
}
