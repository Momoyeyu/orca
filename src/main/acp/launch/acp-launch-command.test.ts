import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  acpLaunchSpecForAccount,
  findHostProgram,
  resolveAcpLaunchCommand,
  resolveAcpLaunchCommandAsync
} from './acp-launch-command'
import { prepareAcpLaunch } from './acp-structured-launch-preparation'
import { ANTIGRAVITY_LAUNCH_SPEC } from '../../antigravity/antigravity-acp-launch-spec'
import { antigravityHostAccountHome } from '../../antigravity/antigravity-host-acp'
import {
  agyOrcaHomeArgs,
  antigravityAgyOrcaAccountHome
} from '../../antigravity/antigravity-agy-orca-home'
import { KIRO_LAUNCH_SPEC } from '../../kiro/kiro-acp-launch-spec'
import { DSH_LAUNCH_SPEC } from '../../dsh/dsh-acp-launch-spec'

describe('findHostProgram', () => {
  it('keeps /mnt/<drive> paths on native Linux', async () => {
    const found = await findHostProgram('agy', { PATH: '/mnt/d/tools/bin:/usr/bin' }, [], {
      guestWindowsDriveMounts: [],
      isWslGuest: false,
      resolveCommand: async (_cmd, opts) => {
        const dirs = (opts?.pathEnv ?? '').split(':')
        return dirs.includes('/mnt/d/tools/bin') ? '/mnt/d/tools/bin/agy' : 'agy'
      }
    })
    expect(found).toBe('/mnt/d/tools/bin/agy')
  })

  it('skips Windows drive mounts in WSL and falls through to a Linux binary', async () => {
    const found = await findHostProgram(
      'agy',
      { PATH: '/mnt/c/Users/dev/bin:/usr/local/bin', WSL_DISTRO_NAME: 'Ubuntu' },
      [],
      {
        guestWindowsDriveMounts: ['/mnt/c'],
        isWslGuest: true,
        resolveCommand: async (_cmd, opts) => {
          const dirs = (opts?.pathEnv ?? '').split(':')
          if (dirs.includes('/mnt/c/Users/dev/bin')) {
            return '/mnt/c/Users/dev/bin/agy'
          }
          return dirs.includes('/usr/local/bin') ? '/usr/local/bin/agy' : 'agy'
        }
      }
    )
    expect(found).toBe('/usr/local/bin/agy')
  })

  it('rejects a /mnt/<drive> binary in a WSL guest without mount metadata', async () => {
    const found = await findHostProgram(
      'agy',
      { PATH: '/mnt/c/Users/dev/bin', WSL_DISTRO_NAME: 'Ubuntu' },
      [],
      {
        guestWindowsDriveMounts: [],
        isWslGuest: true,
        resolveCommand: async () => '/mnt/c/Users/dev/bin/agy'
      }
    )
    expect(found).toBeNull()
  })
})

describe('prepareAcpLaunch with a kept relay', () => {
  it('downgrades to kept-only when a kept agent loses its managed runtime or login prep fails', async () => {
    const prepare = vi.fn(async () => {
      throw new Error('login failed')
    })
    const missingRuntime = await prepareAcpLaunch(
      async () => ({
        command: 'agy',
        env: {},
        spec: { command: 'agy', managedRuntime: { label: 'Antigravity' }, account: { prepare } },
        kept: 'running' as const
      }),
      () => {}
    )
    expect(missingRuntime.kept).toBe('only')
    expect(prepare).not.toHaveBeenCalled()

    const failedLogin = await prepareAcpLaunch(
      async () => ({
        command: '/usr/local/bin/agy',
        env: {},
        spec: { command: 'agy', account: { prepare } },
        kept: 'running' as const
      }),
      () => {}
    )
    expect(failedLogin.kept).toBe('only')
    expect(prepare).toHaveBeenCalledTimes(1)

    await expect(
      prepareAcpLaunch(
        async () => ({
          command: '/usr/local/bin/agy',
          env: {},
          spec: { command: 'agy', account: { prepare } }
        }),
        () => {}
      )
    ).rejects.toThrow('login failed')
  })
})

describe('resolveAcpLaunchCommand with explicit Command overrides', () => {
  const tempDirs: string[] = []

  function writeExecutable(dir: string, name: string): string {
    const filename = process.platform === 'win32' ? `${name}.cmd` : name
    const filePath = join(dir, filename)
    writeFileSync(filePath, process.platform === 'win32' ? '@echo off\r\n' : '#!/bin/sh\n')
    if (process.platform !== 'win32') {
      chmodSync(filePath, 0o755)
    }
    return filePath
  }

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop()
      if (dir) {
        rmSync(dir, { recursive: true, force: true })
      }
    }
  })

  it('runs wrapper + prefixArgs before ACP subcommand args, even for backend-pinned homes', async () => {
    const root = mkdtempSync(join(tmpdir(), 'orca-acp-override-'))
    tempDirs.push(root)
    const binDir = join(root, 'bin')
    mkdirSync(binDir, { recursive: true })
    const wrapperPath = writeExecutable(binDir, 'my-wrapper')
    const env = { HOME: root, PATH: binDir }

    const hostSpec = acpLaunchSpecForAccount(
      ANTIGRAVITY_LAUNCH_SPEC,
      antigravityHostAccountHome(root)
    )
    const orcaAccountHome = antigravityAgyOrcaAccountHome(root)
    const orcaHomeSpec = acpLaunchSpecForAccount(ANTIGRAVITY_LAUNCH_SPEC, orcaAccountHome)
    const cases = [
      { spec: hostSpec, agent: 'antigravity', cli: 'agy', expectedArgs: ['acp'] },
      {
        spec: orcaHomeSpec,
        agent: 'antigravity',
        cli: 'agy',
        expectedArgs: ['acp', ...agyOrcaHomeArgs(orcaAccountHome)]
      },
      {
        spec: KIRO_LAUNCH_SPEC,
        agent: 'kiro',
        cli: 'kiro-cli',
        expectedArgs: ['acp', '--agent-engine', 'v3', '--auth-method', 'cli']
      }
    ] as const

    for (const { spec, agent, cli, expectedArgs } of cases) {
      const commandSettings = { agentCmdOverrides: { [agent]: `my-wrapper ${cli}` } }
      const syncResolved = resolveAcpLaunchCommand(spec, env, {
        commandSettings,
        homePath: root,
        dataDirectory: null
      })
      const asyncResolved = await resolveAcpLaunchCommandAsync(spec, env, {
        commandSettings,
        homePath: root,
        dataDirectory: null
      })
      expect(asyncResolved).toEqual(syncResolved)
      expect(syncResolved.command).toBe(wrapperPath)
      expect(syncResolved.prefixArgs).toEqual([cli])
      expect([
        ...syncResolved.prefixArgs,
        ...spec.args({ fullAccess: false, pluginDirs: [] })
      ]).toEqual([cli, ...expectedArgs])
    }
  })

  it('keeps stock command resolution when no override is set', () => {
    const root = mkdtempSync(join(tmpdir(), 'orca-acp-stock-'))
    tempDirs.push(root)
    const binDir = join(root, 'bin')
    mkdirSync(binDir, { recursive: true })
    const agyPath = writeExecutable(binDir, 'agy')
    const spec = acpLaunchSpecForAccount(ANTIGRAVITY_LAUNCH_SPEC, antigravityHostAccountHome(root))
    const resolved = resolveAcpLaunchCommand(
      spec,
      { HOME: root, PATH: binDir },
      { commandSettings: { agentCmdOverrides: {} }, homePath: root, dataDirectory: null }
    )
    expect(resolved).toEqual({ command: agyPath, prefixArgs: [] })
  })

  it('still ignores terminal Command overrides for DSH, whose terminal binary is dsh-tui', () => {
    const root = mkdtempSync(join(tmpdir(), 'orca-acp-dsh-'))
    tempDirs.push(root)
    const binDir = join(root, 'bin')
    mkdirSync(binDir, { recursive: true })
    const dshPath = writeExecutable(binDir, 'dsh')
    writeExecutable(binDir, 'my-wrapper')
    const resolved = resolveAcpLaunchCommand(
      DSH_LAUNCH_SPEC,
      { HOME: root, PATH: binDir },
      {
        commandSettings: { agentCmdOverrides: { dsh: 'my-wrapper dsh-tui .' } },
        homePath: root,
        dataDirectory: null
      }
    )
    expect(resolved).toEqual({ command: dshPath, prefixArgs: [] })
  })
})
