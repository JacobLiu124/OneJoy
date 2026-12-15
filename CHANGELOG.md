# Changelog

All notable changes to OneJoy are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Engineering setup: CI on every pull request, Dependabot, issue and pull request templates, CODEOWNERS,
  contributing guide, security policy, architecture decision records, Prettier and EditorConfig.
- Scripture quotes: type `@` and a passage (`@john3:16`, `@JHN3:16`) in a reflection. Each quote is
  checked with YouVersion (NIV) before saving and opens YouVersion's card when tapped.
- Security headers on every page (no framing by other sites, nosniff, referrer and permissions policies).
- Debates, behind a switch that starts off: two teams, seven timed turns, shared drafts, comments and an
  Inbox on Today. Comes with reports, votes to remove a teammate, probation and bans, and an email when a
  team has 3 hours left. `docs/launch/debates-switch.md` has the steps to set it up and turn it on.

### Changed

- Reading reflections no longer have Scripture and Words of the verse boxes; migration 15 moves any
  typed verse into the post text and drops those columns.
- Deleting an account no longer deletes your posts and comments. They stay up as "Former user", and
  everyone who already had an account gets a one-time notice about it.
- Today shows the week as seven boxes and your current streak, on one line. Best streak is gone.
- Groups: the search stands out, and New group stays on one line on phones.

### Fixed

- `/auth/sign-out` only clears a session whose account is gone, so another site can't sign you out.
- Unexpected errors behind "Something went wrong" are now logged on the server.
- Long usernames wrap on phones instead of spilling out of the post.
- The top menu stays on one line on tablets, and its Moderation link has a name for screen readers.

## [0.1.0] - 2026-11-24

First working version (MVP).

### Added

- Shared chapter of the day, with a reading plan site admins can edit.
- "I read it" check-ins and weekly streaks against a personal goal (1–7 days a week).
- Public and private groups with denomination tags, invite links, owners and admins.
- Reading reflections with typed-in scripture, general group posts, replies and prayer reactions.
- Daily global thread for the shared chapter, with an archive of past days.
- "Who read today" row showing friends from your groups.
- Moderation: reports, a moderation queue, remove, warn, mute, ban, blocking, newcomer slow mode and an action log.
- Read-only demo account, settings, account deletion, light and dark mode.
- "Together" visual design with Lucide icons.

### Security

- Row-level security on every table; internal helpers aren't callable by clients.
- Removed content can't be read back through reports; muted and banned users can't edit old posts.
- The demo account's password and email can't be changed; sign-in redirects only go to same-site paths.

[Unreleased]: https://github.com/JacobLiu124/bible-reading-companion/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/JacobLiu124/bible-reading-companion/releases/tag/v0.1.0
