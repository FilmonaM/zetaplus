# ZetaPlus on Vercel

This is an independent migration of your private ZetaPlus site. It retains the original trainer, quant questions, browser Python/C++ runners, study paths and progress UI. It adds email/password signup, sign-in, password reset, per-account progress, cloud sync, local account-specific caches and JSON backup import/export. The original ChatGPT-hosted site was not changed.

## Accounts you need

- GitHub: private repository called zetaplus.
- Vercel: personal Hobby project, connected to GitHub.
- Supabase: free project named zetaplus. Save the database password in your password manager; it will not be used in frontend code.

Optional: custom domain, custom SMTP (for reliable public registration/reset), Google OAuth (not implemented in this version). No AI API key or code execution server required.

## 1. Supabase configuration

1. Go to https://supabase.com/dashboard and make a project.
2. Open SQL Editor > New query. Paste the entire contents of `supabase/schema.sql` and run it. The table uses Row Level Security, permitting each authenticated account to select, insert or update only its own progress record. Do not turn RLS off.
3. In Authentication > Sign In / Providers, ensure Email sign-in is enabled. Keep email confirmation enabled. The default Supabase email sender is limited to project team addresses and is for testing, not public use. Set custom SMTP before inviting outside users. For a personal site, you can make your own account first and turn off new signups afterward in the Auth settings if desired.
4. Copy your project's HTTPS URL and **publishable** key (starts with sb_publishable_). Find these in the project Connect panel or Settings > API Keys. A publishable key is intentionally safe in browser code when RLS is enforced. Never expose a secret key, service_role key or database password.

## 2. Put this source in GitHub

Extract the ZIP into a new folder. Open a terminal in the directory containing package.json, then enter:

```bash
git init
git add .
git commit -m "Initial ZetaPlus Vercel migration"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/zetaplus.git
git push -u origin main
```

Create the empty private repository at https://github.com/new first. If you use GitHub Desktop, use Add Local Repository and Publish Repository and ensure Keep this code private is checked. Do not add .env.local to Git.

## 3. Deploy to Vercel

1. Visit https://vercel.com/new and choose the personal account. Connect GitHub if prompted, supplying repo access.
2. Import the zetaplus repo.
3. Framework preset: Other. Root directory: . (the directory containing package.json). Install command: npm ci. Build command: npm run build. Output directory: dist. These defaults are included in vercel.json.
4. Under Environment Variables add:
   - SUPABASE_URL = your actual project HTTPS URL
   - SUPABASE_PUBLISHABLE_KEY = your actual sb_publishable_ key
   Apply to Production and optionally Preview. Do not paste any secret/service key.
5. Deploy. Copy the resulting Vercel URL, for example https://zetaplus-yourname.vercel.app (the actual URL may be different).
6. In Supabase Authentication > URL Configuration, set Site URL to your actual production URL and add the exact production URL with trailing slash to Redirect URLs. For local testing also add http://localhost:3000/. Add exact Preview URLs only if you intend to sign in on them.

If you add or change a Vercel environment variable later, redeploy so the build picks it up.

## 4. Verify

- Visit the deployed site and click the avatar in the top-right. Create an account and confirm email, then sign in.
- Complete an arithmetic round. Wait for "Cloud saved" in the account panel, then reload the page. The account stats should be unchanged.
- Sign in from a second browser. Check that progress appears. Sign in with a different test account and check that it starts empty.
- Verify the code runner and the library still work. The browser Python/C++ interpreters support language subsets, as before.
- If you want only personal access, disable new account registration after making your account. The frontend itself is publicly reachable on Vercel by default. The authenticated account's stored progress is private under RLS; the site allows guest sessions and has no server-side paywall.

## 5. Move any progress from the old ChatGPT-hosted ZetaPlus

Storage is isolated by website origin. The original site's saved data will not magically transfer. If you have progress there, open its URL directly in a desktop browser. Open Developer Tools > Console and enter this one command:

```js
copy(localStorage.getItem('zp3'))
```

This copies the old trainer's progress JSON into your clipboard (only if stored in that origin/browser). Sign into the new ZetaPlus account and open its account panel > Import progress backup. Paste the copied JSON and import. This replaces account progress, so download a backup first if you've already started using the new site. If the value is null, the old browser has no progress under that key. Do not paste console commands from untrusted sources.

## Local development

Use Node.js 22+ and Git.

```bash
npm ci
# Copy .env.example to .env.local and fill in the two public values
npm run dev
```

Open http://localhost:3000. Without configuration it runs as a local-only guest.
Run `npm run build` for a static build; use `node --env-file-if-exists=.env.local scripts/build.mjs` to load the local configuration. `node --test tests/account.test.mjs` tests mocked account isolation, revision conflicts and backup data validation.

## Sync behavior and limits

One JSON snapshot per account stores settings, facts, rounds, quant attempts, coding drafts, solved IDs, notes, streaks and XP. Changes save locally first and sync shortly after. Simultaneous edits on multiple devices can create a revision conflict; the account panel offers a backup and a choice of versions. It does not merge divergent edits. Use one device for active training at a time if possible. Guest and account progress are separate, and imports explicitly replace the selected state. Sign out clears the live account view but keeps its local cache; avoid shared/public devices.

Builds and mocked sync tests were checked locally. Live Supabase and Vercel verification requires your actual projects and credentials.
