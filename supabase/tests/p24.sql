-- Placement and internship boards (migration 20261207000000)
\set ON_ERROR_STOP 1
select test.mkuser(2401, 'k2401@college.edu', '1MS21CS241', 'Verified V', 3);
select test.mkuser(2402, 'k2402@college.edu', '1MS21CS242', 'Plain P', 2);
select test.mkuser(2403, 'k2403@college.edu', '1MS21CS243', 'Moderator M', 3);
update public.profiles set verification = 'moderator' where id = test.uid(2401);
update public.profiles set verification = 'none' where id in (test.uid(2402), test.uid(2403));
insert into private.admins (user_id) values (test.uid(2403));

select test.eq('scam: fees', private.career_scam('Pay Rs 500 registration fee to apply'), true);
select test.eq('scam: chat apps', private.career_scam('Message me on WhatsApp'), true);
select test.eq('scam: guaranteed', private.career_scam('Guaranteed placement after course'), true);
select test.eq('clean text passes', private.career_scam('SDE intern, Bengaluru, stipend 25k, 6 months, apply through the careers page'), false);

select test.as_user(test.uid(2402));
select test.expect_error($$ select public.board_create('internship', 'Backend intern', 'Six months', 'Bengaluru', 'Acme') $$, 'verify_first');
select public.board_create('interview', 'Acme online test + 2 rounds', 'OA had 3 DSA questions, then a system design chat.', '', 'Acme');
select public.board_create('seeking', 'Looking for a data internship', '', '', 'Data');
select test.expect_error($$ select public.board_create('referral', 'Acme referral', 'Mail me at a.b@example.com', '', 'Acme') $$, 'contact_info');
select test.expect_error($$ select public.board_create('referral', 'Acme referral', 'Pay Rs 1000 and I will refer you', '', 'Acme') $$, 'scam_risk');
select test.expect_error($$ select public.board_create('referral', 'Acme referral', '', '', '') $$, 'invalid_board_post');
select test.eq('career posts visible to me', (select count(*) from public.board_list('interview')), 1::bigint);
reset role;

select test.as_user(test.uid(2401));
select public.board_create('internship', 'Backend intern', 'Six months, Bengaluru.', 'Bengaluru', 'Acme');
select test.eq('other people see it', (select count(*) from public.board_list('internship')), 1::bigint);
select test.expect_error($$ select public.board_create('internship', 'Backend intern 2', 'Training fee applies', '', 'Acme') $$, 'scam_risk');
reset role;
select test.as_user(test.uid(2403));
select public.board_create('internship', 'Placement cell: summer internships', 'Details at the placement office.', 'Campus', 'Various');
reset role;
select test.as_user(test.uid(2402));
select test.eq('moderator can post openings', (select count(*) from public.board_list('internship')), 2::bigint);
select test.expect_error($$ select * from public.board_list('not_a_kind') $$, 'invalid_action');
reset role;
\echo p24 OK
