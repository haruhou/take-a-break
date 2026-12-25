# Take a break · Cloudflare Free deployment

A single, independent invite-only team (maximum ten dogs). Cloudflare Workers hosts the existing renderer and protocol-2 API; D1 persists the team. The cloud configuration does not access other projects or their data. Existing local rooms are **not** migrated. No domain purchase, GitHub publication or paid service is required.

## First deployment (macOS / Windows / Linux with Node.js 22+)

1. In Cloudflare Dashboard → Workers & Pages, verify the account uses **Workers Free** (not Workers Paid), has remaining free Worker/D1 quota, and has a workers.dev subdomain configured. If using a workplace network, verify permission to use an external messaging service.
2. Unzip the deployment bundle; open the extracted `take-a-break-cloud` folder in Cursor. Execute these commands in its terminal:

   ```sh
   npm ci --prefix cloud
   cd cloud
   npx wrangler login
   npm run setup
   ```

3. Complete the browser authorization yourself. The setup script checks your account and asks you to type `FREE` after you verify the Free plan. It creates a uniquely named Worker and D1 database, applies the schema, uploads a private room-creation secret, deploys the website/API, and tries to verify `/api/health`. No subscription changes. If you have multiple accounts, select the intended account or set CLOUDFLARE_ACCOUNT_ID to that account's ID before running setup. Do not share any login tokens or the creation key.
4. Copy the printed HTTPS `workers.dev` Hub URL. Open it in the browser to create the room, or in the approved desktop review app select **Change hub** then paste the URL. On the create-room form, enter the **Hub creation key** from the local file `cloud/.cloud-admin-key` (open in Cursor; it contains the key as JSON). Only the room owner needs it.
5. Select **Team → Copy invite** and send that invitation to your colleagues. They can open the link in a browser for a quick test, or in their existing protocol-2 desktop review app select **Join room**, paste the whole invite, and set their dog name and breed. Do not give teammates the creation key. Existing desktop review builds already support protocol 2; no rebuild required.

Rerun `npm run setup` from the cloud folder to update the same independent deployment. Keep `wrangler.deployed.json` and `.cloud-admin-key` privately on your own computer. Neither belongs in GitHub, a chat, or a shared folder. If deployment is interrupted, rerun the command from the same extracted folder, not a fresh copy. Wrangler may prompt you to select the Cloudflare account or set up a workers.dev subdomain. If prompted to upgrade, cancel.

## 免费方案说明

- 10 人全天在线的常规同步约 57,600 次/日（每 15–17 秒同步一次，上班 8 小时约 19,200 次）；实际还包含发送、加入和其他操作。Cloudflare Workers Free 每账号 100,000 次/日，D1 免费额度为每天读取 500 万行、写入 10 万行、总存储 5 GB。额度与同账户其他项目共享。
- 群发、私聊、忙碌免打扰、离线历史都支持。消息通常在下一次同步时显示（约 15–17 秒，网络不稳定时更久）。云端在线状态心跳约 40–55 秒更新，超时约 75 秒显示离线。
- 新部署不包含旧本地房间。仅一个团队，方便免费测试和防止陌生人无限创建房间。每个房间最多 10 人，只有管理密钥持有者可以创建。
- 消息最多保存 7 天（过期消息不会返回，数据库每天定时清理）、最多最近 600 条，个人历史最多 60 条。私聊和群发收件人受到服务端访问控制，但**不是端到端加密**；不要发送业务机密、客户数据。私聊内容对其他成员不可见，但 DB 管理员有数据库权限。
- 不需要同一 Wi-Fi。大陆公司网络对 workers.dev 的可达性需由你和同事实际验证。若 Workers Free 的配额耗尽，服务可能暂时不可用；不要升级到付费计划。不能保证所有其他项目共享使用情况下都在免费额度内。
- 当前为尚未上线的本地验证版本。实际云端 CPU、延迟、客户端连接和账号配额需上线后监测。官方配额：[Workers limits](https://developers.cloudflare.com/workers/platform/limits/) / [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/).

## Local test (does not create remote resources)

```sh
npm ci --prefix cloud
cd cloud
npm test
npx wrangler deploy --dry-run --config wrangler.jsonc
```

For a manual local test, apply the schema with `npx wrangler d1 migrations apply DB --local` then run `npx wrangler dev --local --var HUB_CREATE_KEY:local-test-only`. The local test key must not be used in production.

## Retire the cloud pilot

In Cloudflare Dashboard, delete **only** the Worker and D1 database named in your private `wrangler.deployed.json` after backing up any data you intend to retain. This deletes the team. Do not touch any other project's resources.
