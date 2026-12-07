import { useSettings } from '../../context/SettingsContext';
import { useOnDeviceStatus } from '../../hooks/useOnDeviceStatus';
import { aiBadgeText } from './aiBadgeText';

export function AiBadge() {
  const { settings } = useSettings();
  const aiStatus = useOnDeviceStatus();
  return <p className="ai-badge">{aiBadgeText(settings, aiStatus)}</p>;
}
