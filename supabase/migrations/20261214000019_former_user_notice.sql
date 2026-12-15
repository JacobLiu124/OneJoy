-- Everyone who already has an account was told their posts would go with it. The terms promise to say so
-- in the app when something this big changes, so tell them once. People who join later read the new terms.
-- The demo account is read-only and couldn't dismiss it.
insert into public.notices (user_id, kind, message)
select id, 'info',
  'We changed what happens if you delete your account. Your posts and comments will now stay up under the '
  || 'name “Former user” instead of being deleted with it. If there’s anything you don’t want to leave '
  || 'behind, delete it before you go. The terms and the privacy note have the details.'
from public.profiles
where not is_demo;
