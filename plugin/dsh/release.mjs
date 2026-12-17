// Offline lock preparation and read-only verification. Neither operation publishes anything.
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { assetName, assetURL, download, targets } from './runtime.mjs'

const metadata = name => readFile(new URL(name, import.meta.url), 'utf8').then(JSON.parse)
const repo = 'PixVerseAI/enterprise'
const path = 'plugin/dsh'

export async function makeLock(directory, version) {
  const lock = { version, assets: {} }
  for (const target of targets) {
    const file = join(directory, assetName(target))
    const info = JSON.parse(await readFile(file + '.json', 'utf8'))
    const bytes = await readFile(file)
    const { size, sha256, tree } = info
    if (info.platform !== target || info.version !== version || bytes.length !== size
        || createHash('sha256').update(bytes).digest('hex') !== sha256)
      throw Error('Mismatched release artifact: ' + target)
    lock.assets[target] = { size, sha256, tree }
    assetURL(lock, target)
  }
  return lock
}

export async function makeIndex(commit, pkg, lock) {
  if (!/^[a-f0-9]{40}$/.test(commit)) throw Error('Expected a full public GitHub commit SHA')
  if (pkg.version !== lock.version || pkg.name !== '@pixverse-ai/dsh-pixverse'
      || pkg.dependencies || pkg.optionalDependencies || !pkg.engines?.dsh)
    throw Error('Check the plugin version, DSH compatibility and runtime lock')
  for (const target of targets) assetURL(lock, target)
  // Compare with the exported commit, which differs from the internal source commit.
  for (const [file, local] of [['package.json', pkg], ['runtime-lock.json', lock]]) {
    const response = await fetch('https://raw.githubusercontent.com/' + repo + '/' + commit + '/' + path + '/' + file,
      { redirect: 'error', signal: AbortSignal.timeout(30000) })
    if (!response.ok || JSON.stringify(await response.json()) !== JSON.stringify(local))
      throw Error('Public commit does not match ' + file)
  }
  for (const target of targets) await download(assetURL(lock, target), lock.assets[target])
  return {
    format: 1, title: 'PixVerse Enterprise',
    plugins: [{
      name: pkg.name, title: 'PixVerse', author: 'PixVerse', description: pkg.description,
      homepage: 'https://github.com/' + repo + '/tree/' + commit + '/' + path,
      versions: [{
        version: pkg.version, engines: pkg.engines, publishTimestamp: Math.floor(Date.now() / 1000),
        source: { type: 'git', url: 'https://github.com/' + repo + '.git', commit, path },
      }],
    }],
  }
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const [command, input, output] = process.argv.slice(2)
  if (!['lock', 'index'].includes(command) || !input || !output)
    throw Error('Usage: node release.mjs lock <assets-dir> <lock-file> | index <public-commit> <index-file>')
  const pkg = await metadata('package.json')
  const result = command === 'lock' ? await makeLock(input, pkg.version)
    : await makeIndex(input, pkg, await metadata('runtime-lock.json'))
  await writeFile(output, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' })
}
