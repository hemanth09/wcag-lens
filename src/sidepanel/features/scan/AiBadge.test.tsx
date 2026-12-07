import { screen } from '@testing-library/react';
import { promptOnDevice } from '@/ai/onDevice';
import { renderPanel } from '@/test/render';
import { AiBadge } from './AiBadge';

vi.mock('@/platform/storage');

afterEach(() => {
  delete (globalThis as Record<string, unknown>).LanguageModel;
});

describe('AiBadge', () => {
  it('updates once the on-device model has downloaded, without reopening the panel', async () => {
    let status = 'downloadable';
    (globalThis as Record<string, unknown>).LanguageModel = {
      availability: async () => status,
      create: async () => {
        status = 'available'; // Chrome reports the model as ready once created.
        return { clone: async () => ({ prompt: async () => '{}', destroy: () => undefined }) };
      },
    };
    renderPanel(<AiBadge />);
    expect(await screen.findByText('AI: on-device model downloads on first use')).toBeVisible();

    await promptOnDevice('explain this');

    expect(await screen.findByText('AI: on-device (private)')).toBeVisible();
  });
});
