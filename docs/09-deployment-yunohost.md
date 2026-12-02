# 09 — Deployment: YunoHost (FR-01)

TaskLog runs as a normal Node service behind YunoHost's nginx, with PostgreSQL managed by YunoHost. It uses the **same codebase** with `DEPLOY_TARGET=yunohost`.

## 1. Package repo: `tasklog_ynh`

Packaging format **v2** (YunoHost 11.1+ / 12.x). Start from the official `example_ynh` template.

```
tasklog_ynh/
├─ manifest.toml
├─ conf/
│  ├─ nginx.conf
│  ├─ systemd.service          # the Next.js server
│  ├─ tick.service             # oneshot: curl the tick endpoint
│  ├─ tick.timer               # every 15 min
│  ├─ geolite.service / .timer # weekly GeoLite refresh (optional)
│  └─ .env                     # template, filled by ynh_add_config
├─ scripts/
│  ├─ install  upgrade  remove  backup  restore  change_url
│  └─ _common.sh
├─ doc/ (DESCRIPTION.md, ADMIN.md)
└─ tests.toml
```

## 2. `manifest.toml` (key parts)

```toml
packaging_format = 2
id = "tasklog"
name = "TaskLog"
description.en = "Turn task emails into a shareable HTML work log"
version = "1.0.0~ynh1"
maintainers = ["Sareer Ahmed"]

[upstream]
license = "MIT"
code = "https://github.com/<you>/tasklog"

[integration]
yunohost = ">= 12.0"
architectures = "all"
multi_instance = true
ldap = false
sso = false
disk = "300M"
ram.build = "1500M"
ram.runtime = "250M"

[install]
  [install.domain]
  type = "domain"
  [install.path]
  type = "path"
  default = "/tasklog"
  [install.init_main_permission]
  type = "group"
  default = "visitors"          # the public log must be reachable without SSO
  [install.admin_password]
  type = "password"
  [install.maxmind_license_key]
  type = "string"
  optional = true

[resources]
  [resources.sources.main]
  url = "https://github.com/<you>/tasklog/releases/download/v1.0.0/tasklog-standalone.tar.gz"
  sha256 = "<fill on release>"
  [resources.system_user]
  [resources.install_dir]
  [resources.data_dir]               # /home/yunohost.app/tasklog → storage, archives, geo db
  [resources.ports]
  [resources.permissions]
  main.url = "/"
  [resources.apt]
  packages = "postgresql"
  [resources.nodejs]
  version = "22"
  [resources.database]
  type = "postgresql"
```

## 3. Build artefact
In the main repo, a GitHub Release workflow builds Next.js with `output: "standalone"` and packages `.next/standalone + .next/static + public + drizzle/ + migrate script` into `tasklog-standalone.tar.gz`. YunoHost then **does not need to build**, so install is fast and light on RAM.

**Sub-path support:** set `basePath` from the env var `BASE_PATH` (= the YunoHost `$path`) at build time. Simpler alternative: recommend installing on its **own subdomain** at path `/`, and set `install.path` to `"/"` by default. **Recommended.**

## 4. Scripts (outline)

`scripts/install`
```bash
source _common.sh ; source /usr/share/yunohost/helpers
ynh_setup_source --dest_dir="$install_dir"
cron_secret=$(ynh_string_random --length=40)
encryption_key=$(openssl rand -base64 32)
session_secret=$(ynh_string_random --length=48)
ynh_app_setting_set --key=cron_secret --value="$cron_secret"   # etc.
ynh_config_add --template=".env" --destination="$install_dir/.env"
pushd "$install_dir"; ynh_hide_warnings ynh_exec_as_app npm run db:migrate; popd
ynh_exec_as_app node scripts/seed-admin.js        # uses $admin_password
ynh_config_add_nginx
ynh_config_add_systemd                       # tasklog.service
ynh_config_add_systemd --service="${app}-tick" --template="tick.service"
cp ../conf/tick.timer /etc/systemd/system/${app}-tick.timer; systemctl enable --now ${app}-tick.timer
[ -n "$maxmind_license_key" ] && bash "$install_dir/scripts/download-geolite.sh"
yunohost service add "$app" --log="/var/log/$app/$app.log"
ynh_systemctl --service="$app" --action=start
```
(Helper names follow **helpers 2.1**. Check them against the current `example_ynh` on Day 2 Block 4.)

`conf/tick.service`
```ini
[Unit]
Description=TaskLog scheduler tick
[Service]
Type=oneshot
User=__APP__
ExecStart=/usr/bin/curl -fsS -X POST http://127.0.0.1:__PORT__/api/cron/tick -H "Authorization: Bearer __CRON_SECRET__"
```
`conf/tick.timer`: `OnCalendar=*:0/15` (every 15 min; the app decides whether a run is due).

`conf/nginx.conf`
```nginx
location __PATH__/ {
  proxy_pass        http://127.0.0.1:__PORT__;
  proxy_set_header  Host $host;
  proxy_set_header  X-Real-IP $remote_addr;
  proxy_set_header  X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header  X-Forwarded-Proto $scheme;
  client_max_body_size 10M;
}
```

`backup`: back up `install_dir`, `data_dir`, the DB dump (`ynh_psql_dump_db`), the nginx and systemd confs. `restore` is the reverse.

## 5. Mailbox on YunoHost itself
YunoHost includes a mail server, so you can create a user such as `log@yourdomain` and point TaskLog at `127.0.0.1:993` (Dovecot) with those credentials.

## 6. Testing the package
- `package_check` (YunoHost's CI tool) in an LXC container: install, remove, upgrade, backup/restore, change_url, multi-instance
- Manual test on a real YunoHost VPS (Hetzner/Contabo, about €5/month) after launch

## 7. Optional: publish to the YunoHost catalog
Submit a PR to `YunoHost/apps` adding `tasklog` to `apps.toml` once `package_check` reaches level 6+. Until then, users install from the GitHub URL.
