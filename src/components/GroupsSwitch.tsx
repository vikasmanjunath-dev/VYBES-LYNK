import { useFeedEnabled } from '../hooks/useFeedEnabled';
import { useT } from '../hooks/useT';
import { useNavigate } from 'react-router-dom';
import { Segmented } from './ui/Chip';

/** Circles, Team-ups, Events, Boards, Feed and Study share one tab: this switches between them. */
export function GroupsSwitch({ current }: { current: 'circles' | 'teamups' | 'events' | 'boards' | 'feed' | 'study' }) {
  const nav = useNavigate();
  const { t } = useT();
  const feed = useFeedEnabled();
  const tabs = (['circles', 'teamups', 'events', 'boards', 'feed', 'study'] as const).filter((v) => v !== 'feed' || feed === true);
  return (
    <div className="mb-3">
      {/* Remounts when the feed tab arrives, so the current tab is scrolled into view again. */}
      <Segmented key={tabs.length} scroll label={t('ui.groups')} value={current} onChange={(v) => nav(`/${v}`)}
        options={tabs.map((v) => ({ value: v, label: t(`grp.${v}`) }))} />
    </div>
  );
}
