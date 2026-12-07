import { act, screen } from '@testing-library/react';
import { seedStorage } from '@/platform/__mocks__/storage';
import { liveRegion, renderPanel } from '@/test/render';
import { useClaudeWait } from './ClaudeWaitContext';
import { useSettings } from './SettingsContext';

vi.mock('@/platform/storage');

/** Starts a wait and can switch AI mode, like the panel does. */
function Probe() {
  const { secondsLeft, startWait } = useClaudeWait();
  const { updateSettings } = useSettings();
  return (
    <>
      <p>left:{secondsLeft}</p>
      <button type="button" onClick={() => startWait(5)}>
        Rate limited
      </button>
      <button type="button" onClick={() => void updateSettings({ aiMode: 'off' })}>
        Use no AI
      </button>
    </>
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
});

afterEach(() => {
  vi.useRealTimers();
  seedStorage(undefined);
});

describe('ClaudeWaitProvider', () => {
  it('counts down and says when Claude can be asked again, in Claude mode', async () => {
    seedStorage({ aiMode: 'claude', claudeApiKey: 'sk-ant-test-key-123456' });
    const { user } = renderPanel(<Probe />);
    await act(async () => undefined); // Settings load.

    await user.click(screen.getByRole('button', { name: 'Rate limited' }));
    expect(screen.getByText('left:5')).toBeVisible();
    await act(async () => {
      vi.advanceTimersByTime(2_000);
    });
    expect(screen.getByText('left:3')).toBeVisible();

    await act(async () => {
      vi.advanceTimersByTime(3_000);
    });
    expect(screen.getByText('left:0')).toBeVisible();
    await vi.waitFor(() => expect(liveRegion()).toHaveTextContent('You can try AI again now.'));
  });

  it('stays quiet when the wait ends after the user left Claude mode', async () => {
    seedStorage({ aiMode: 'claude', claudeApiKey: 'sk-ant-test-key-123456' });
    const { user } = renderPanel(<Probe />);
    await act(async () => undefined);
    await user.click(screen.getByRole('button', { name: 'Rate limited' }));

    await user.click(screen.getByRole('button', { name: 'Use no AI' }));
    await act(async () => {
      vi.advanceTimersByTime(5_000);
    });

    expect(screen.getByText('left:0')).toBeVisible();
    // Announcements are written on the next animation frame, which jsdom runs on the
    // (faked) interval timer, so move the clock past a few frames before checking.
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(liveRegion()).not.toHaveTextContent('You can try AI again now.');
  });
});
