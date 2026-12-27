import { CAMPUS } from '../config/campus';
import { useT } from '../hooks/useT';
import { joinUrl } from '../lib/invite';
import { ShareLink } from './ShareLink';
import { appOrigin } from '../lib/native';

/** Invite a classmate: shares the public sign-up address only. No tracking id, no reward, nothing recorded. */
export function InviteButton() {
  const { t } = useT();
  return <ShareLink title={t('jn.title').replace('{c}', CAMPUS.name)} url={joinUrl(appOrigin())} label={t('inv.btn')} />;
}
