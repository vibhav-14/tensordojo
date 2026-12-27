#!/usr/bin/env bash
# Prepares a Google Cloud project for the API, once. Run it in Cloud Shell (docs/deploying.md), which
# is signed in as you already. Running it again is safe: what exists is kept or updated.
#
#   PROJECT=my-project SITE_URL=https://tensordojo.example bash deploy/setup-google.sh
#
# It asks for the two Neon addresses and never prints them. Afterwards it prints the settings that
# GitHub needs; none of those is a secret.
set -euo pipefail

: "${PROJECT:?Set PROJECT to the Google Cloud project id}"
: "${SITE_URL:?Set SITE_URL to the address the site will have, e.g. https://...}"
REGION=${REGION:-asia-southeast1}         # The database must be in the same city.
BACKUP_REGION=${BACKUP_REGION:-us-central1} # One of the three with free storage, far from the database.
REPOSITORY=${REPOSITORY:-vibhav-14/tensordojo}
# `gh api repos/<repository> --jq .id`. Unlike the name, nobody else can ever have it.
REPOSITORY_ID=${REPOSITORY_ID:-1475814081}
SERVICE=tensordojo-api
IMAGES=tensordojo
MAX_COPIES=3
SITE_URL=${SITE_URL%/}
BUCKET=$PROJECT-backups

gcloud config set project "$PROJECT" --quiet
NUMBER=$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')
DEPLOYER=github-deploy@$PROJECT.iam.gserviceaccount.com
BACKUP=github-backup@$PROJECT.iam.gserviceaccount.com
RUNTIME=api-runtime@$PROJECT.iam.gserviceaccount.com

echo "== Services"
gcloud services enable run.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com \
  storage.googleapis.com monitoring.googleapis.com

echo "== Accounts for the API, the release and the backup"
for name in api-runtime github-deploy github-backup; do
  gcloud iam service-accounts describe "$name@$PROJECT.iam.gserviceaccount.com" >/dev/null 2>&1 ||
    gcloud iam service-accounts create "$name"
done

echo "== Secrets"
secret_exists() { gcloud secrets versions access latest --secret="$1" >/dev/null 2>&1; }
put_secret() { # name, value on stdin
  gcloud secrets describe "$1" >/dev/null 2>&1 ||
    gcloud secrets create "$1" --replication-policy=automatic
  gcloud secrets versions add "$1" --data-file=-
}
ask_address() { # secret name, question, what the host must (or must not) contain
  secret_exists "$1" && return
  local value
  read -rsp "$2: " value && echo
  case "$value" in
    postgres://* | postgresql://*) ;;
    *) echo "That does not start with postgresql://" >&2 && exit 1 ;;
  esac
  if [ "$3" = pooled ] && [[ $value != *-pooler.* ]]; then
    echo "The pooled address has -pooler in its host" >&2 && exit 1
  fi
  if [ "$3" = direct ] && [[ $value == *-pooler.* ]]; then
    echo "This one must not have -pooler in its host" >&2 && exit 1
  fi
  printf %s "$value" | put_secret "$1"
}
ask_address database-url "Neon address with connection pooling" pooled
ask_address database-url-direct "Neon address without connection pooling" direct
for name in better-auth-secret origin-secret; do
  secret_exists "$name" || openssl rand -hex 32 | tr -d '\n' | put_secret "$name"
done

read_secret() { # secret, account
  gcloud secrets add-iam-policy-binding "$1" --member="serviceAccount:$2" \
    --role=roles/secretmanager.secretAccessor >/dev/null
}
for name in database-url better-auth-secret origin-secret; do read_secret "$name" "$RUNTIME"; done
for name in database-url-direct origin-secret; do read_secret "$name" "$DEPLOYER"; done
read_secret database-url-direct "$BACKUP"

echo "== Images: the newest ten are kept, to go back to"
gcloud artifacts repositories describe "$IMAGES" --location="$REGION" >/dev/null 2>&1 ||
  gcloud artifacts repositories create "$IMAGES" --location="$REGION" --repository-format=docker
policy=$(mktemp)
cat >"$policy" <<'JSON'
[
  { "name": "keep-newest", "action": { "type": "Keep" }, "mostRecentVersions": { "keepCount": 10 } },
  { "name": "delete-rest", "action": { "type": "Delete" }, "condition": { "tagState": "any" } }
]
JSON
gcloud artifacts repositories set-cleanup-policies "$IMAGES" --location="$REGION" \
  --policy="$policy" --no-dry-run >/dev/null
gcloud artifacts repositories add-iam-policy-binding "$IMAGES" --location="$REGION" \
  --member="serviceAccount:$DEPLOYER" --role=roles/artifactregistry.writer >/dev/null

echo "== The API's service, with a stand-in image until the first release"
image=us-docker.pkg.dev/cloudrun/container/hello
if gcloud run services describe "$SERVICE" --region="$REGION" >/dev/null 2>&1; then
  image=$(gcloud run services describe "$SERVICE" --region="$REGION" \
    --format='value(spec.template.spec.containers[0].image)')
fi
# At most MAX_COPIES, so a flood of requests has a highest possible price. Each holds few database
# connections, because the database's limit is shared.
gcloud run deploy "$SERVICE" --image="$image" --region="$REGION" --quiet \
  --service-account="$RUNTIME" --allow-unauthenticated \
  --min-instances=0 --max-instances="$MAX_COPIES" --concurrency=80 --cpu=1 --memory=512Mi \
  --cpu-boost --timeout=160 \
  --set-env-vars="NODE_ENV=production,WEB_ORIGIN=$SITE_URL,BETTER_AUTH_URL=$SITE_URL,TRUSTED_IP_HEADER=x-client-ip,DATABASE_POOL_MAX=5" \
  --set-secrets="DATABASE_URL=database-url:latest,BETTER_AUTH_SECRET=better-auth-secret:latest,ORIGIN_SECRET=origin-secret:latest"
gcloud run services add-iam-policy-binding "$SERVICE" --region="$REGION" \
  --member="serviceAccount:$DEPLOYER" --role=roles/run.developer >/dev/null
gcloud iam service-accounts add-iam-policy-binding "$RUNTIME" \
  --member="serviceAccount:$DEPLOYER" --role=roles/iam.serviceAccountUser >/dev/null

echo "== Backups: kept 30 days; the backup job can add files but not read, change or delete them"
gcloud storage buckets describe "gs://$BUCKET" >/dev/null 2>&1 ||
  gcloud storage buckets create "gs://$BUCKET" --location="$BACKUP_REGION" \
    --uniform-bucket-level-access --public-access-prevention
cat >"$policy" <<'JSON'
{ "rule": [{ "action": { "type": "Delete" }, "condition": { "age": 30 } }] }
JSON
gcloud storage buckets update "gs://$BUCKET" --lifecycle-file="$policy" --soft-delete-duration=0
rm "$policy"
gcloud storage buckets add-iam-policy-binding "gs://$BUCKET" \
  --member="serviceAccount:$BACKUP" --role=roles/storage.objectCreator >/dev/null

echo "== GitHub signs in without a key: only this repository's jobs in the 'production' environment"
gcloud iam workload-identity-pools describe github --location=global >/dev/null 2>&1 ||
  gcloud iam workload-identity-pools create github --location=global --display-name=GitHub
condition="assertion.repository_id == '$REPOSITORY_ID' && assertion.environment == 'production'"
mapping="google.subject=assertion.sub,attribute.workflow=assertion.workflow_ref"
if gcloud iam workload-identity-pools providers describe actions --location=global \
  --workload-identity-pool=github >/dev/null 2>&1; then
  verb=update-oidc
else
  verb=create-oidc
fi
gcloud iam workload-identity-pools providers "$verb" actions --location=global \
  --workload-identity-pool=github --issuer-uri=https://token.actions.githubusercontent.com \
  --attribute-mapping="$mapping" --attribute-condition="$condition"
allow_workflow() { # account, workflow file
  gcloud iam service-accounts add-iam-policy-binding "$1" --role=roles/iam.workloadIdentityUser \
    --member="principalSet://iam.googleapis.com/projects/$NUMBER/locations/global/workloadIdentityPools/github/attribute.workflow/$REPOSITORY/.github/workflows/$2@refs/heads/main" \
    >/dev/null
}
allow_workflow "$DEPLOYER" deploy.yml
allow_workflow "$BACKUP" backup.yml

cat <<DONE

Done. In GitHub: Settings > Secrets and variables > Actions > Variables, add:

  GCP_PROJECT            $PROJECT
  GCP_REGION             $REGION
  GCP_IDENTITY_PROVIDER  projects/$NUMBER/locations/global/workloadIdentityPools/github/providers/actions
  BACKUP_BUCKET          $BUCKET
  SITE_URL               $SITE_URL
DONE
