import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useT } from '../hooks/useT';
import { useToast } from '../context/ToastContext';
import { clearDeviceTraces, countDeviceTraces } from '../lib/deviceData';
import { Button } from './ui/Button';

/** Shows how much the app remembers on this device (drafts, filters, recent searches) and wipes it in one tap. */
export function DeviceDataSection() {
  const { toast } = useToast();
  const { t } = useT();
  const [count, setCount] = useState(countDeviceTraces);
  return (
    <div className="card flex items-center justify-between gap-3 p-4">
      <div className="min-w-0">
        <p className="text-[1.0625rem] font-semibold">{t('device.title')}</p>
        <p className="text-[0.8125rem] text-muted" data-testid="device-count">{count === 0 ? t('device.none') : t(count === 1 ? 'device.one' : 'device.many').replace('{n}', String(count))} {t('device.kept')}</p>
        <Link to="/tools/data" className="inline-flex min-h-11 items-center text-[0.8125rem] font-semibold text-accent">{t('device.tools')}</Link>
      </div>
      <Button variant="ghost" disabled={count === 0} onClick={() => { const n = clearDeviceTraces(); setCount(countDeviceTraces()); toast({ title: t('device.done').replace('{n}', String(n)), tone: 'success' }); }}>{t('device.clear')}</Button>
    </div>
  );
}
