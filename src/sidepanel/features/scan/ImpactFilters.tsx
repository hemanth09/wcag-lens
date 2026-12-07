import { IMPACTS, type ImpactFilter } from '@/core/axe/normalize';
import type { Impact } from '@/core/types';

const LABEL: Record<Impact, string> = { critical: 'Critical', serious: 'Serious', moderate: 'Moderate', minor: 'Minor' };

export function ImpactFilters(props: {
  counts: Record<Impact, number>;
  value: ImpactFilter;
  onChange: (filter: ImpactFilter) => void;
}) {
  const { counts, value, onChange } = props;
  return (
    <div className="filters" role="group" aria-label="Filter by impact">
      <button type="button" className="chip" aria-pressed={value === 'all'} onClick={() => onChange('all')}>
        All
      </button>
      {IMPACTS.map((impact) => (
        <button
          key={impact}
          type="button"
          className={`chip ${impact}`}
          aria-pressed={value === impact}
          disabled={counts[impact] === 0}
          onClick={() => onChange(impact)}
        >
          {LABEL[impact]} {counts[impact]}
        </button>
      ))}
    </div>
  );
}
