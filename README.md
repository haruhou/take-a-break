# Take a break ✳

A small pack of desktop dogs for people who work together. A quiet, playful alternative to intrusive workplace notifications. Made for rooms of 5–10 friends or colleagues.

**Version:** 0.3.0-review.4 (preview). MIT licensed. A standalone desktop companion with ten pixel-art dog breeds and its own team hub.

## Downloads

Download the **[v0.3.0-review.4 preview](https://github.com/haruhou/take-a-break/releases/tag/v0.3.0-review.4)** for your device. No GitHub account is required for these public release assets.

| Platform | Download | How to open |
| --- | --- | --- |
| Windows (Intel / AMD 64-bit) | [Windows x64 ZIP](https://github.com/haruhou/take-a-break/releases/download/v0.3.0-review.4/take-a-break-v0.3.0-review.4-windows-x64-portable.zip) | Extract the entire folder, then open `Take a break.exe`. |
| macOS (Apple Silicon) | [Mac Apple Silicon ZIP](https://github.com/haruhou/take-a-break/releases/download/v0.3.0-review.4/take-a-break-v0.3.0-review.4-mac-apple-silicon.zip) | Extract and open `Take a break.app`. |
| macOS (Intel) | [Mac Intel ZIP](https://github.com/haruhou/take-a-break/releases/download/v0.3.0-review.4/take-a-break-v0.3.0-review.4-mac-intel.zip) | Extract and open `Take a break.app`. |

These preview builds are unsigned and not notarized. Follow your organization's software installation and security policies. Download the correct architecture and quit any earlier version before launching.

**Join your team:** Download the desktop app → choose **Join room** → paste the full invite link your team owner gives you → set your dog name and breed. No Cloudflare account or room-creation key is needed for participants. A shared Hub URL alone is not the room invitation.

**创建或加入团队：** 房主部署独立 Hub 并建立房间，再分享邀请链接。同事下载对应系统的 ZIP、解压打开，点击 **Join room** 粘贴邀请链接即可。云端免费试用版每个 Hub 支持一个最多 10 人的房间；不同团队可分别部署。请勿公开建房密钥或房间邀请。

## Features

- Create a private invite-code room with up to 10 members.
- Use only a dog name. Choose Teddy, Bichon, Dachshund, Dalmatian, Golden Retriever, Corgi, Shiba Inu, Beagle, French Bulldog or German Shepherd, with natural coats and five accessory choices.
- Every dog sits facing forward at rest and runs in the direction you drag it. The nine new breeds use two side-profile gallop frames; Teddy retains its full original animations.
- See teammates' online state and set Available, Focus, Meeting or On a break.
- Send a coffee/lunch invitation, high five, treat, stretch prompt, hello, or a short message to one teammate. Choose **All dogs** to send once to every eligible room member; history displays a single group event.
- Incoming interactions appear as small speech bubbles; Focus and Meeting block direct interactions and exclude those members from broadcasts. Offline, non-busy members can read received events later.
- Desktop mode: transparent, draggable, always-on-top dog by default. The capsule appears when you hover; message, little interactions and team are the only primary controls. Panels open only when you need them.
- Self-host a local Node hub or an independent Cloudflare Workers + D1 hub. No analytics or work-calendar access.

## Run locally

Requires Node.js 22 or newer. The hub and web preview have **zero runtime dependencies**.

```sh
npm start
```

Open http://127.0.0.1:3211 in a browser. Create a room and use its invite code from a second browser profile/private window to test interaction. The browser shows the same compact companion layout, but is not a native always-on-top desktop window.

## Desktop app (development)

```sh
npm ci
npm run desktop
```

The app opens directly as a small floating dog. Click the dog to pet it, drag the dog to see it run in the direction you move, or hover over it to reveal the three-icon control capsule. Right-click the dog (or open Team → Settings) to customize it. Click a control again or press Escape to close its panel. Incoming interactions appear briefly in a speech bubble; click the envelope to see your history. The desktop app starts a local hub automatically. Use **Change hub** on the welcome panel or in settings for shared team use.

Build for your own OS using `npm run dist -- --publish never`. The manual GitHub Actions workflow can build Mac, Windows and Linux artifacts. These are review builds, not signed/notarized public releases. Verify launch, drag, always-on-top window, reconnect and company installation policy on actual target devices before distributing.

## Team setup

One team member or approved administrator runs the hub on an approved shared host. All users need to connect to **the same hub address** (not their own localhost). In a workplace, prefer an approved internal host, HTTPS via an authenticated reverse proxy with the original Host preserved, firewall restrictions, and your company's approval before using any external communication tool.

### LAN pilot (one host, 5–10 people)

For a trusted, company-approved test LAN only: choose a host PC that will stay online; install Node 22+ on that host. Open this project folder and run:

```sh
HOST=0.0.0.0 PORT=3211 PUBLIC_URL=http://192.168.1.20:3211 npm start
```

On Windows PowerShell: `$env:HOST='0.0.0.0'; $env:PORT='3211'; $env:PUBLIC_URL='http://192.168.1.20:3211'; npm start`.

Replace the example IP with the host computer’s reachable LAN address. The host should open that address (or use **Change hub** in the desktop app), create one team room, then choose **Copy invite**. Share the invitation with teammates.

- Desktop: **Join room**, paste the full invitation link (or copy the invite text), enter a dog name and choose a breed. When switching hubs, the app verifies the new hub, asks for confirmation for plain HTTP, and opens the join form with the code populated; enter the name if prompted.
- Browser: open the invite link directly for a quick cross-device test. A bare code only works when already connected to the right hub.
- For the pilot, the host process must remain running and the team members must be able to reach its port. A room created at localhost is a single-computer test; it is not automatically shared over the LAN. Never send business-confidential information over an unencrypted LAN.

### Cloudflare Free pilot

See [Cloudflare deployment](cloud/README.md) for an independent Workers + D1 deployment for a single team of up to ten dogs. No paid tier or other project resources are needed. Each deployed Hub hosts one private room. Sync happens about every 15–17 seconds; free limits are account-wide.

### Later rollout

Use a company-approved internal or managed server with HTTPS, access controls, a persistent data volume and appropriate backup/retention policies. Cloudflare deployment is optional; a local review does not provision or pay for a cloud service or publish a GitHub release.

Review data lives in `.data-review/rooms.json` by default; set `DATA_FILE` to use another file. Desktop review data is in the separate `review-v03` subfolder of Electron's userData directory. The review does not touch v0.2 data. It is excluded from the repository. Back up the file securely if needed.

## Privacy and boundaries

Invite codes are random 48-bit room identifiers; member sessions use random 256-bit bearer tokens, stored hashed on the hub. The hub only returns events sent or received by the authenticated person. Group events snapshot the eligible recipient list at send time; later joiners and skipped busy members cannot see those events. The list of recipient IDs is not exposed by the events API. The host administrator can read the local database; it is **not end-to-end encrypted**. The client stores its session in local storage. Keep the room invite and device private. Focus/Meeting block new messages and actions until available again; a skipped broadcast is not delivered retroactively. Offline users eligible at send time may read their history later. Local hub presence expires after 25 seconds without a heartbeat; activity is refreshed about every 2.5 seconds. Cloud hubs refresh state about every 15–17 seconds. The owner can remove stale members; leaving deletes that membership and associated events. Events are pruned after seven days on new sends and capped to 600 per room. This is a trusted-small-team MVP, not an internet-scale chat service: do not expose directly to the public Internet, use approved access controls and HTTPS. Authentication/account recovery, encrypted storage, full audit and admin controls are future work.

## Tests and contribution

```sh
npm test
# Optional browser UI test (after npm ci):
npx playwright install chromium
npm run test:ui
```

`server.cjs` is the self-hosted JSON API and static server. `public/` is the shared browser and desktop renderer. `desktop/` is the Electron shell. `test/` covers room capacity, direct and broadcast visibility, ten-member capacity, status restrictions, input validation, persistence, membership removal and static sprite assets. The browser smoke test covers four independent profiles, both directions of the dog run cycle, invitation-link onboarding, group messages/actions, busy exclusions and late-join privacy.

Please keep this repository separate from any other pet projects. Never add personal assets, API keys, session tokens, private chat histories, or private code. Use placeholder/sample content in issues and screenshots.

## Next milestones

- Verify Mac (Apple Silicon and Intel) and Windows (x64) review packages, drag and always-on-top behaviour on target devices.
- Verify the 5–10-person LAN pilot on the actual approved network before public release.
- Add optional office-friendly localization, quiet hours, mute controls and opt-in visit animations.
- Evaluate a managed or internal HTTPS hub with stronger login and retention settings.
- Publish preview builds, then consider stable signed releases after device testing.
