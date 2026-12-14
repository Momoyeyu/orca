import { describe, expect, it } from 'vitest'
import {
  activeAgentCommandAlias,
  agentCommandAliasesFor,
  findAgentCommandAlias,
  MAX_AGENT_COMMAND_ALIASES,
  normalizeAgentCommandAliases,
  slugifyAgentCommandAliasId,
  validateAgentCommandAlias,
  type AgentCommandAlias
} from './agent-command-aliases'
import {
  agentLaunchSettingsMutationUpdates,
  projectAgentLaunchSettings,
  type AgentLaunchSettingsSource
} from '../choices/agent-launch-settings'

const sample: AgentCommandAlias = {
  id: 'claude-wrapper',
  label: 'Claude (wrapper)',
  baseAgent: 'claude',
  command: 'my-wrapper claude'
}

describe('validateAgentCommandAlias', () => {
  it('trims fields, generates a slug id, and avoids built-in agent ids', () => {
    const generated = validateAgentCommandAlias(
      { label: '  Claude (wrapper)  ', baseAgent: 'claude', command: '  my-wrapper claude  ' },
      [],
      'linux'
    )
    expect(generated).toEqual({ ok: true, alias: sample })

    const colliding = validateAgentCommandAlias(
      { label: 'Claude', baseAgent: 'claude', command: 'my-wrapper claude' },
      [],
      'linux'
    )
    expect(colliding).toEqual({
      ok: true,
      alias: {
        id: 'alias-claude',
        label: 'Claude',
        baseAgent: 'claude',
        command: 'my-wrapper claude'
      }
    })

    expect(slugifyAgentCommandAliasId('blank', 'my-wrapper claude', [])).toBe('alias-blank')
    expect(slugifyAgentCommandAliasId('Claude (wrapper)', 'my-wrapper claude', [sample])).toBe(
      'claude-wrapper-2'
    )
    expect(slugifyAgentCommandAliasId('///', '/opt/bin/wrapper-cli.sh codex', [])).toBe(
      'wrapper-cli'
    )
  })

  it('rejects shell injection, control characters, invalid agents, and duplicate ids', () => {
    for (const command of [
      'my-wrapper claude; rm -rf ~',
      'my-wrapper claude | cat',
      'my-wrapper claude && calc',
      'my-wrapper $(whoami) claude',
      'my-wrapper `id` claude',
      'my-wrapper claude\nwhoami',
      'my-wrapper claude\0',
      'my-wrapper * claude',
      'FOO=bar my-wrapper claude',
      '   '
    ]) {
      expect(
        validateAgentCommandAlias({ label: 'Bad', baseAgent: 'claude', command }, [], 'linux').ok,
        command
      ).toBe(false)
    }

    expect(
      validateAgentCommandAlias(
        { label: 'Line\nbreak', baseAgent: 'claude', command: 'my-wrapper claude' },
        []
      ).ok
    ).toBe(false)
    expect(
      validateAgentCommandAlias(
        { label: 'x'.repeat(61), baseAgent: 'claude', command: 'my-wrapper claude' },
        []
      ).ok
    ).toBe(false)
    expect(
      validateAgentCommandAlias(
        JSON.parse(
          '{"label":"Bad agent","baseAgent":"not-an-agent","command":"my-wrapper claude"}'
        ),
        []
      ).ok
    ).toBe(false)
    expect(
      validateAgentCommandAlias(
        { id: 'claude', label: 'Reserved', baseAgent: 'claude', command: 'my-wrapper claude' },
        []
      ).ok
    ).toBe(false)
    expect(validateAgentCommandAlias({ ...sample, id: 'claude-wrapper-2' }, [sample]).ok).toBe(true)
    expect(validateAgentCommandAlias(sample, [sample]).ok).toBe(false)
  })
})

describe('normalizeAgentCommandAliases', () => {
  it('drops malformed or duplicate entries and caps the list', () => {
    expect(normalizeAgentCommandAliases('corrupt')).toEqual([])
    expect(normalizeAgentCommandAliases(null)).toEqual([])
    const extra = Array.from({ length: MAX_AGENT_COMMAND_ALIASES + 5 }, (_, i) => ({
      id: `alias-${i}`,
      label: `Alias ${i}`,
      baseAgent: 'codex',
      command: 'my-wrapper codex'
    }))
    const normalized = normalizeAgentCommandAliases(
      [
        null,
        42,
        { id: '', label: 'No id', baseAgent: 'claude', command: 'my-wrapper claude' },
        { id: 'bad', label: 'Injected', baseAgent: 'claude', command: 'my-wrapper; whoami' },
        sample,
        { ...sample, label: 'Duplicate id' },
        ...extra
      ],
      'linux'
    )
    expect(normalized[0]).toEqual(sample)
    expect(normalized).toHaveLength(MAX_AGENT_COMMAND_ALIASES)
  })

  it('finds aliases by id, base agent, and active command override', () => {
    const codexAlias: AgentCommandAlias = {
      id: 'wrapper-codex',
      label: 'Codex (wrapper)',
      baseAgent: 'codex',
      command: 'my-wrapper codex'
    }
    const aliases = [sample, codexAlias]
    expect(findAgentCommandAlias(aliases, 'wrapper-codex')).toEqual(codexAlias)
    expect(findAgentCommandAlias(aliases, null)).toBeUndefined()
    expect(agentCommandAliasesFor(aliases, 'claude')).toEqual([sample])
    expect(activeAgentCommandAlias(aliases, 'claude', { claude: '  my-wrapper claude ' })).toEqual(
      sample
    )
    expect(
      activeAgentCommandAlias(aliases, 'claude', { claude: '/usr/local/bin/claude' })
    ).toBeUndefined()
  })
})

describe('agent launch settings alias mutations', () => {
  const settings: AgentLaunchSettingsSource = {
    agentCmdOverrides: { claude: 'my-wrapper claude', codex: '/opt/custom-codex' },
    agentAliases: [sample]
  }

  it('upserts on alias-save, applies the override when asked, and throws on invalid input', () => {
    const saved = agentLaunchSettingsMutationUpdates(
      { agentAliases: [] },
      {
        type: 'alias-save',
        alias: { label: 'Claude (wrapper)', baseAgent: 'claude', command: 'my-wrapper claude' },
        apply: true
      },
      'linux'
    )
    expect(saved).toEqual({
      agentAliases: [sample],
      agentCmdOverrides: { claude: 'my-wrapper claude' }
    })

    const edited = agentLaunchSettingsMutationUpdates(
      { agentAliases: [sample], agentCmdOverrides: { claude: '/usr/bin/claude' } },
      {
        type: 'alias-save',
        alias: { ...sample, label: 'Renamed' },
        apply: false
      },
      'linux'
    )
    expect(edited).toEqual({ agentAliases: [{ ...sample, label: 'Renamed' }] })

    expect(() =>
      agentLaunchSettingsMutationUpdates(
        saved,
        {
          type: 'alias-save',
          alias: { ...sample, command: 'my-wrapper claude; whoami' }
        },
        'linux'
      )
    ).toThrow()
  })

  it('keeps an active alias applied when its command is edited with apply: false', () => {
    const editedCommand = agentLaunchSettingsMutationUpdates(
      settings,
      {
        type: 'alias-save',
        alias: { ...sample, command: 'my-wrapper claude --verbose' },
        apply: false
      },
      'linux'
    )
    expect(editedCommand).toEqual({
      agentAliases: [{ ...sample, command: 'my-wrapper claude --verbose' }],
      agentCmdOverrides: { claude: 'my-wrapper claude --verbose', codex: '/opt/custom-codex' }
    })

    const editedBaseAgent = agentLaunchSettingsMutationUpdates(
      settings,
      {
        type: 'alias-save',
        alias: { ...sample, baseAgent: 'codex', command: 'my-wrapper codex' }
      },
      'linux'
    )
    expect(editedBaseAgent).toEqual({
      agentAliases: [{ ...sample, baseAgent: 'codex', command: 'my-wrapper codex' }],
      agentCmdOverrides: { codex: 'my-wrapper codex' }
    })
  })

  it('clears the active override on alias-delete but preserves manual overrides', () => {
    const deletedActive = agentLaunchSettingsMutationUpdates(
      settings,
      { type: 'alias-delete', id: sample.id },
      'linux'
    )
    expect(deletedActive).toEqual({
      agentAliases: [],
      agentCmdOverrides: { codex: '/opt/custom-codex' }
    })

    const deletedInactive = agentLaunchSettingsMutationUpdates(
      { ...settings, agentCmdOverrides: { claude: '/usr/bin/claude' } },
      { type: 'alias-delete', id: sample.id },
      'linux'
    )
    expect(deletedInactive).toEqual({ agentAliases: [] })
  })

  it('unapplies only overrides that match a saved alias', () => {
    expect(
      agentLaunchSettingsMutationUpdates(
        settings,
        { type: 'alias-unapply', agent: 'claude' },
        'linux'
      )
    ).toEqual({ agentCmdOverrides: { codex: '/opt/custom-codex' } })
    expect(
      agentLaunchSettingsMutationUpdates(
        settings,
        { type: 'alias-unapply', agent: 'codex' },
        'linux'
      )
    ).toEqual({})
    expect(projectAgentLaunchSettings(settings, 'linux').agentAliases).toEqual([sample])
  })
})
