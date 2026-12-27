import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { appOrigin, isNative } from '../lib/native';

/** Terms or Privacy from inside a form. A new tab keeps what was typed; the Android app has no tabs (the link would
 *  replace the form), so there the public page opens in a browser sheet over it. */
export function LegalLink({ to, children }: { to: '/terms' | '/privacy'; children: ReactNode }) {
  return (
    <Link to={to} target="_blank" rel="noopener noreferrer" className="font-bold text-accent hover:underline"
      onClick={(e) => {
        if (!isNative) return;
        e.preventDefault();
        void import('@capacitor/browser').then(({ Browser }) => Browser.open({ url: `${appOrigin()}${to}` }));
      }}>{children}</Link>
  );
}
