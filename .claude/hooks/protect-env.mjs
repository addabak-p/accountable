// PreToolUse hook: blocks edits to .env, which holds the user's secrets. Exit code 2
// stops the tool call, with whatever is on stderr as the reason.
//
// The file tools name their file, so those are blocked for certain. A shell command can
// only be judged by its text: this catches the usual ways to write a file, not a script
// that writes .env without the command naming it.
import { readFileSync, realpathSync } from 'node:fs'
import { basename } from 'node:path'

// Windows ignores case, trailing dots and spaces, and a `::$DATA` suffix.
const isEnvName = (path) => /^\.env[. ]*(::\$data)?$/i.test(basename(path))

function isEnvFile(path) {
  if (isEnvName(path)) return true
  try {
    return isEnvName(realpathSync(path)) // a link to .env
  } catch {
    return false // a new file
  }
}

// `.env` as a whole file name, so not `.env.example`, `my.env` or `process.env`.
const ENV = String.raw`(?<![\w.*-])\.env(?![\w*-]|\.\w)`
const NAMES_ENV = new RegExp(ENV, 'i')
const REDIRECTS_TO_ENV = new RegExp(String.raw`>[>|]?\s*("[^"]*|'[^']*|[^\s;|&<>]*)${ENV}`, 'i')
const WRITES_FILES = new RegExp(
  String.raw`(^|[\s('"/\\])(` +
    [
      'tee|cp|mv|rm|ln|dd|touch|truncate|install|unlink|shred|patch|rsync',
      'copy|move|del|erase|ren|rename|copy-item|move-item|remove-item|rename-item|new-item',
      'set-content|add-content|clear-content|out-file|tee-object|sc|ac|clc|ni|ri|mi|cpi',
      String.raw`(sed|perl)(\.exe)?\s(.*\s)?-\w*i\S*`,
      String.raw`git\s(.*\s)?(checkout|restore|clean|rm|mv)`,
      String.raw`(python[\d.]*|py|node|ruby|perl|deno|bun)(\.exe)?\s(.*\s)?(-c|-e|--eval|-)`,
    ].join('|') +
    String.raw`)(\.exe)?(?=\s|$)|open\(.*,.*['"][wax+]|\.(write|append)\w*\(|::(write|append|create|delete|move|copy)`,
  'i',
)

function writesEnv(command) {
  if (REDIRECTS_TO_ENV.test(command)) return true
  return command.split(/&&|\|\||[;|\n]/).some((part) => NAMES_ENV.test(part) && WRITES_FILES.test(part))
}

const { tool_input: input } = JSON.parse(readFileSync(0, 'utf8'))
const path = input.file_path ?? input.notebook_path
const blocked = path ? isEnvFile(path) : writesEnv(input.command ?? '')

if (blocked) {
  console.error(
    "Blocked: .env holds the user's secrets, so don't edit it by any means. Tell the user what to change instead.",
  )
  process.exit(2)
}
