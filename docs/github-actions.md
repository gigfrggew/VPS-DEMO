# 🚀 Auto Deploy to a VPS with GitHub Actions

> **Goal:** Push code to GitHub → the VPS updates itself automatically.
> No more copying code, pasting into SSH, or re-running Docker by hand.

---

## 🧭 The Big Picture

```
 Your laptop                GitHub                       Hostinger VPS
┌──────────┐  git push   ┌──────────────┐   SSH login   ┌──────────────────┐
│  code    │ ──────────▶ │ GitHub Action│ ────────────▶ │ /opt/vps-demo    │
└──────────┘             │ (runs deploy)│  git pull     │ docker compose   │
                         └──────────────┘  docker up    │ (app running)    │
                                                        └──────────────────┘
```

**In one sentence:** GitHub logs into your server with a secret key, pulls the new code, and restarts the containers.

---

## ✅ What You Need

| Item | Why |
|---|---|
| A VPS (Hostinger, Ubuntu 24.04) | Where the app runs |
| Docker + Docker Compose on the VPS | Runs the app in containers |
| A GitHub repo with the code | Where pushes trigger the deploy |
| An SSH key pair | Lets GitHub log in without a password |

---

## 🪜 Step-by-Step Setup

### Step 1: Log in to the VPS as admin (`root`)

```bash
ssh root@YOUR_VPS_IP
```

- **Why:** You need admin rights once to set everything up.
- **Tip:** The Hostinger **Browser terminal** works too.

### Step 2: Check Docker is installed

```bash
docker --version
docker compose version
```

- **Why:** The app runs in Docker. If it's missing, the deploy fails.
- **If missing:** `curl -fsSL https://get.docker.com | sh`

### Step 3: Create a separate `deploy` user

```bash
adduser deploy
usermod -aG docker deploy
```

- **Why:** The robot should not log in as `root`. If something goes wrong, the damage stays small.
- `usermod -aG docker` lets `deploy` run Docker without `sudo`.

### Step 4: Create an SSH key on your laptop (PowerShell)

```powershell
ssh-keygen -t ed25519 -f $HOME\.ssh\vps_deploy
```

- Press **Enter twice** to skip the passphrase. GitHub can't type one.
- **Why:** This key pair is how GitHub proves it is allowed to log in.
  - `vps_deploy` → **private key** (secret, goes to GitHub)
  - `vps_deploy.pub` → **public key** (goes on the VPS)

### Step 5: Give the public key to the `deploy` user

Get the public key on your laptop:

```powershell
Get-Content $HOME\.ssh\vps_deploy.pub
```

Then on the VPS, as `root`:

```bash
mkdir -p /home/deploy/.ssh
echo "ssh-ed25519 AAAA...your-public-key..." >> /home/deploy/.ssh/authorized_keys
chown -R deploy:deploy /home/deploy/.ssh
chmod 700 /home/deploy/.ssh
chmod 600 /home/deploy/.ssh/authorized_keys
```

- **Why:** The server only accepts logins from keys listed in `authorized_keys`.
- **Why the `chmod` lines:** SSH refuses keys if the file permissions are too open.

### Step 6: Test the key from your laptop

```powershell
ssh -i $HOME\.ssh\vps_deploy deploy@YOUR_VPS_IP
```

- **Why:** Test here first. If it works, GitHub will work too.
- You should get a prompt like `deploy@srv...:~$` with **no password question**.

### Step 7: Put the project on the VPS

```bash
sudo mkdir -p /opt/vps-demo
sudo chown deploy:deploy /opt/vps-demo
git clone https://github.com/gigfrggew/VPS-DEMO.git /opt/vps-demo
```

- **Why:** The deploy script runs `git pull` inside this folder, so the code must be here first.
- **Private repo?** Use a read-only **deploy key** on the VPS instead of a password.

### Step 8: Test the containers by hand once

```bash
cd /opt/vps-demo
docker compose up -d --build
docker compose ps
curl http://localhost:4000/api/message
```

- **Why:** If it works by hand, the automated version will work too.
- Expected output: `{"message":"hello from chai code server"}`

### Step 9: Save the secrets in GitHub

Go to **Repo → Settings → Secrets and variables → Actions → New repository secret**.

Create **three separate secrets**:

| Name | Value |
|---|---|
| `VPS_HOST` | Your VPS IP address |
| `VPS_USER` | `deploy` |
| `VPS_SSH_KEY` | The full **private key** file contents, from `-----BEGIN OPENSSH PRIVATE KEY-----` to `-----END OPENSSH PRIVATE KEY-----` |

- **Why:** Secrets are encrypted. Keeping the key and IP out of the code means they never end up public on GitHub.
- ⚠️ Put each value in the **Secret** box. The **Name** box accepts only the name, like `VPS_SSH_KEY`.

### Step 10: Add the workflow file

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to VPS

on:
  push:
    branches: [main]
  workflow_dispatch:

concurrency:
  group: deploy-production
  cancel-in-progress: true

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Deploy over SSH
        uses: appleboy/ssh-action@v1.0.3
        with:
          host: ${{ secrets.VPS_HOST }}
          username: ${{ secrets.VPS_USER }}
          key: ${{ secrets.VPS_SSH_KEY }}
          script: |
            set -e
            cd /opt/vps-demo
            git fetch origin main
            git reset --hard origin/main
            docker compose up -d --build --remove-orphans
            docker image prune -f
            sleep 5
            curl -f http://localhost:4000/api/message
```

What each part does:

| Line | Meaning |
|---|---|
| `on: push: branches: [main]` | Run on every push to `main` |
| `workflow_dispatch` | Adds a **Run workflow** button for manual runs |
| `concurrency` | If two deploys start, the old one is cancelled |
| `appleboy/ssh-action` | Ready-made tool that logs into the VPS over SSH |
| `git reset --hard` | Makes the server match GitHub exactly |
| `docker compose up -d --build` | Rebuilds changed containers and restarts them |
| `curl -f` | Health check. Fails the deploy if the API is down |

### Step 11: Push and watch it run

```powershell
git add .github
git commit -m "Add deploy workflow"
git push origin main
```

Then open the **Actions** tab on GitHub. A green ✅ means the VPS is updated.

---

## 🧯 Problems We Faced and How We Solved Them

| # | Problem | Why it happened | Solution |
|---|---|---|---|
| 1 | `chown`, `chmod`, `mkdir -p` not recognized in PowerShell | Linux commands were run on Windows | Run Linux commands **only** in the VPS terminal |
| 2 | `Could not resolve hostname your_vps_ip` | Placeholder text `YOUR_VPS_IP` was used as-is | Replace it with the real IP address |
| 3 | `Are you sure you want to continue connecting?` | First-time connection to a new server | Type `yes`. The fingerprint must match the server's |
| 4 | `deploy is not in the sudoers file` | `deploy` is a normal user, so it can't use `sudo` | Let `root` create the folder, then `chown` it to `deploy` |
| 5 | `Secret names can only contain alphanumeric characters` | The private key was pasted into the **Name** box | Name box = `VPS_SSH_KEY` only. Key goes in the **Secret** box |
| 6 | `dubious ownership in repository` | Git blocks repos owned by another user | `git config --system --add safe.directory /opt/vps-demo` |
| 7 | `cannot open '.git/FETCH_HEAD': Permission denied` | The `.git` folder was still owned by `root` | `chown -R deploy:deploy /opt/vps-demo` |
| 8 | Private key shown in a screenshot | Sensitive data was exposed | Generate a new key pair and update both the VPS and GitHub |

---

## 🔁 How to Deploy Now

- **Automatic:** `git push origin main`
- **Manual:** GitHub → **Actions** → **Deploy to VPS** → **Run workflow**

Check the VPS later with:

```bash
cd /opt/vps-demo
docker compose ps
docker compose logs --tail=50
```

---

## 🔐 Golden Rules

- ✅ Keep secrets in **GitHub Secrets**, never in code.
- ✅ Use the `deploy` user for automation, not `root`.
- ✅ Make code changes on your laptop and push them. Don't edit files on the VPS.
- ❌ Never commit `.env` files, private keys, or passwords.
- ❌ Never paste a private key into chat, screenshots, or the wrong text box.

---

## 🗺️ What's Next?

1. **Build images in GitHub Actions and push to GitHub Container Registry**, so the VPS only pulls ready images.
2. **Add Nginx + HTTPS (Certbot)** so the app runs on a domain instead of `IP:port`.
3. **Move settings into environment variables**, such as the CORS origin in `server/index.js`.

---

*Written as a learning guide from a real setup on a Hostinger Ubuntu 24.04 VPS.*
