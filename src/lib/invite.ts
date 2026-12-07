/** The address people scan or share: the sign-up page of this deployment. No tracking parameters. */
export const joinUrl = (origin: string): string => `${origin.replace(/\/+$/, '')}/signup`;

export const inviteText = (campus: string, url: string): string => `Join ${campus} on Vybes Lynk and find your people on campus: ${url}`;
