import { execFileSync } from 'node:child_process'
import { lstatSync, readFileSync, realpathSync, renameSync, unlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))

export function buildRuntime(entry, pkg, temp) {
  // A fresh onefile extraction triggers Rosetta translation on every tool call.
  const intel = process.platform === 'darwin' && process.arch === 'x64'
  const bin = join(pkg, 'bin')
  const dist = intel ? join(temp, 'dist') : bin
  execFileSync(process.env.PYTHON || 'python3', [
    '-m', 'PyInstaller', intel ? '--onedir' : '--onefile', '--log-level', 'WARN',
    // Windows pipes default to the system code page, which may not encode CLI help.
    ...(process.platform === 'win32' ? ['--python-option', 'X utf8'] : []),
    '--add-data', join(root, 'cli/schemas.json') + ':cli',
    '--collect-data', 'jsonschema_specifications', '--collect-data', 'certifi',
    '--paths', root, '--name', 'pixverse-runtime', '--specpath', temp,
    '--distpath', dist, '--workpath', join(temp, 'build'), entry,
  ], { cwd: root, stdio: 'inherit' })
  if (intel) {
    renameSync(join(dist, 'pixverse-runtime'), bin)
    // The release archive contains regular files only. Keep the bootloader's library.
    const library = join(bin, '_internal', 'Python')
    if (lstatSync(library, { throwIfNoEntry: false })?.isSymbolicLink()) {
      const source = realpathSync(library)
      if (!source.startsWith(realpathSync(bin) + '/')) throw new Error('Unexpected external Python link')
      renameSync(source, library)
    }
    // PyInstaller creates three framework aliases, including a now-dangling Python link.
    for (const name of ['Python', 'Resources', 'Versions/Current']) {
      const alias = join(bin, '_internal', 'Python.framework', name)
      if (lstatSync(alias, { throwIfNoEntry: false })?.isSymbolicLink()) unlinkSync(alias)
    }
  }
  const binary = join(bin, process.platform === 'win32' ? 'pixverse-runtime.exe' : 'pixverse-runtime')
  if (process.platform === 'darwin') {
    execFileSync('lipo', [binary, '-verify_arch', intel ? 'x86_64' : 'arm64'])
  } else if (process.platform === 'win32') {
    const exe = readFileSync(binary)
    const pe = exe.readUInt32LE(0x3c)
    if (exe.readUInt32LE(pe) !== 0x4550 || exe.readUInt16LE(pe + 4) !== 0x8664) {
      throw new Error('Expected an x64 Windows runtime')
    }
  }
  return binary
}
