# Error codes

> Generated from src/lib/errors.ts by `npm run docs:gen`. Do not edit by hand; change the source and regenerate.

The server raises these as `raise exception using message = '<code>'`; the client maps each to a plain sentence.

| Code | Message shown to the student |
|---|---|
| `not_authenticated` | Please log in again. |
| `self_request` | You can't do that to yourself. |
| `unavailable` | This is no longer available. |
| `already_connected` | You're already connected. |
| `already_pending` | Your request is already waiting for a reply. |
| `incoming_pending` | They already sent you a request - accept it instead! |
| `cooldown` | This request was declined recently. Try again later. |
| `rate_limited` | You've hit the hourly limit. Please slow down and try again later. |
| `scam_risk` | Posts that ask for fees, deposits, OTPs or chat-app contacts are not allowed here. |
| `verify_first` | Only verified students can post openings. Ask a moderator to verify you in Safety, or share it as a referral or tip. |
| `room_limit` | You already have a study room open. Close it first. |
| `room_full` | This study room is full (12 people). |
| `too_new` | This unlocks 24 hours after you join. Text chat works right away. |
| `contact_info` | Please leave out links, @handles, e-mail addresses and phone numbers. |
| `already_voted` | You already voted in this poll. |
| `not_found` | That request no longer exists. |
| `invalid_transition` | That request was already updated. Refreshing... |
| `consent_required` | Please accept the location consent first. |
| `invalid_location` | We could not read a valid location. |
| `already_verified` | You are already verified. |
| `already_has_usn` | Your USN is already saved. |
| `invalid_request` | Pick one of the options and try again. |
| `usn_taken` | That USN is already registered. |
| `invalid_usn` | That USN doesn't look right for this college. |
| `email_domain_not_allowed` | Please use your college email address. |
| `account_restricted` | Your account is restricted right now. |
| `feed_off` | The feed is not open yet. |
| `not_connected` | You can only chat with people you are connected to. |
| `invalid_message` | Messages must be 1-1000 characters. |
| `forbidden` | You don't have permission to do that. |
| `invalid_action` | Unknown action. |
| `terms_required` | Please accept the Terms and Privacy Policy. |
| `invalid_event` | Check the event: a title of 4-80 characters, a start within the next 90 days, no more than 12 hours long, a venue up to 80, details up to 400 and a capacity of 2-1000 (not below the people already going). |
| `event_limit` | You already have 3 upcoming events. Cancel or finish one first. |
| `invalid_board_post` | Check the post: a title of 4-80 characters, details up to 400, a place up to 40, a subject up to 30 (needed for notes and mentoring), 1-30 days, and a ride time within the next 30 days. |
| `board_limit` | You already have 3 open posts. Close one first. |
| `mentor_year` | Mentor offers are for students in year 3 or above. You can still ask for a mentor. |
| `event_full` | This event is full. You can join the waitlist or mark yourself as interested. |
| `invalid_code` | That check-in code is not right. Ask the host to show it again. |
| `checkin_closed` | Check-in opens an hour before the start and closes an hour after the end. |
| `invalid_teamup` | Check the post: a title of 4-80 characters, details up to 400, a subject up to 30, and 1-9 places. |
| `teamup_limit` | You already have 3 open posts. Close one first. |
| `team_full` | This team is already full. |
| `already_applied` | You already answered this post. |
| `too_many_pending` | You have 10 answers waiting. Wait for replies or withdraw one first. |
| `expired` | This post has expired. |
| `invalid_circle` | Check the circle details: a name of 2-40 characters, a description up to 280, and a meet-up time within the next 90 days. |
| `name_taken` | A circle with that name already exists. Try another name. |
| `not_official` | Announcements are only for official clubs. |
| `circle_limit` | You've reached the limit for circles you can own or join. Leave one first. |
| `circle_full` | This circle is full. |
| `circle_banned` | You can't join this circle. |
| `already_reported` | You already have an open report about this person. Our moderators will review it. |
| `invalid_report` | That report could not be sent. Please pick a reason and try again. |
| `signup_not_allowed` | We couldn't create your account. Check your college email and USN, or contact the address in the Privacy Policy. |
| `usn_not_verified` | We couldn't match that USN to the student list. Check it, or contact the address in the Privacy Policy. |
| `invalid_avatar` | That photo link is not allowed. Upload a photo instead. |
| `invalid_credentials` | Wrong email or password. |
| `email_not_confirmed` | Please confirm your email first - check your inbox. |
| `email_taken` | An account with this email already exists. |
| `weak_password` | Choose a stronger password (at least 8 characters). |
| `already_onboarded` | Your profile is already set up. |
| `invalid_name` | Enter your full name (at least 2 characters). |
| `invalid_age` | You must be 18 or older (max 60). |
| `invalid_year` | Pick your year. |
| `invalid_profile` | Pick your branch and course. |
| `network` | Can't reach the server. Check your connection. |
| `unknown` | Something went wrong. Please try again. |
