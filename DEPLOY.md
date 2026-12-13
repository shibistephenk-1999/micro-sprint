# Hosting Micro Sprint Globally (Free)

`server.py` uses **only Python's built-in standard library** (zero installs) and serves both the website and real-time WebSocket multiplayer on one port.

## Option 1: Play Locally & Test Two Tabs Right Now
```powershell
cd C:\Users\shibi\.gemini\antigravity\scratch\micro-sprint
python server.py
```
Open `http://localhost:8080` in two browser tabs:
1. Click **Create Friends Room** in Tab 1.
2. Click **Copy Invite Link** and paste it into Tab 2 (or type the 4-letter Room Code).
3. Click **Start Global Race**!

## Option 2: Put It Live on a Free Public Website (Render.com — ~2 mins)
1. Push this `micro-sprint` folder to a free GitHub repository.
2. Go to https://render.com → **New +** → **Web Service** → connect your repo (or use the included `render.yaml`).
3. Render starts `python server.py` automatically and gives you a public HTTPS + WSS link like `https://micro-sprint-multiplayer.onrender.com`.
4. Send that link (or your room's **Copy Invite Link**) to friends anywhere in the world — they click and race immediately!

## Option 3: Instant Temporary Global Link From Your PC (Cloudflare Tunnel)
While `python server.py` is running locally, run:
```powershell
cloudflared tunnel --url http://localhost:8080
```
Share the generated `https://...trycloudflare.com` URL with your friends for instant worldwide multiplayer without deploying anything!
