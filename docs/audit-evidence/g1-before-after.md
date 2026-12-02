| Check | BEFORE (init schema) | AFTER (with migrations) |
|---|---|---|
| Sa-01 — banned user signs up again, same USN, new mailbox | `OK (rows=1)` | `ERR [signup_not_allowed]` |
| Sa-01 — profiles for that USN after re-signup | `1` | `0` |
| Sa-01 — evidence of the report still held after account deletion | `ERR [relation "private.report_evidence" does not exist]` | `1` |
| Sa-04 — suspended user edits own bio | `OK (rows=1)` | `OK (rows=0)` |
| Sa-04 — suspended user files a report | `OK (rows=1)` | `ERR [account_restricted]` |
| Sa-04 — suspended user reads connection contacts | `OK (rows=1)` | `ERR [account_restricted]` |
| Sa-04 — bio actually changed | `still posting` | `` |
| S-04 — stranger signs up with a USN nobody verified | `OK (rows=1)` | `ERR [usn_not_verified]` |
| S-03 — anonymous call to usn_available | `OK (rows=1)` | `ERR [permission denied for function usn_available]` |
| S-08 — sign-up with an empty domain allow-list | `OK (rows=1)` | `ERR [email_domain_not_allowed]` |
| S-02 — avatar_url = tracking pixel on another host | `OK (rows=1)` | `ERR [invalid_avatar]` |
| S-02 — stored avatar_url | `https://evil.example/pixel.png` | `NULL` |
| S-06 — objects listed by an anonymous client | `2` | `0` |
| S-06 — objects listed by a signed-in client | `2` | `1` |
| S-07 — files of the deleted account queued for removal from Storage | `ERR [relation "private.storage_purge" does not exist]` | `1` |
| P-01 — coordinates of a 30-day-old row before any heartbeats by others | `12.825,77.515` | `12.825,77.515` |
| P-01 — same row after 1,000 heartbeats by another student (no pg_cron in this harness) | `12.825,77.515` | `NULL` |
| P-01 — direct write leaves coordinates on a NOT-live row | `12.825,77.515` | `NULL` |
