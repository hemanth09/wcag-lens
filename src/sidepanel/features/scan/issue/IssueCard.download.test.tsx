/**
 * The on-device download completing. Kept in its own file because the on-device
 * engine caches its model session for the life of the module.
 */
import { screen } from '@testing-library/react';
import { labelIssue } from '@/test/fixtures';
import { renderPanel } from '@/test/render';
import { IssueCard } from './IssueCard';

vi.mock('@/platform/scanner');
vi.mock('@/platform/storage');

afterEach(() => {
  delete (globalThis as Record<string, unknown>).LanguageModel;
});

it('moves focus to the answer once the download finishes and the AI replies', async () => {
  let finishDownload!: () => void;
  const session = {
    clone: async () => ({
      prompt: async () => '{"explanation":"Add a label.","whoIsAffected":"Screen reader users","fixedCode":"<label>"}',
      destroy: () => undefined,
    }),
  };
  (globalThis as Record<string, unknown>).LanguageModel = {
    availability: async () => 'downloadable',
    create: () => new Promise((resolve) => (finishDownload = () => resolve(session))),
  };
  const { user } = renderPanel(<IssueCard issue={labelIssue} tabId={7} />);
  await user.click(screen.getByRole('button', { name: /Form elements must have labels/ }));
  await user.click(screen.getByRole('button', { name: 'Explain & fix' }));
  await user.click(await screen.findByRole('button', { name: 'Download and explain' }));
  expect(await screen.findByRole('button', { name: 'Cancel' })).toHaveFocus();

  finishDownload();

  const fix = await screen.findByRole('region', { name: 'Suggested fix' });
  expect(screen.getByText('On-device AI · private')).toBeVisible();
  await vi.waitFor(() => expect(fix).toHaveFocus()); // Not "Ask again".
  expect(screen.getByRole('button', { name: 'Ask again' })).toBeVisible();
});
