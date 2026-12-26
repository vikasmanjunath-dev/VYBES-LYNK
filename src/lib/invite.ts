import { getLang, translate } from './i18n';
/** The address people scan or share: the sign-up page of this deployment. No tracking parameters. */
export const joinUrl = (origin: string): string => `${origin.replace(/\/+$/, '')}/signup`;

export const inviteText = (campus: string, url: string): string => translate(getLang(), 'inv.text').replace('{campus}', () => campus).replace('{url}', () => url);
