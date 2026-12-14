import { translate } from '@/i18n/i18n'
import { translateSearchKeyword } from '../../search/settings-search-keywords'

export const AGENT_ALIASES_SECTION_ID = 'agent-aliases'

export function getAgentAliasesSearchEntry() {
  return {
    targetSectionId: AGENT_ALIASES_SECTION_ID,
    title: translate('settings.agents.aliases.title', 'Agent aliases'),
    description: translate(
      'settings.agents.aliases.description',
      'Launch an agent through a wrapper or custom command while keeping its models, permissions, and Chat UI support.'
    ),
    keywords: [
      ...translateSearchKeyword('settings.agents.aliases.title', 'Agent aliases'),
      ...translateSearchKeyword('auto.components.settings.agents.search.96ba2373b6', 'agent'),
      ...translateSearchKeyword('auto.components.settings.agents.search.167daeb5e9', 'command'),
      ...translateSearchKeyword('settings.agents.aliases.searchWrapper', 'wrapper'),
      ...translateSearchKeyword('settings.agents.aliases.searchAlias', 'alias')
    ]
  }
}
