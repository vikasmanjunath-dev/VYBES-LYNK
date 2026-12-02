| Check | BEFORE (init schema) | AFTER (with migrations) |
|---|---|---|
| R-02 — send_request while the receiver is deleted by a concurrent transaction | `ERR [insert or update on table "connections" violates foreign key constraint "connections_receiver_id_fkey"]` | `ERR [unavailable]` |
| Sa-06 — stored display name after sending name with a bidi override + zero-width + BEL | `chars=17 clean=false` | `chars=14 clean=true` |
| Sa-06 — stored chat body after sending text with bidi override + zero-width | `chars=10 clean=false` | `chars=8 clean=true` |
| Sa-06 — message made only of invisible characters | `OK (rows=1)` | `ERR [invalid_message]` |
| S-05 — private.cfg() serves a key that is not on the allow-list | `true` | `false` |
| S-05 — private.cfg() serves the USN pepper | `true` | `false` |
| S-05 — the pepper can be moved to Vault | `ERR [function private.move_pepper_to_vault() does not exist]` | `vault_unavailable` |
| Sa-05 — a stranger sees a person who jumped 280 m within a second | `true` | `false` |
| Sa-05 — the jump is recorded as unverified | `ERR [column "unverified_until" does not exist]` | `true` |
| R-05 / P-05 — housekeeping job runs | `ERR [function private.prune_expired() does not exist]` | `OK (rows=1)` |
| R-05 — request_log rows older than 2 days after the job | `2` | `0` |
| P-05 — chat messages older than 12 months after the job | `1` | `0` |
