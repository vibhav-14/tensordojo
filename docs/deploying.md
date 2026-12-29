# Putting TensorDojo online

What runs where, and why, is in [architecture.md](architecture.md). This is how to set it up once, and what to do afterwards.

**Status 2026-12-27:** nothing is deployed, and the Google and Cloudflare parts have not been run yet; expect to fix something the first time.

## Before the site is public

The first release may go online for ourselves, but do not share the address before these exist: password reset and email verification, a privacy page and account deletion.

## Set it up once

You need accounts at Cloudflare, Neon and Google Cloud. Google asks for a payment card, also for the free amounts. Only you can make these accounts and type in their passwords.

### 1. The address

- Free: in Cloudflare, open **Workers & Pages** once and choose your `workers.dev` name. The site will be `https://tensordojo.<your name>.workers.dev`.
- With your own domain: add the domain to Cloudflare and wait until it is active there. The address is then `https://<your domain>`, and the release connects it to the Worker.

This address is `SITE_URL` below. Changing it later means running step 3 again, changing the GitHub variable and releasing.

### 2. The database

In Neon, create a project with Postgres 18 in **AWS Singapore**. (For another region, pick the Google region in the same city: `us-east4` for AWS N. Virginia, `europe-west3` for AWS Frankfurt.) Under **Connect**, you find its address twice: with **Connection pooling** switched on, and switched off. Step 3 asks for both.

### 3. The API

1. In Google Cloud, create a project and link it to billing. Under **Billing > Budgets & alerts**, add a budget of a few dollars with email alerts. A budget only warns. What really limits the cost is that at most three copies of the API can run.
2. Open **Cloud Shell** (the `>_` button) and run these, with your own project id and address:

   ```sh
   git clone --depth 1 https://github.com/vibhav-14/tensordojo && cd tensordojo
   PROJECT=my-project SITE_URL=https://tensordojo.my-name.workers.dev bash deploy/setup-google.sh
   ```

   Outside Singapore, add for example `REGION=us-east4`. The script says what it does, and it can be run again.

### 4. The key for backups

Backups are encrypted with a key that only you have. On your own computer, install [age](https://github.com/FiloSottile/age) and run `age-keygen -o tensordojo-backup-key.txt`. Keep that file in your password manager: **without it no backup can be opened**. The line starting with `age1` is the public key for the next step.

### 5. GitHub

1. **Settings > Environments > New environment**, named `production`. Under **Deployment branches and tags**, choose **Selected branches and tags** and add `main`.
2. In that environment, add the secret `CLOUDFLARE_API_TOKEN`: in Cloudflare, **My Profile > API Tokens > Create Token**, template **Edit Cloudflare Workers**, for this one account and, with your own domain, for that zone.
3. **Settings > Secrets and variables > Actions > Variables**: the five that the script printed, and
   - `CLOUDFLARE_ACCOUNT_ID`, from the Cloudflare dashboard,
   - `BACKUP_PUBLIC_KEY`, from step 4,
   - `DEPLOY_ENABLED` with the value `true`. This is the switch: without it, nothing is released.

### 6. Release

**Actions > Deploy > Run workflow**. It builds the site, updates the database, starts the API, publishes and then checks the site as a visitor sees it. From then on this happens after every merge to `main` that passes CI, and every night, when only the pages of the version that is online are built again. When you merge several changes within minutes, the ones in between show as cancelled: the last one holds them all. Afterwards run **Backup** once by hand too, and open the file once (see below).

### 7. Alerts

- Google Cloud, **Monitoring > Uptime checks**: check `https://<your address>/api/health` every 5 minutes, with an alert to your email. It does not ask the database, so it does not keep it awake.
- GitHub emails you when a release or a backup you started, or a nightly one, fails. Check under your **Settings > Notifications > Actions**.

## Afterwards

### A bad release

The release checks the site and goes back by itself when the check fails. When you notice something later:

- **Site and Worker:** Cloudflare, the Worker's **Deployments**, choose the version before and **Rollback**.
- **API:** Google Cloud, Cloud Run, `tensordojo-api`, **Revisions**, **Manage traffic**, and give the older revision 100%.

If the bad release was also the first with a new `origin-secret`, take back both parts, not one: each version of the API answers only the Worker that has the same secret. Google keeps the newest ten versions of the API. The nightly build leaves the version you chose in place, but the next merge brings the bad change back, so revert it on `main` first.

The database is never taken back, and neither is the content in it. If the bad release changed a problem's tests, saving a result for that problem says "the tests have changed" until the next good release. That is why a migration must also work with the version before it: first add the new column and release, and remove the old one in a later release.

### Restoring the data

Neon can go back up to 6 hours by itself (**Restore** in its dashboard). For anything older, use a nightly copy; they are kept 30 days. In Cloud Shell, or anywhere with `gcloud`, `age` and Postgres 18's tools:

```sh
gcloud storage ls gs://<project>-backups
gcloud storage cp gs://<project>-backups/<file>.dump.age .
age --decrypt --identity tensordojo-backup-key.txt --output copy.dump <file>.dump.age
pg_restore --dbname "<direct address of a NEW, empty Neon database>" --no-owner --exit-on-error copy.dump
```

Restore into a new database, look at it, and only then change the two addresses in Google's **Secret Manager** (`database-url`, `database-url-direct`) and release. Delete `copy.dump` afterwards: it holds everybody's data, unencrypted.

### Changing a secret

Add a new version in **Secret Manager** and start **Deploy** by hand right away. Each release fixes which version of `origin-secret` the API and the Worker use, so a new one changes nothing before that; for the few seconds between the two, signed-in people see errors. The other secrets are read whenever a copy of the API starts. A new `better-auth-secret` signs everybody out.

### Everything stopped

- **Nothing is released any more:** GitHub switches off nightly runs after 60 days without a commit. Switch them on again under **Actions**.
- **"The server is not answering" for everyone:** look at Cloud Run's logs first, then at Neon's dashboard: the free plan stops when its monthly hours are used up.
- **No more releases:** set `DEPLOY_ENABLED` to `false`. The site stays as it is, and there are no backups either.
- **Take the site offline:** set `DEPLOY_ENABLED` to `false` first, or the next release puts it back. Then, in Cloudflare, the Worker's **Settings > Domains & Routes**, disable its address. The API then refuses everybody, because only the Worker knows its secret.
