-- Removes the address exceptions. The handle_new_user() from 20261111000000_g1_sanctions_signup.sql must be re-applied to drop the check.
delete from private.config where key = 'allowed_emails';
