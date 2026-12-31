# WordSpeltWrong

<div align="center">

<h2>Fully functional.<br>Completely useless.</h2>

<h3>Enterprise-grade software for the achievement of absolutely nothing.</h3>

<p>
Meticulously crafted. Utterly pointless.<br>
Rich in features. Unburdened by utility.
</p>

<p>
<strong>WordSpeltWrong</strong> explores the intersection between engineering excellence and complete nonsense.
</p>

<p>
<strong>Everything works. Nothing needs to.</strong>
</p>

<p>
<em>Built with purpose. Without a purpose.</em>
</p>

<h3><em>✨ 1% flatter every day. ✨</em></h3>

</div>

Rails 8.1 monolith with PostgreSQL, Hotwire (Turbo + Stimulus), Tailwind CSS and importmaps.

## Local setup

Requirements: Ruby (see `.ruby-version`), Node (see `.nvmrc`) and PostgreSQL running locally.

```sh
bin/setup      # installs gems, prepares the database, starts the server
bin/dev        # Rails server + Tailwind watcher
```

Open <http://localhost:3000>.

Optional local settings live in `.env` (git-ignored, loaded in development, not in tests): `cp .env.example .env`. Everything works without it except push reminders, which need VAPID keys.

## Checks

```sh
bundle exec rspec     # tests (request + system specs)
node --test spec/javascript/*.mjs  # flatness, brand assets and local persistence
bin/rubocop           # lint (rubocop-rails-omakase)
npx prettier@3 --check "app/javascript/**/*.js" ".vscode/*.json" "*.md" ".github/**/*.md"  # JS/JSON/Markdown formatting
bin/brakeman          # security static analysis
bin/importmap audit   # JS vulnerabilities
```

CI (GitHub Actions) runs these checks on every pull request, except
`bin/importmap audit` (and `bin/importmap outdated`): JavaScript vulnerabilities
and outdated packages are checked weekly instead, opening an issue rather than
blocking unrelated pull requests. Dependabot covers gem vulnerabilities and
updates. The standalone flatness tests additionally require Node.

## Generated assets

The logo, favicon, preloader mark and Science of Flatness figures are generated from the flatness model, the mathematical expression of McCormack's Law of Asymptotic Flattening. After changing the model or `lib/asymptote.js`, run:

```sh
npm install                              # first time only (dev tooling)
node script/generate_assets.mjs    # SVGs, PNG icons, partials and constants
```

`--check` verifies every generated file is up to date, including the PNGs. CI installs with `npm ci`, so the renderer version is pinned by `package-lock.json`.

## Editor

`.vscode/` contains recommended extensions and settings (auto-save on focus change, format and lint on save). Prettier formats JavaScript, JSON and Markdown; RuboCop formats Ruby.

## UI building blocks

- Tokens and component classes (`btn-primary`, `card`, `notification`): `app/assets/tailwind/application.css`
- Partials: `app/views/components/` (`button`, `card`, `notification`, `celebration`)
- Confetti: `celebration` Stimulus controller (respects reduced motion)

## Daily flattening reminders

Visitors can opt in to a Web Push reminder at 12:15 pm in their own time zone. Subscriptions are anonymous `PushSubscription` records; the messages live in `FlatteningReminder`. Reminders need VAPID keys (locally in `.env`, see `.env.example`); without them the suggestion banner is hidden and nothing is sent. To send any reminders that are due, run:

```sh
bin/rails push_notifications:deliver   # once
bin/rails push_notifications:schedule  # every five minutes, until stopped
```

## Deployment and security

Production runs on a DigitalOcean Droplet, deployed with Kamal from GitHub Actions. See [docs/deployment.md](docs/deployment.md) for provisioning, secrets, deployments, rollbacks and backups. To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Dependency updates

Dependabot opens weekly PRs for gems and GitHub Actions; patch and minor updates auto-merge once required checks pass. Major updates, Ruby, Turbo and Stimulus are reviewed by hand, and Rails only auto-merges patch releases (minor/major upgrades follow the Rails upgrade guide). Vendored importmap packages (e.g. canvas-confetti) are not tracked by Dependabot; a weekly workflow runs `bin/importmap outdated` and opens an issue.

## Licence and contributing

Source-available under the [Elastic License 2.0](LICENSE) (see [docs/licensing.md](docs/licensing.md)). Contributions require the [CLA](CLA.md); see [CONTRIBUTING.md](CONTRIBUTING.md).
