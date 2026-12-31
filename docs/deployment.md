# Deployment

WordSpeltWrong runs on a single DigitalOcean Droplet, deployed with [Kamal](https://kamal-deploy.org) from GitHub Actions.

- **App:** Docker image built in GitHub Actions, published to GitHub Container Registry (GHCR) as `ghcr.io/demccormack/wordspeltwrong:<git-sha>`.
- **Routing and HTTPS:** Kamal Proxy, with automatic Let's Encrypt certificates.
- **Database:** PostgreSQL 18 as a Kamal accessory on the same Droplet, with a persistent host directory. It publishes no ports and is reachable only from other containers on the Kamal Docker network.

**This repository is public. Never commit secret values, server addresses or key material. Never paste them into issues, pull requests or comments.** Only secret _names_ appear in the repository.

## 1. Provision the Droplet (maintainer, one-off)

Do this privately in the DigitalOcean console and your own terminal. Creating the Droplet incurs cost, so it needs your explicit decision.

1. **Create the Droplet:** Ubuntu LTS, Basic plan with 2 GB RAM / 1 vCPU, Sydney (`syd1`) region, dedicated to this project. Do not reuse the existing WordPress Droplet.
2. **Create a dedicated deploy SSH key pair** on your machine (not your personal key):

   ```sh
   ssh-keygen -t ed25519 -f ~/.ssh/wordspeltwrong_deploy -C "wordspeltwrong-deploy"
   ```

   Add the public key (`.pub`) when creating the Droplet. Keep the private key private.

3. **Create a deployment user** and disable root and password SSH login. As root on the Droplet:

   ```sh
   adduser --disabled-password --gecos "" deploy
   usermod -aG sudo deploy
   echo "deploy ALL=(ALL) NOPASSWD:ALL" > /etc/sudoers.d/deploy && chmod 440 /etc/sudoers.d/deploy
   mkdir -p /home/deploy/.ssh && cp ~/.ssh/authorized_keys /home/deploy/.ssh/
   chown -R deploy:deploy /home/deploy/.ssh && chmod 700 /home/deploy/.ssh
   ```

   Then set `PermitRootLogin no` and `PasswordAuthentication no` in `/etc/ssh/sshd_config`, and run `systemctl restart ssh`. Confirm you can log in as `deploy` in a second terminal **before** closing the root session.

4. **Install Docker** from Docker's official `apt` repository (Kamal can install Docker itself, but this keeps updates under apt). As `deploy`, following the [Docker docs](https://docs.docker.com/engine/install/ubuntu/):

   ```sh
   sudo apt update && sudo apt install -y ca-certificates curl
   sudo install -m 0755 -d /etc/apt/keyrings
   sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
   sudo chmod a+r /etc/apt/keyrings/docker.asc
   sudo tee /etc/apt/sources.list.d/docker.sources <<EOF
   Types: deb
   URIs: https://download.docker.com/linux/ubuntu
   Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
   Components: stable
   Architectures: $(dpkg --print-architecture)
   Signed-By: /etc/apt/keyrings/docker.asc
   EOF
   sudo apt update
   sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
   sudo usermod -aG docker deploy
   ```

   Log out and back in so the `docker` group applies, then check `docker --version`.

5. **Firewall.** Allow only SSH, HTTP and HTTPS:

   ```sh
   sudo ufw default deny incoming && sudo ufw default allow outgoing
   sudo ufw allow 22/tcp && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp
   sudo ufw enable
   ```

   **Docker and UFW:** Docker edits iptables directly, so a container port published with `-p` bypasses UFW. Kamal Proxy intentionally publishes 80 and 443. The PostgreSQL accessory in `config/deploy.yml` deliberately has **no `port:` mapping**, so it is not reachable from outside. Never add one. You can also add a DigitalOcean Cloud Firewall (free) allowing only 22, 80 and 443 as a second layer.

6. **Automatic updates for the OS and Docker:**

   ```sh
   sudo apt install -y unattended-upgrades && sudo dpkg-reconfigure -plow unattended-upgrades
   ```

   By default this only covers Ubuntu security updates. To include Docker packages from Docker's repository, create `/etc/apt/apt.conf.d/52unattended-upgrades-docker`:

   ```
   Unattended-Upgrade::Origins-Pattern {
       "origin=Docker";
   };
   ```

   Check with `sudo unattended-upgrade --dry-run --debug`. A Docker upgrade restarts the daemon, so expect a brief blip while containers restart.

7. **DNS:** create an `A` record for `wordspeltwrong.io` pointing to the Droplet's IPv4 address. Certificates cannot be issued until it resolves.
8. **Record the host key** so deployments can verify the server (run from your machine):

   ```sh
   ssh-keyscan -t ed25519 <droplet-ip>
   ```

   Compare the fingerprint with the one in the DigitalOcean console, then use the output as the `DEPLOY_KNOWN_HOSTS` secret.

## 2. GitHub configuration (maintainer, one-off)

In the repository, go to **Settings → Environments → New environment**, name it `production`, and:

- Under **Deployment branches and tags**, select **Selected branches and tags** and allow only `main`. This keeps production secrets away from any other branch.
- Optionally add yourself as a required reviewer for manual approval.

Add these as **environment secrets** on `production` (not repository secrets, so pull request workflows can never read them):

| Secret                             | Where to get it                                                                                        |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `DEPLOY_HOST`                      | The Droplet's IPv4 address.                                                                            |
| `DEPLOY_SSH_PRIVATE_KEY`           | Contents of `~/.ssh/wordspeltwrong_deploy` from step 1.2.                                              |
| `DEPLOY_KNOWN_HOSTS`               | Output of `ssh-keyscan` from step 1.8.                                                                 |
| `RAILS_MASTER_KEY`                 | Contents of your local, git-ignored `config/master.key`.                                               |
| `WORDSPELTWRONG_DATABASE_PASSWORD` | Generate a long random value: `openssl rand -base64 36`. It is used by both the app and the accessory. |

Set them with `gh secret set <NAME> --env production` (it prompts for the value, so it never enters your shell history). No registry secret is needed: the workflow uses the short-lived `GITHUB_TOKEN` to push and pull images.

Workflows run with read-only repository permissions by default; only the deploy job is granted `packages: write`. The deploy workflow never runs on pull requests.

**Daily flattening reminders** also need a VAPID key pair, kept in Rails credentials (encrypted with `RAILS_MASTER_KEY`), so no extra secret is required. Generate a pair with `bin/rails runner 'key = WebPush.generate_key; puts key.public_key, key.private_key'`, then add it with `bin/rails credentials:edit`:

```yaml
vapid:
  public_key: <public key>
  private_key: <private key>
```

Keep the same pair once reminders are live: changing it invalidates every existing subscription.

## 3. First deployment

1. Merge to `main` (or open **Actions → Deploy → Run workflow**).
2. For the very first run, choose action **`setup`**. This installs Docker if needed, boots Kamal Proxy and the PostgreSQL accessory, then deploys the app.
3. The app container's entrypoint runs `bin/rails db:prepare`, which creates the database and loads/migrates the schema.
4. The pipeline then checks `https://wordspeltwrong.io/up`.

After the first deployment, set the GHCR package visibility as you prefer under your profile's **Packages**. Private is fine.

## 4. Automated deployments

Every push to `main` runs **Deploy**:

1. The full CI suite runs (tests, RuboCop, Prettier, Brakeman, Docker build and Kamal config validation). If anything fails, nothing is deployed.
2. Kamal builds the production image on the GitHub runner (never on the Droplet), tags it with the commit SHA and pushes it to GHCR.
3. Kamal starts the new container, waits for `/up` to pass Kamal Proxy's health check, then switches traffic. An unhealthy release never receives traffic.
4. A final check confirms the public site is healthy.

Only one production deployment runs at a time; others queue.

**Migrations** run on container start, before the new release receives traffic, while the previous release keeps serving. Write migrations so the _previous_ release still works against the new schema (add columns and tables, don't drop or rename in the same release; remove them in a later one). That keeps rollbacks safe.

## 5. Manual deployments and rollbacks

**Redeploy:** Actions → Deploy → Run workflow → action `deploy`.

**Roll back:**

1. Find the SHA of a previous release: `gh run list --workflow Deploy`, or the GHCR package tags, or `bin/kamal app containers` locally.
2. Actions → Deploy → Run workflow → action `rollback`, version = the full 40-character SHA.

Rollback starts the previous container (kept on the server) and switches traffic back to it. It does not undo database migrations, hence the migration rule above.

**From your own machine**, export the secret names from `.kamal/secrets` in your shell, then run `bin/kamal <command>`. Do not write values to files in the repo.

## 6. Database

- **Persistent storage:** the host directory `/home/deploy/wordspeltwrong-db/data` (Kamal accessory `db`). Deployments never recreate it; only `bin/kamal accessory remove db` would.
- **Upgrading PostgreSQL major versions** requires a dump and restore; don't just change the image tag.

**Back up (manual).** Run from your own machine, with `<droplet-ip>` replaced by the server address. The dump is streamed over SSH, so it never lands on the Droplet:

```sh
ssh deploy@<droplet-ip> \
  "docker exec wordspeltwrong-db pg_dump -U wordspeltwrong -Fc wordspeltwrong_production" \
  > backup.dump
pg_restore --list backup.dump | head   # sanity check the archive
```

Store backups outside the repository and off the Droplet. (Avoid `kamal accessory exec` for dumps: its own output can be mixed into the file.)

**Test a restore into a scratch database** (safe; production is untouched). Do this after any change to the backup procedure:

```sh
ssh deploy@<droplet-ip> "docker exec wordspeltwrong-db createdb -U wordspeltwrong restore_test"
ssh deploy@<droplet-ip> "docker exec -i wordspeltwrong-db pg_restore -U wordspeltwrong -d restore_test --no-owner" < backup.dump
ssh deploy@<droplet-ip> "docker exec wordspeltwrong-db psql -U wordspeltwrong -d restore_test -c 'select count(*) from schema_migrations;'"
ssh deploy@<droplet-ip> "docker exec wordspeltwrong-db dropdb -U wordspeltwrong restore_test"
```

**Restore into production** (disaster recovery): follow the same `pg_restore` command with `-d wordspeltwrong_production --clean --if-exists` instead of the scratch database. Consider stopping the app first with `bin/kamal app stop`, then start it again with `bin/kamal app boot`.

**Before storing valuable user data**, set up automated off-site backups (for example a nightly `pg_dump` to DigitalOcean Spaces or other object storage) and perform a verified restore into a scratch database. The application currently stores user state in the browser, so this is not yet required.

**Future migration to managed PostgreSQL:** restore a dump into a managed instance, set `DATABASE_URL` (as a Kamal secret) or `DATABASE_HOST` to point at it, redeploy, then remove the `db` accessory.

## 7. Scheduled reminders

The `scheduler` role in `config/deploy.yml` runs `bin/rails push_notifications:schedule` in a second container from the same image. Every five minutes it sends the daily flattening reminders that are due (12:15 pm to 8 pm in each subscriber's time zone), records each delivery so it is never repeated, and deletes subscriptions the push service reports as expired. It receives no web traffic. Check it with `bin/kamal app logs --roles scheduler`.

## 8. Logs and monitoring

- **App logs:** `bin/kamal app logs -f` (add `--since 1h`). **Proxy logs:** `bin/kamal proxy logs`. **Database logs:** `bin/kamal accessory logs db`. Docker rotates container logs (10 MB cap per `config/deploy.yml`).
- **Uptime:** add a free external monitor (for example UptimeRobot) for `https://wordspeltwrong.io/up`.
- **CPU, memory and disk:** enable the DigitalOcean Droplet monitoring agent and create alert policies for CPU, memory and disk. Check disk occasionally with `df -h` and `docker system df` (database directory included).
- **HTTPS certificates:** Kamal Proxy renews Let's Encrypt certificates automatically. Check expiry in a browser or with your uptime monitor.
- **Billing:** set a billing alert in the DigitalOcean account settings.

## 9. Troubleshooting

| Symptom                             | Check                                                                                                                 |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Deploy fails at health check        | `bin/kamal app logs`. Usually a missing secret, a failing `db:prepare`, or DB not booted (run action `setup`).        |
| Certificate not issued              | DNS `A` record must resolve to the Droplet; ports 80 and 443 must be open.                                            |
| `Kamal` reports a deploy lock       | Another deploy is running, or one was interrupted. Confirm none is running, then `bin/kamal lock release`.            |
| SSH host key / authentication error | Re-check `DEPLOY_KNOWN_HOSTS`, `DEPLOY_SSH_PRIVATE_KEY` and `DEPLOY_HOST` secrets, and that user `deploy` can log in. |
| Cannot connect to the database      | `bin/kamal accessory details db`; confirm the password secret matches the one used when the accessory first booted.   |
| Image pull denied                   | Confirm the workflow has `packages: write` and the package belongs to this repository.                                |

## 10. Future scaling

The app container is stateless, so it can scale in stages without redesign:

1. Resize the Droplet.
2. Move PostgreSQL to a managed database (section 6).
3. Add a dedicated background job worker role in `config/deploy.yml` if needed.
4. Add more application Droplets under `servers.web` (they share the same database and secrets).
5. Put a DigitalOcean load balancer in front, then scale roles independently.

None of this is needed until demand justifies it.
