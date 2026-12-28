<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset=".github/images/logo-dark.png"><img src=".github/images/logo-light.png" alt="Elmo" width="240"></picture>
</p>

<p align="center">See which AI assistants recommend your projects, using the subscriptions you already pay for.</p>

<picture><source media="(prefers-color-scheme: dark)" srcset=".github/images/projects-dark.png"><img src=".github/images/projects-light.png" alt="All projects side by side, with how often each is named, its top competitor, and the questions competitors win" width="100%"></picture>

<p align="center"><sub>Screenshots use made-up projects and answers.</sub></p>

This is a fork of [Elmo](https://github.com/elmohq/elmo), the open-source AI visibility tracker. It asks Claude, ChatGPT and Gemini the questions your users would ask, then records whether they name you, which competitors they name, and which pages they cite.

> [!WARNING]
> **There is no login.** Anyone who can reach your instance can read and change everything, through the app, the API and MCP. Run it inside a [tailnet](https://tailscale.com/kb/1136/tailnet) or another private network, never on the public internet.

## What's Different from Elmo

| | Elmo | This fork |
| --- | --- | --- |
| **Getting answers** | Scrapers and model APIs, paid per use | Also your Claude, ChatGPT, Google AI and Grok plans |
| **Judging answers** | Jev | Jev, or GPT-6 Luna with an OpenAI key |
| **Schedule** | One for every model | Each model can have its own, such as Sonnet daily and Opus weekly |
| **Signing in** | Email and password | None |
| **Dashboard** | A page per metric, light only | All projects together, built around questions, light and dark |
| **Hosting** | Docker Compose or Elmo Cloud | Also plain systemd services, with nightly backups and a weekly site audit |

Elmo's scrapers and API providers still work here, and you need one of them for Google AI Overviews. The self-hosted dashboard has no separate pages for sentiment, share of voice, query fan-out or opportunities. If you want those, a login or a hosted version, use [the original](https://github.com/elmohq/elmo).

## A Look Inside

**Questions** shows who names you, engine by engine.

<picture><source media="(prefers-color-scheme: dark)" srcset=".github/images/questions-dark.png"><img src=".github/images/questions-light.png" alt="Each question with a check for every engine that named the project, and the competitors named" width="100%"></picture>

**Answers** opens the full text behind every result.

<picture><source media="(prefers-color-scheme: dark)" srcset=".github/images/answer-dark.png"><img src=".github/images/answer-light.png" alt="One full answer from Claude, with the companies it named and its sources" width="100%"></picture>

**Sources** lists the pages the engines cite, so you know where being mentioned counts.

<picture><source media="(prefers-color-scheme: dark)" srcset=".github/images/sources-dark.png"><img src=".github/images/sources-light.png" alt="Cited pages, with the engines that cite each one and how many answers do" width="100%"></picture>

## How It Works

<picture><source media="(prefers-color-scheme: dark)" srcset=".github/images/architecture-dark.svg"><img src=".github/images/architecture-light.svg" alt="The worker asks each question through Claude Code, Codex, Antigravity or Grok Build. GPT-6 Luna judges the answer, and PostgreSQL stores it for the dashboard, API and MCP." width="100%"></picture>

Each vendor's command-line app runs in its own [bubblewrap](https://github.com/containers/bubblewrap) sandbox with its own sign-in. It can't see your files or personal instructions, so answers aren't tailored to you. Apps connected to your ChatGPT account are switched off, and a ChatGPT answer that used anything besides web search is thrown out.

Tracking pauses once half of a plan's usage window is gone, whoever used it, so there's room left for your own work. You can change that limit.

A few limits to know about:

- Answers come from the vendor's model and web search, not its consumer app, so they can differ from what people see there.
- Grok's command-line app rarely searches the web, so its answers say little about your visibility.
- Check each vendor's terms before automating a subscription.

## Run It

You need a Linux machine with systemd, bubblewrap, and the command-line apps for the plans you want to use, in `/usr/bin` or `~/aeo/engines/bin`. Then put these in `~/aeo`:

- `app`: a clone of this repo
- `pg`: a PostgreSQL 18 build, so that `pg/bin/postgres` exists
- `node`: Node.js 24 with pnpm, so that `node/bin/node` exists

```bash
APP_URL=https://<machine>.<tailnet>.ts.net ~/aeo/app/deploy/deploy.sh
~/aeo/app/deploy/login.sh openai claude codex
tailscale serve --bg 3100
```

`login.sh` asks for an OpenAI key for Luna, then signs in to Claude and ChatGPT. Add `antigravity` or `grok` for those plans. Use `tailscale serve`, not `tailscale funnel`, which would put it on the internet.

Settings live in `~/aeo/env`. The [subscriptions guide](packages/docs/content/docs/user-guide/providers.mdx#subscriptions) covers models, schedules and usage limits, and the [configuration reference](packages/docs/content/docs/developer-guide/configuration.mdx) covers the rest. To update, run `deploy.sh` again.

## Connect an Agent

The MCP server needs no key:

```bash
claude mcp add --transport http elmo https://<machine>.<tailnet>.ts.net/api/mcp
```

The [MCP](packages/docs/content/docs/api/mcp.mdx) and [REST API](packages/docs/content/docs/api/index.mdx) docs list what it can do. The [`aeo` skill](skills/aeo/SKILL.md) teaches a coding agent how to act on the results.

## Credits

Elmo is made by [Blue Whale Software](https://www.elmohq.com) and its [contributors](https://github.com/elmohq/elmo/graphs/contributors). This fork isn't affiliated with them. Both are under the [MIT License](LICENSE.md).
