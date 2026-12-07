import type { Ref } from 'react';
import type { FixSuggestion } from '@/core/types';
import { useAnnounce } from '../../../context/AnnouncerContext';
import { useCopyToClipboard } from '../../../hooks/useCopyToClipboard';

const SOURCE_LABEL: Record<FixSuggestion['source'], string> = {
  library: 'Built-in guidance',
  'on-device': 'On-device AI · private',
  claude: 'Claude · your API key',
};

const COPY_LABEL = { idle: 'Copy fix', copied: 'Copied', failed: 'Copy failed' } as const;

/**
 * A suggested fix, always labelled with where it came from. AI output is shown
 * as plain text only (never as HTML), so a hostile page can't inject markup.
 */
export function FixView({ fix, ref }: { fix: FixSuggestion; ref?: Ref<HTMLElement> }) {
  const { state, copy } = useCopyToClipboard();
  const announce = useAnnounce();

  const copyFix = async (code: string) => {
    const copied = await copy(code);
    announce(copied ? 'Fix copied to clipboard.' : 'The fix could not be copied. Try again.');
  };
  const { fixedCode } = fix;

  return (
    // tabIndex -1 lets focus move here when the button that asked for it goes away.
    <section className="fix" aria-label="Suggested fix" ref={ref} tabIndex={-1}>
      {fix.notice && <p className="fix-notice">{fix.notice}</p>}
      <p className="fix-source">{SOURCE_LABEL[fix.source]}</p>
      <p>{fix.explanation}</p>
      {fix.whoIsAffected && (
        <p>
          <strong>Who this affects:</strong> {fix.whoIsAffected}
        </p>
      )}
      {fixedCode && (
        <>
          <pre className="snippet fixed">
            <code>{fixedCode}</code>
          </pre>
          <button type="button" className="secondary small-btn" onClick={() => copyFix(fixedCode)}>
            {COPY_LABEL[state]}
          </button>
        </>
      )}
      {fix.source !== 'library' && <p className="small">AI suggestions can be wrong. Check the fix before you use it.</p>}
    </section>
  );
}
