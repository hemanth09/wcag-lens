import type { OnDeviceStatus } from '@/ai/onDevice';
import type { Settings } from '@/core/types';

/** One line telling the user which engine "Explain & fix" will use. */
export function aiBadgeText(settings: Pick<Settings, 'aiMode' | 'claudeApiKey'>, aiStatus: OnDeviceStatus): string {
  if (settings.aiMode === 'off') return 'AI off: using built-in guidance';
  if (settings.aiMode === 'claude') {
    return settings.claudeApiKey ? 'AI: Claude (your API key)' : 'AI: Claude selected, but no key added';
  }
  if (aiStatus === 'available') return 'AI: on-device (private)';
  if (aiStatus === 'downloadable' || aiStatus === 'downloading') return 'AI: on-device model downloads on first use';
  return 'On-device AI unavailable: using built-in guidance';
}
