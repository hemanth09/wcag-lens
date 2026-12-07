import { Notice } from '../../components/Notice';

export function NeedsPermissionNotice({ url, onAllow }: { url: string; onAllow: () => void }) {
  return (
    <Notice>
      <p>
        To scan this page, WCAG Lens needs access to <strong>{new URL(url).host}</strong> only. It does not get access
        to any other site.
      </p>
      <button type="button" className="primary" onClick={onAllow}>
        Allow and scan
      </button>
    </Notice>
  );
}

export function NoAccessNotice({ onAllowAll }: { onAllowAll: () => void }) {
  return (
    <Notice alert>
      <p>
        <strong>WCAG Lens needs access to this tab.</strong> Chrome only allows it on the tab where you clicked the
        extension icon. Switching tabs or going to another site removes that access.
      </p>
      <p>Choose one:</p>
      <ol className="steps">
        <li>
          Click the <strong>WCAG Lens icon</strong> in the toolbar while you&apos;re on this page, then press{' '}
          <strong>Scan this page</strong>.
        </li>
        <li>
          Or allow WCAG Lens to scan any website you open it on. Pages are still only scanned when you press Scan, and
          nothing is uploaded.
          <div>
            <button type="button" className="secondary small-btn" onClick={onAllowAll}>
              Allow on all sites and scan
            </button>
          </div>
        </li>
      </ol>
    </Notice>
  );
}
