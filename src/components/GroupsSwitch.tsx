import { useT } from '../hooks/useT';
import { useNavigate } from 'react-router-dom';
import { Segmented } from './ui/Chip';

/** Circles, Team-ups, Events, Boards, Feed and Study share one tab: this switches between them. */
export function GroupsSwitch({ current }: { current: 'circles' | 'teamups' | 'events' | 'boards' | 'feed' | 'study' }) {
  const nav = useNavigate();
  const { t } = useT();
  return (
    <div className="mb-3">
      <Segmented scroll label={t('ui.groups')} value={current} onChange={(v) => nav(`/${v}`)}
        options={[{ value: 'circles', label: t('grp.circles') }, { value: 'teamups', label: t('grp.teamups') }, { value: 'events', label: t('grp.events') }, { value: 'boards', label: t('grp.boards') }, { value: 'feed', label: t('grp.feed') }, { value: 'study', label: t('grp.study') }]} />
    </div>
  );
}
