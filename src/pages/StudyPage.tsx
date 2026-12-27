import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { fmtMin, nowOrNext } from '../lib/timetable';
import { useT } from '../hooks/useT';
import { GroupsSwitch } from '../components/GroupsSwitch';
import { Page } from '../components/layout/Page';
import { StudyRooms } from '../components/StudyRooms';
import { TimetablePanel } from '../components/TimetablePanel';
import { Segmented } from '../components/ui/Chip';

/** From my own saved classes; nothing when there is no more class today (or it could not be read). */
function ClassNow() {
  const { t } = useT();
  const tt = useAsync(() => api.timetable.get(), []);
  const found = nowOrNext(tt.data?.slots ?? []);
  if (!found) return null;
  return <p className="mb-2 px-1 text-[0.9375rem] font-semibold" data-testid="class-now">{t(found.now ? 'tt.nowIn' : 'tt.nextAt').replace('{t}', fmtMin(found.now ? found.slot.end : found.slot.start))}</p>;
}

export default function StudyPage() {
  const withId = useSearchParams()[0].get('with');
  const [tab, setTab] = useState<'rooms' | 'timetable'>(withId ? 'timetable' : 'rooms');
  const { t: tr } = useT();
  return (
    <Page title={tr('st.title')} subtitle={tr('st.sub')}>
      <GroupsSwitch current="study" />
      <Link to="/tools" className="mb-2 inline-flex min-h-11 items-center font-semibold text-accent">{tr('nav.tools')}</Link>
      <ClassNow />
      <Segmented<'rooms' | 'timetable'> label={tr('st.title')} value={tab} onChange={setTab} options={[{ value: 'rooms', label: tr('st.rooms') }, { value: 'timetable', label: tr('st.tt') }]} />
      <div className="mt-4">{tab === 'rooms' ? <StudyRooms /> : <TimetablePanel withId={withId} />}</div>
    </Page>
  );
}
