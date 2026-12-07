import { useState } from 'react';
import { useT } from '../hooks/useT';
import { GroupsSwitch } from '../components/GroupsSwitch';
import { Page } from '../components/layout/Page';
import { StudyRooms } from '../components/StudyRooms';
import { TimetablePanel } from '../components/TimetablePanel';
import { Segmented } from '../components/ui/Chip';

export default function StudyPage() {
  const [tab, setTab] = useState<'rooms' | 'timetable'>('rooms');
  const { t: tr } = useT();
  return (
    <Page title={tr('st.title')} subtitle={tr('st.sub')}>
      <GroupsSwitch current="study" />
      <Segmented<'rooms' | 'timetable'> label={tr('st.title')} value={tab} onChange={setTab} options={[{ value: 'rooms', label: tr('st.rooms') }, { value: 'timetable', label: tr('st.tt') }]} />
      <div className="mt-4">{tab === 'rooms' ? <StudyRooms /> : <TimetablePanel />}</div>
    </Page>
  );
}
