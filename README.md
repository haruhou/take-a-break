# Take a break ✳

A small pack of desktop dogs for people who work together. A quiet, playful alternative to intrusive workplace notifications. Made for rooms of 5–10 friends or colleagues.

**Status:** 0.2.0 / compact companion MVP. Independent codebase, original pixel-dog art and separate data store. MIT licensed.

## Features

- Create a private invite-code room with up to 10 members.
- Name your dog and choose six coat colours and five accessories.
- See teammates' online state and set Available, Focus, Meeting or On a break.
- Send a coffee/lunch invitation, high five, treat, stretch prompt, hello, or a short message.
- Incoming interactions appear as small speech bubbles; Focus and Meeting block new interactions.
- Desktop mode: transparent, draggable, always-on-top dog by default. The capsule appears when you hover; message, little interactions and team are the only primary controls. Panels open only when you need them.
- Local-first: self-host one simple Node hub. No external service, analytics, work-calendar access or private upstream repository.

## Run locally

Requires Node.js 22 or newer. The hub and web preview have **zero runtime dependencies**.

```sh
npm start
```

Open http://127.0.0.1:3210 in a browser. Create a room and use its invite code from a second browser profile/private window to test interaction. The browser shows the same compact companion layout, but is not a native always-on-top desktop window.

## Desktop app (development)

```sh
npm ci
npm run desktop
```

The app opens directly as a small floating dog. Click the dog to pet it, drag the dog to move it, or hover over it to reveal the three-icon control capsule. Right-click the dog (or open Team → Settings) to customize it. Click a control again or press Escape to close its panel. Incoming interactions appear briefly in a speech bubble; click the envelope to see your history. The desktop app starts a local hub automatically. Use **Change hub** on the welcome panel or in settings for shared team use.

Build a native installer for your OS with `npm run dist`. The build workflow can generate unsigned Mac/Windows/Linux artifacts; test signing and organizational installation policy before distribution. For a first macOS/Windows release, use the appropriate platform runner. These are not yet signed or published release binaries.

## Team setup

One team member or approved administrator runs the hub on an approved shared host. All users need to connect to **the same hub address** (not their own localhost). In a workplace, prefer an approved internal host, HTTPS via an authenticated reverse proxy with the original Host preserved, firewall restrictions, and your company's approval before using any external communication tool.

For a trusted test LAN only:

```sh
HOST=0.0.0.0 PORT=3210 npm start
```

On Windows PowerShell: `$env:HOST='0.0.0.0'; $env:PORT='3210'; npm start`.

Share the reachable host URL (such as http://192.168.1.20:3210) and invite code. This example address is not a real deployed host. In desktop mode, enter the hub URL and then join using the code. Do not send business-confidential information over an unencrypted LAN.

Data lives in `.data/rooms.json` by default; set `DATA_FILE` to use another file. Desktop local data is in Electron's userData folder. It is excluded from the repository. Back up the file securely if needed.

## Privacy and boundaries

Invite codes are random 48-bit room identifiers; member sessions use random 256-bit bearer tokens, stored hashed on the hub. The hub only returns events sent or received by the authenticated person. The host administrator can read the local database; it is **not end-to-end encrypted**. The client stores its session in local storage. Keep the room invite and device private. Focus/Meeting block messages and actions until available again. Presence expires after 25 seconds without a heartbeat; activity is refreshed about every 2.5 seconds. The owner can remove stale members; leaving deletes that membership and associated events. Events are pruned after seven days on new sends and capped to 600 per room. This is a trusted-small-team MVP, not an internet-scale chat service: do not expose directly to the public Internet, use approved access controls and HTTPS. Authentication/account recovery, encrypted storage, full audit and admin controls are future work.

## Tests and contribution

```sh
npm test
# Optional browser UI test (after npm ci):
npx playwright install chromium
npm run test:ui
```

`server.cjs` is the self-hosted JSON API and static server. `public/` is the shared browser and desktop renderer. `desktop/` is the Electron shell. `test/` covers room capacity, message visibility, status restrictions, input validation, persistence and membership removal.

Please keep this repository separate from any other pet projects. Never add personal assets, API keys, session tokens, private chat histories, or private code. Use placeholder/sample content in issues and screenshots.

## Next milestones

- Verify native Mac/Windows installers, drag and always-on-top behaviour on target devices.
- Add optional office-friendly localization, quiet hours, mute controls and opt-in visit animations.
- Evaluate a managed or internal HTTPS hub with stronger login and retention settings.
- Add public release binaries, screenshots and contribution guidelines after testing.
