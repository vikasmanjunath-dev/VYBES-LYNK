import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/layout/Logo';
import { CAMPUS } from '../config/campus';
import { MIN_AGE } from '../config/options';

/**
 * LAWYER-READY DRAFT. Every statement below must stay true of the software (see docs/legal/DATA_MAP.md); anything that is a
 * legal judgement is marked [Counsel]. Operator, region, contact and grievance officer come from configuration, never hard-coded.
 */
const UPDATED = '25 December 2026';

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main id="main" className="mx-auto min-h-dvh w-full max-w-2xl px-5 py-8">
      <div className="mb-6 flex items-center justify-between">
        <Logo />
        <Link to="/" className="inline-flex min-h-[44px] items-center gap-1 text-sm font-bold text-accent hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden />Back</Link>
      </div>
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-muted">Last updated {UPDATED}</p>
      {!CAMPUS.legalReviewed && (
        <p className="mt-4 rounded-[14px] bg-warn/10 px-3 py-2 text-[0.8125rem]" role="note" data-testid="legal-draft-note">
          <strong>Pending counsel review.</strong> This is a draft prepared for {CAMPUS.name}; it is not legal advice and may change.
          Items marked [Counsel] need a lawyer's decision before launch.
        </p>
      )}
      <div className="mt-6 space-y-6 text-[0.9375rem] leading-relaxed [&_h2]:mb-1 [&_h2]:text-lg [&_h2]:font-bold [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">{children}</div>
    </main>
  );
}

function Missing({ what }: { what: string }) {
  return <strong className="rounded bg-warn/25 px-1 text-ink">[{what} not configured]</strong>;
}
const operator = CAMPUS.operatorName || <Missing what="operator name" />;
const region = CAMPUS.dataRegion || <Missing what="data region" />;
const contact = CAMPUS.contactEmail
  ? <a className="font-bold text-accent hover:underline" href={`mailto:${CAMPUS.contactEmail}`}>{CAMPUS.contactEmail}</a>
  : <Missing what="contact e-mail" />;
const grievance = (CAMPUS.grievanceName && CAMPUS.grievanceEmail)
  ? <>{CAMPUS.grievanceName}, <a className="font-bold text-accent hover:underline" href={`mailto:${CAMPUS.grievanceEmail}`}>{CAMPUS.grievanceEmail}</a></>
  : <Missing what="grievance officer" />;
const tileHost = (() => { try { return new URL(CAMPUS.tileUrl.replace('{s}', 'a')).host; } catch { return ''; } })();

function Table({ label, head, rows }: { label: string; head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto" role="region" aria-label={label} tabIndex={0}>
      <table className="w-full min-w-[34rem] border-collapse text-left text-[0.8125rem]">
        <thead><tr>{head.map((h) => <th key={h} className="border-b border-line py-1.5 pr-3 font-bold">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="align-top">{r.map((c, j) => <td key={j} className="border-b border-line/60 py-1.5 pr-3">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <Shell title="Privacy Policy">
      <section><h2>1. Who is responsible</h2>
        <p>VYBES LYNK is run by {operator} (&ldquo;we&rdquo;), which decides why and how your personal data is used (the &ldquo;data fiduciary&rdquo; under India&rsquo;s Digital Personal Data Protection Act, 2023, &ldquo;DPDP Act&rdquo;). Contact: {contact}. Grievance officer: {grievance}.</p></section>

      <section><h2>2. What VYBES LYNK is</h2>
        <p>A service for students of {CAMPUS.name} to find and connect with each other. It is limited to one campus and to people aged {MIN_AGE} or older.</p></section>

      <section><h2>3. What we hold, why, who sees it, and for how long</h2>
        <Table label="What we hold about you"
          head={['Data', 'Why we use it', 'Who can see it', 'How long we keep it']}
          rows={[
            ['College e-mail, password (hashed by our sign-in provider)', 'Create and secure your account; confirm you are a student', 'You; our administrators when needed for support or safety', 'Until you delete your account'],
            ['USN (Student number)', 'Check you are on the college student list; make sure one student has one account', 'You. Other users never see it unless you choose to share it with a connection', 'Until you delete your account. A one-way fingerprint is kept only if you were banned or suspended (see 6)'],
            ['Name, branch, course, year, bio, interests, vibes, photo', 'Let other students find and recognise you', 'Every verified student of this campus can find you through search and open your profile (not people who blocked you or you blocked). Search is rate-limited to limit bulk copying of the directory', 'Until you delete your account. Replaced or removed photos are queued for deletion from storage'],
            ['Age', 'Confirm you are old enough; optional display', 'Others only if "Show my age" is on', 'Until you delete your account'],
            ['Phone number (optional)', 'Share with connections you choose', 'Only connections you allow', 'Until you remove it or delete your account'],
            ['Live location (only after you consent and switch on "Go live")', 'Show your pin on the campus map', 'Your connections (exact to about 10 m); if you choose "Everyone", other verified students see only a roughly 100 m area and a last-seen time rounded to the minute. Only while live and not in Ghost mode', 'Latest position only, rounded to about 10 m, inside the campus box only. Cleared when you stop, go Ghost, log out or leave the campus, and swept within a few minutes if your phone goes silent. No location history is kept'],
            ['Connection requests, connections, blocks', 'Run connections and keep you safe', 'The people involved', 'Until either person deletes their account or the connection is removed'],
            ['Chat messages', 'Let connected students talk', 'The two people in the chat; administrators only to handle a report or a legal request', 'Deleted when the connection is removed or either account is deleted, and automatically after [Counsel/Owner: retention period; the software default is 12 months]'],
            ['Interest circles (name, description, topic, meet-up details) and who is in them', 'Let students form small groups around shared interests', 'Other signed-in students see a circle; only its members see who is in it. Administrators handle reports', 'Until the circle is deleted or you leave or delete your account. Resolved circle reports are deleted after the same period as other report records [Counsel: confirm]'],
            ['Team-up posts (title, details, subject) and answers (short note)', 'Let students find study partners and project teammates', 'Posts are visible to other signed-in students; answers are visible to the post author; accepted teammates see each other\'s names', 'Until the post ends (then 30 days) or you delete your account. Resolved reports follow the report retention period [Counsel: confirm]'],
            ['Campus events (title, details, venue, time) and RSVPs (going / interested)', 'Let students find and join campus events and see which of their connections are going', 'Events are visible to other signed-in students; your "going" RSVP is visible to your accepted connections only; hosts see counts, not names', 'Until the event ends (then 30 days) or you delete your account. Resolved reports follow the report retention period [Counsel: confirm]'],
            ['Board posts (title, details, place, subject, optional ride time)', 'Let students share lost and found items, rides, notes and mentoring offers', 'Visible to other signed-in students until the post expires or you close it; people contact you only through Connect. Administrators handle reports', 'Until the post expires or is closed (then 30 days) or you delete your account. Resolved reports follow the report retention period [Counsel: confirm]'],
            ['Reactions on chat messages', 'Let connected students react to a message', 'The two people in the chat', 'Deleted with the message or when either account is deleted'],
            ['Mutual connections shown on a profile (names of people connected to both of you)', 'Help students see who they have in common', 'Shown to a signed-in student viewing that profile if they are also connected to that person; blocked and suspended people are left out', 'Not stored; computed when the profile is opened [Counsel: confirm]'],
            ['Group chat messages and reactions (circle, event and team-up chats)', 'Let the members of a group talk', 'Members of that group; administrators only to handle a report or a legal request', 'Deleted with the group, and automatically after the chat retention period in the Chat messages row'],
            ['Photos sent in a chat (re-encoded on your phone, which removes camera and location data)', 'Share a picture with a connection or group', 'The people in that chat. If you report a photo, a campus moderator can open that photo while the report is open, and it is kept for that even if you block the sender. Our administrators have storage access for safety and legal requests', 'Until the message is deleted, or with the group or account. A reported photo is kept until the report is closed, for at most 90 days after the photo was reported'],
            ['Campus feed: stories, polls, votes, hearts and confessions', 'A short-lived campus notice board (may be switched off)', 'Other signed-in students. Confessions are anonymous to students, but we store who wrote them; a moderator can look up the author of a reported confession, must give a reason, and the look-up is logged', 'Deleted 3 days after a post expires; a reported post is kept while its report is open, and up to 30 days after expiry [Counsel: confirm]'],
            ['College ID photo you choose to send for verification, and your note', 'Confirm you are a student', 'You and moderators while the request is waiting; each view by a moderator is logged', 'The photo is deleted when the request is decided or withdrawn, or after 14 days; the decision and note follow the report retention period'],
            ['Appeal against a suspension or ban', 'Let you question a decision', 'You and administrators', 'After a decision, deleted after the report retention period'],
            ['Study rooms, and your timetable if you add one', 'Shared study timer; finding common free time', 'Signed-in students see open rooms. Your class list is not shown. A connection sees only the free time you have in common, and only if you switch sharing on; from that they can work out roughly when you are busy', 'Rooms: deleted a day after they end. Timetable: until you remove it or delete your account'],
            ['Vibe quiz result', 'Show your two top vibes on your profile', 'Signed-in students who open your profile (not people who blocked you or you blocked)', 'Until you retake it or delete your account'],
            ['Notes you send through Feedback', 'Fix problems and improve the service', 'You and administrators', 'Closed notes are deleted after 180 days'],
            ['Notification token for your phone (Android app, only if you allow notifications)', 'Send you notifications', 'Nobody sees it; it is used only to deliver to your phone', 'When you sign out your phone is told to delete it and we remove our copy; if that fails (for example offline) our copy goes when delivery fails or after 90 days'],
            ['Reports and moderation records', 'Handle abuse and keep the community safe', 'Administrators', 'While needed to handle the report. If a banned or suspended person deletes their account, minimal evidence (the reason text and date, no name, e-mail or reporter identity) is kept for 12 months [Counsel: confirm period]'],
            ['Crash reports (always on; they do not name you)', 'Find and fix bugs', 'Our administrators. If the operator also switches on an outside error-reporting service, that provider [Owner: name it, or delete this sentence]', 'Error type, a shortened message with identifiers removed, app version, page path and screen component names. No account, location, message text, profile content, e-mail, USN or phone. Kept for 30 days in our database [Owner: retention period at any outside provider]'],
            ['Technical logs (IP address, device type) held by our hosting and sign-in providers', 'Operate and secure the service', 'Our providers and administrators', 'As set by each provider [Counsel / owner: fill in from provider settings]'],
          ]} />
        <p className="mt-2">We do not run advertising or analytics trackers, we do not sell your data, and we do not use it for anything other than running and securing the service.</p></section>

      <section><h2>4. Your consent</h2>
        <ul>
          <li>You agree to this policy and the Terms when you sign up.</li>
          <li><strong>Location is separate and optional.</strong> We ask before using your location, and you can stop at any time with &ldquo;Go live&rdquo; off or Ghost mode. Withdrawing consent does not affect the rest of your account.</li>
          <li>You can withdraw consent for everything by deleting your account.</li>
        </ul></section>

      <section><h2>5. Your rights</h2>
        <ul>
          <li><strong>Access:</strong> use &ldquo;Download my data&rdquo; in Profile to get a file with the data we hold about you.</li>
          <li><strong>Correction and updating:</strong> edit your profile and privacy settings in Profile at any time.</li>
          <li><strong>Erasure:</strong> &ldquo;Delete account&rdquo; in Profile permanently removes your profile, photos, location, requests, connections, messages and blocks (backups, see 8).</li>
          <li>A suspended or banned account can still download its data and delete itself from the screen it sees at sign-in.</li>
          <li><strong>Grievance:</strong> write to the grievance officer above. We will acknowledge and respond within [Counsel: period required by law]. If you remain unhappy, you may complain to the Data Protection Board of India.</li>
          <li><strong>Nominate someone</strong> to exercise your rights if you die or cannot act: write to us.</li>
        </ul></section>

      <section><h2>6. Bans, suspensions and safety</h2>
        <p>Reports are reviewed by administrators, who can warn, suspend or ban accounts. If you are banned or suspended and then delete your account, we keep (a) a one-way fingerprint of your USN, so the ban cannot be avoided by registering again with another e-mail, and (b) the minimal report evidence described in section 3. We rely on our legitimate interest in the safety of students for this [Counsel: confirm the legal basis and retention periods]. The fingerprint of a suspension is deleted when the suspension ends.</p></section>

      <section><h2>7. Who processes data for us, and where</h2>
        <Table label="Providers that process data for us"
          head={['Provider', 'What for', 'Data involved', 'Location']}
          rows={[
            ['Supabase', 'Database, sign-in, file storage, real-time updates', 'All data in section 3', <>{region}</>],
            ['Vercel', 'Delivers the web app', 'IP address and technical request data of every visitor', '[Owner: confirm Vercel region settings]'],
            ['Google (Firebase Cloud Messaging)', 'Delivers Android notifications, if switched on', 'Your notification token and the notification text: a name or group name and a short line such as "Sent you a message". Never the message itself', '[Owner: confirm Firebase project settings]'],
            ['Map tile provider', 'Draws the campus map in your browser', `Your IP address and the map area you view${tileHost ? ` (${tileHost})` : ''}`, '[Owner: confirm provider and location]'],
          ]} />
        <p className="mt-2">These providers are companies that may handle data outside India. [Counsel: confirm the cross-border position under the DPDP Act and any restrictions the Government has notified, and complete data-processing terms with each provider.]</p></section>

      <section><h2>8. Security and breaches</h2>
        <p>Access to data is limited by database rules so students can only read what the service is designed to show; location and contact details are never returned to people who are not allowed to see them. Deleted data can remain in provider backups until they expire [Owner: fill in the backup period]. If a personal data breach affects you we will tell you and the Data Protection Board as the law requires.</p></section>

      <section><h2>9. Children</h2>
        <p>The service is for people aged {MIN_AGE} or older, and sign-up asks you to confirm this. We do not knowingly process the data of anyone under 18. If you believe an under-{MIN_AGE} person has an account, report it or contact us and we will remove it. [Counsel: age assurance and the position on verifiable parental consent are an open decision; see docs/legal/MINORS_DECISION.md.]</p></section>

      <section><h2>10. Local storage on your device</h2>
        <p>The app keeps your sign-in session, display preferences (such as light or dark mode and language), unsent drafts, recent searches and, in the Android app, your notification token on your device. It uses no advertising or analytics cookies.</p></section>

      <section><h2>11. Changes</h2><p>We will update this page and its date when the policy changes, and tell you in the app if the change is material.</p></section>
    </Shell>
  );
}

export function TermsPage() {
  return (
    <Shell title="Terms of Use">
      <section><h2>Who can use it</h2>
        <p>VYBES LYNK is for current students of {CAMPUS.name} who are {MIN_AGE} or older, using their own college e-mail and their own USN. One person, one account.</p></section>
      <section><h2>Be decent</h2>
        <ul>
          <li>No harassment, hate, threats, sexual content, impersonation, spam or scams.</li>
          <li>No fake profiles and no photos of other people without their consent.</li>
          <li>Do not collect other people&rsquo;s information or share what connections tell you in private. Do not use the map to follow, track or approach someone who does not want contact.</li>
          <li>Respect &ldquo;no&rdquo;: a declined request is a decline.</li>
        </ul></section>
      <section><h2>Safety</h2>
        <p>Meet people in public places and tell a friend. Use Block and Report whenever something feels wrong. The live map shows approximate positions only; do not treat it as exact. In an emergency call the local emergency number; VYBES LYNK is not an emergency service.</p></section>
      <section><h2>Moderation</h2>
        <p>We may warn, suspend or ban accounts that break these terms, remove content such as photos, and cooperate with the college and the law. You can question a decision by contacting {contact}.</p></section>
      <section><h2>Your content</h2>
        <p>You keep ownership of what you post, and you allow {operator} to display it to other users as part of the service. You are responsible for it. [Counsel: confirm licence wording.]</p></section>
      <section><h2>No guarantees</h2>
        <p>The service is provided &ldquo;as is&rdquo;, may change or be unavailable, and we are not responsible for what users do. To the extent the law allows, our liability is limited. [Counsel: confirm limitation and governing law / jurisdiction.]</p></section>
      <section><h2>Leaving</h2><p>You can delete your account at any time in Profile. See the <Link to="/privacy" className="font-bold text-accent hover:underline">Privacy Policy</Link> for what happens to your data.</p></section>
    </Shell>
  );
}
