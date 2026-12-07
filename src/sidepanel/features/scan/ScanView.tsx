import { toMarkdownReport } from '@/core/report/markdownReport';
import { Notice } from '../../components/Notice';
import { useAnnounce } from '../../context/AnnouncerContext';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import { NeedsPermissionNotice, NoAccessNotice } from './AccessNotices';
import { AiBadge } from './AiBadge';
import { EmptyState } from './EmptyState';
import { ScanResults } from './ScanResults';
import { useScan } from './useScan';

export function ScanView() {
  const { status, scan, runScan, grantSiteAndScan, grantAllSitesAndScan } = useScan();
  const announce = useAnnounce();
  const { copy } = useCopyToClipboard();

  const copyReport = async () => {
    if (!scan) return;
    const copied = await copy(toMarkdownReport(scan.result));
    announce(copied ? 'Report copied to clipboard as Markdown.' : 'The report could not be copied. Try again.');
  };

  const scanning = status.kind === 'scanning';

  return (
    <main>
      <div className="scan-bar">
        <button type="button" className="primary" onClick={runScan} disabled={scanning}>
          {scanning ? 'Scanning…' : scan ? 'Scan again' : 'Scan this page'}
        </button>
        {scan && (
          <button type="button" className="secondary" onClick={copyReport}>
            Copy report
          </button>
        )}
      </div>

      <AiBadge />

      {status.kind === 'needs-permission' && (
        <NeedsPermissionNotice url={status.url} onAllow={() => grantSiteAndScan(status.url)} />
      )}
      {status.kind === 'no-access' && <NoAccessNotice onAllowAll={grantAllSitesAndScan} />}
      {status.kind === 'error' && (
        <Notice variant="error" alert>
          {status.message}
        </Notice>
      )}
      {status.kind === 'idle' && !scan && <EmptyState />}
      {scan && <ScanResults key={scan.result.scannedAt} scan={scan} />}
    </main>
  );
}
