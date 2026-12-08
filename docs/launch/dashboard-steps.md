# Launch: dashboard steps

These are the settings only you can change. Do steps 1–5 **before** the auth PR (forgot password)
is merged, or reset emails won't arrive. Nothing here costs money.

Throughout, `YOUR-SITE` means your production address, for example `bible-reading-companion.vercel.app`.
Find it in Vercel → your project → **Domains**.

## 1. Set up the OneJoy Gmail account

The account is `onejoybible@gmail.com`.

1. Sign in to that account and open <https://myaccount.google.com/security>.
2. Under **How you sign in to Google**, turn on **2-Step Verification** and finish its steps.
3. Open <https://myaccount.google.com/apppasswords>.
4. Name the app `OneJoy Supabase` and click **Create**.
5. Copy the 16-character password it shows. You'll paste it in step 2 and won't see it again.
   - Don't put it in the code, in chat or in Vercel. If it ever leaks, delete it on the same page and make
     a new one.

Gmail sends up to 500 emails a day this way, for free.

## 2. Send Supabase's emails through Gmail

Supabase dashboard → project **Social Bible App** → **Authentication** → **Emails** → **SMTP Settings**:

1. Turn on **Enable Custom SMTP**.
2. Fill in:

   | Field                           | Value                        |
   | ------------------------------- | ---------------------------- |
   | Sender email                    | `onejoybible@gmail.com`      |
   | Sender name                     | `OneJoy`                     |
   | Host                            | `smtp.gmail.com`             |
   | Port                            | `465`                        |
   | Username                        | `onejoybible@gmail.com`      |
   | Password                        | the app password from step 1 |
   | Minimum interval between emails | `60` seconds (the default)   |

3. Click **Save**.
4. **Authentication** → **Rate Limits**: set **Rate limit for sending emails** to `100` per hour, then
   **Save**. That's well under Gmail's 500 a day.

## 3. Set the site address and allowed links

**Authentication** → **URL Configuration**:

1. **Site URL**: `https://YOUR-SITE`
2. **Redirect URLs**: add `https://YOUR-SITE/**`.
   - Remove any `localhost` or `127.0.0.1` entries. They don't belong on the live project.
3. Click **Save**.

Optional but recommended: in Vercel → your project → **Settings** → **Environment Variables**, add
`NEXT_PUBLIC_SITE_URL` = `https://YOUR-SITE` for **Production**, then redeploy. Without it the app uses
Vercel's production address automatically, which is the same thing unless you add a custom domain later.

## 4. Paste in the email templates

**Authentication** → **Emails** → **Templates**.

**Confirm signup**

- Subject: `Confirm your OneJoy account`
- Message body:

  ```html
  <h2>Welcome to OneJoy</h2>
  <p>Confirm your email to finish creating your account.</p>
  <p>
    <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/today"
      >Confirm my email</a
    >
  </p>
  <p>If you didn't sign up for OneJoy, you can ignore this email.</p>
  ```

**Reset password**

- Subject: `Reset your OneJoy password`
- Message body:

  ```html
  <h2>Reset your OneJoy password</h2>
  <p>Someone (hopefully you) asked to reset the password for this OneJoy account.</p>
  <p>
    <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password"
      >Choose a new password</a
    >
  </p>
  <p>
    The link works once, for one hour. If you didn't ask for this, you can ignore this email: your password
    stays the same.
  </p>
  ```

Click **Save** after each. These links work on any device, unlike the default ones.

## 5. Check sign-up confirmation is on

**Authentication** → **Sign In / Providers** → **Email**: **Confirm email** should be **on**.

## 6. Test it (after the auth PR is live)

- [ ] Sign up with a real email you own and receive the confirmation email from OneJoy.
- [ ] Open the link on a _different_ device than the one you signed up on. You land on Today.
- [ ] Sign out, then **Sign in → Forgot password?**, enter that email, and receive the reset email.
- [ ] Open the reset link, choose a new password and land on Today.
- [ ] Sign in elsewhere with the old password. It's refused.
- [ ] Open the same reset link again. It says the link has expired.
- [ ] Check both emails didn't land in spam. If they did, mark them "Not spam" once.
- [ ] Delete the test account in Settings.

## 7. Optional: Australia's under-16 social media rule

OneJoy now requires users to be 16+, but sign-up relies on a tick-box. If OneJoy counts as an
"age-restricted social media platform" under Australia's Online Safety Act (because of groups and
posts), a tick-box alone may not be enough. eSafety has a self-assessment guide:
<https://www.esafety.gov.au/about-us/industry-regulation/social-media-age-restrictions>. This isn't
legal advice. If in doubt, ask a lawyer.
