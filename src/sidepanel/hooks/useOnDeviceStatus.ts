import { useEffect, useState } from 'react';
import { onDeviceStatus, onStatusChange, type OnDeviceStatus } from '@/ai/onDevice';

/**
 * Whether Chrome's built-in Gemini Nano can be used on this device. Checked when
 * the component mounts, and again whenever a download starts or finishes, so a
 * badge that stays on screen never goes out of date.
 */
export function useOnDeviceStatus(): OnDeviceStatus {
  const [status, setStatus] = useState<OnDeviceStatus>('unavailable');

  useEffect(() => {
    let active = true;
    const check = async () => {
      // onDeviceStatus() never throws: it reports 'unavailable' instead.
      const next = await onDeviceStatus();
      if (active) setStatus(next);
    };
    void check();
    const unsubscribe = onStatusChange(() => void check());
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return status;
}
