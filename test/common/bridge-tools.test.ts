// host-only keeps DSH's shell runtimes usable: AGY's built-in `run_command`
// never reaches the DSH sandbox, workspace policy or background-job control.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bridgeAllows, COMMAND_SHELL_TOOLS, INTERNAL_TOOL_NAMES, SHELL_TOOLS } from '../../src/common/bridge-tools.ts'

const SHELLS = ['bash', 'pwsh', 'sh', 'shell', 'job_list', 'job_output', 'job_kill']
const BLOCKED = [
  'read', 'read_image', 'write', 'edit', 'apply_patch', 'glob', 'grep', 'ls',
  'run_command', 'execute_command', 'terminal_open', 'terminal_signal',
  'read_file', 'write_file', 'grep_search',
]

test('host-only exposes the DSH shell tools and keeps file, search and AGY duplicates hidden', () => {
  const allows = bridgeAllows('host-only', '')
  for (const name of SHELLS) assert.equal(allows(name), true, `${name} must be reachable over the bridge`)
  for (const name of BLOCKED) assert.equal(allows(name), false, `${name} must stay hidden`)
  assert.deepEqual([...SHELL_TOOLS].sort(), [...SHELLS].sort())
  assert.deepEqual([...COMMAND_SHELL_TOOLS].sort(), ['bash', 'pwsh', 'sh', 'shell'])
  assert.equal(COMMAND_SHELL_TOOLS.has('job_list'), false, 'job control is not a command shell')
})

test('scope all exposes every host tool except the bridge-internal names', () => {
  const allows = bridgeAllows('all', '')
  for (const name of ['read', 'bash', 'pwsh', 'run_command', 'terminal_open']) assert.equal(allows(name), true, name)
})

test('bridge-internal tool names are hidden in every scope', () => {
  for (const scope of ['all', 'host-only'] as const) {
    const allows = bridgeAllows(scope, '')
    for (const name of INTERNAL_TOOL_NAMES) assert.equal(allows(name), false, `${scope}: ${name}`)
  }
})

test('a non-empty allowlist still bounds the shell exception', () => {
  const allows = bridgeAllows('host-only', 'pwsh, job_list')
  assert.equal(allows('pwsh'), true)
  assert.equal(allows('job_list'), true, 'entries are trimmed')
  assert.equal(allows('bash'), false, 'a listed sibling does not widen the set')
  assert.equal(allows('read'), false)
  const file = bridgeAllows('all', 'read')
  assert.equal(file('read'), true)
  assert.equal(file('bash'), false, 'scope all never overrides an explicit allowlist')
})
