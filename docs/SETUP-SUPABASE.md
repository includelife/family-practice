# 开通账号和排行榜（Supabase）

> 如果网页一直显示“同步没有成功”，先到 SQL Editor 运行 `supabase/update-v0.18.sql`。

账号和排行榜用的是 [Supabase](https://supabase.com) 的免费套餐。开通只需要做一次，大约 15 分钟。
不开通也完全不影响使用：网页会自动隐藏“登录”和“排行榜”，数据照常保存在设备上。

> 注意：排行榜只在独立部署的网址（GitHub Pages）上能用。claude.ai 上的版本不能连接外部服务器，所以那里不显示登录。

## 1. 创建项目

1. 打开 https://supabase.com ，点 **Start your project**，用 GitHub 账号登录。
2. 点 **New project**：
   - **Name**：`family-practice`
   - **Database Password**：点 **Generate a password**，自己保存好（以后一般用不到，不要发给任何人）
   - **Region**：选离用户近的地区，例如 **Central EU (Frankfurt)** 或 **Northeast Asia (Tokyo)**
   - **Plan**：Free
3. 点 **Create new project**，等一两分钟。

## 2. 建表

1. 左侧菜单点 **SQL Editor** → **New query**。
2. 打开仓库里的 `supabase/schema.sql`，复制全部内容，粘贴进去。
3. 点右下角 **Run**。看到 `Success. No rows returned` 就好了。

### 从旧版本升级

如果以前已经运行过 `schema.sql`，不用重新运行，只需要在 **SQL Editor** 里按顺序运行还没运行过的更新文件：
- `supabase/update-v0.13.sql`：让家长可以自己注销账号
- `supabase/update-v0.16.sql`：排行榜只排小朋友，去掉家庭榜
- `supabase/update-v0.18.sql`：**修复一直“同步没有成功”**（给登录用户读写权限），显示自己的名次，允许清零积分

## 3. 设置登录

1. 左侧 **Authentication** → **Sign In / Providers**（旧版叫 **Providers**），确认 **Email** 是打开的。
   - **Confirm email** 建议保持打开：家长注册后要到邮箱里点确认链接。
2. 左侧 **Authentication** → **URL Configuration**：
   - **Site URL** 填：`https://includelife.github.io/family-practice/`
   - **Redirect URLs** 点 **Add URL**，同样填这个网址，保存。
3. **邀请其他家长之前必须处理**：Supabase 自带的发信服务只给项目团队成员的邮箱发信，而且每小时只有 2 封。没有接入自己的 SMTP 时，其他家长收不到确认邮件；测试期间可以先关掉 **Confirm email**（找回密码仍然需要 SMTP）。家长多了以后，在 **Project Settings** → **Authentication** → **SMTP Settings** 里接入自己的邮箱服务。

## 4. 把连接信息填进网页

1. 左侧 **Project Settings**（齿轮）→ **API**（新版在 **Data API** 和 **API Keys** 两页）。
2. 复制两个值：
   - **Project URL**（形如 `https://xxxx.supabase.co`）
   - **anon public** key（新版叫 **Publishable key**）。
   **不要**复制 `service_role` / **Secret key**，那个绝对不能放到网页里。
3. 在 GitHub 打开仓库里的 `app/config.js`，点右上角的铅笔图标（**Edit this file**），把两个值填到引号里：
   ```js
   window.FP_CONFIG = {
     supabaseUrl: 'https://xxxx.supabase.co',
     supabaseAnonKey: '这里粘贴 anon public key'
   };
   ```
4. 点 **Commit changes...** → **Commit changes**。等 **Actions** 里的发布跑完（绿色对勾），刷新网页，右上角就会出现“登录”。

anon key 是公开密钥，放在网页里是正常做法；数据安全靠数据库里的行级权限（RLS）规则保证：每个家庭只能读写自己的数据，排行榜只能通过两个只读函数看到昵称和积分。

## 数据里有什么

| 表 | 内容 | 谁能看到 |
|---|---|---|
| `profiles` | 家长账号（不在排行榜上显示） | 只有自己 |
| `kids` | 孩子昵称、年级、头像颜色、是否参加排行榜 | 自己；参加排行榜时显示昵称、年级、颜色 |
| `points` | 每次得到的积分、原因、时间（只能新增，不能修改） | 自己；排行榜只显示合计 |
| `app_state` | 整个家庭的学习记录备份，用于换设备同步 | 只有自己 |

家长可以在“我的账号”里关掉某个孩子的排行榜，或者删除全部云端数据。

## 开通后的使用规则

- 没有登录时可以免费体验 3 次练习，只能有 1 个孩子；家长中心、排行榜需要登录。次数在 `app/index.html` 里的 `TRIAL` 修改。
- 体验次数记在设备上，清除浏览器数据可以重新开始体验，这只是提醒登录，不是付费限制。
- 已经登录过的设备在没有网络时照常使用，联网后自动同步。

## 已知限制

- 积分在设备上计算后上传，数据库限制了单条积分不超过 50、时间不能造假，但不能完全防止有人改网页作弊。排行榜是鼓励用的，不适合发奖品。
- 免费项目一周没人访问会被暂停，到 Supabase 后台点 **Restore** 即可恢复。
