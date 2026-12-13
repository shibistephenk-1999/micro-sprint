"""
Micro Sprint — Zero-Dependency Global Multiplayer HTTP + WebSocket Server
Runs on Python 3.9+ standard library only (no pip install needed).
Serves static game files over HTTP and handles real-time WebSocket rooms on the same port.
Works locally (`python server.py`) and on Render/Railway/Fly.io (uses PORT env var).
"""
import asyncio
import base64
import hashlib
import hmac
import json
import math
import mimetypes
import os
import random
import re
import string
import struct
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WS_MAGIC = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
MAX_CLIENTS = 120
MAX_ROOMS = 40
SEC_HEADERS = (
    "X-Content-Type-Options: nosniff\r\n"
    "X-Frame-Options: DENY\r\n"
    "Referrer-Policy: no-referrer\r\n"
    "Content-Security-Policy: default-src 'self'; script-src 'self' https://cdn.jsdelivr.net; img-src 'self' data:; media-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:;\r\n"
)
ALLOWED_FILES = {
    "/": "index.html",
    "/index.html": "index.html",
    "/style.css": "style.css",
    "/textures.js": "textures.js",
    "/entities.js": "entities.js",
    "/hospital3d.js": "hospital3d.js",
    "/cutscenes.js": "cutscenes.js",
    "/net.js": "net.js",
    "/game.js": "game.js",
    "/assets/meme2.jpg": "assets/meme2.jpg",
    "/assets/cutscenes/scene_egg.jpg": "assets/cutscenes/scene_egg.jpg",
    "/assets/cutscenes/scene_hosp1.jpg": "assets/cutscenes/scene_hosp1.jpg",
    "/assets/cutscenes/scene_hosp2.jpg": "assets/cutscenes/scene_hosp2.jpg",
    "/assets/cutscenes/scene_road.jpg": "assets/cutscenes/scene_road.jpg",
    "/assets/cutscenes/scene_bike.jpg": "assets/cutscenes/scene_bike.jpg",
    "/assets/cutscenes/scene_elder.jpg": "assets/cutscenes/scene_elder.jpg",
    "/assets/cutscenes/scene_rip.jpg": "assets/cutscenes/scene_rip.jpg",
    "/assets/sprites/char_baby.png": "assets/sprites/char_baby.png",
    "/assets/sprites/char_kid_bike.png": "assets/sprites/char_kid_bike.png",
    "/assets/sprites/char_elder.png": "assets/sprites/char_elder.png",
    "/assets/sprites/char_doctor.png": "assets/sprites/char_doctor.png",
    "/assets/sprites/char_rip.png": "assets/sprites/char_rip.png",
    "/assets/voices/cs_egg.mp3": "assets/voices/cs_egg.mp3",
    "/assets/voices/cs_hosp1.mp3": "assets/voices/cs_hosp1.mp3",
    "/assets/voices/cs_hosp2.mp3": "assets/voices/cs_hosp2.mp3",
    "/assets/voices/cs_road.mp3": "assets/voices/cs_road.mp3",
    "/assets/voices/cs_bike.mp3": "assets/voices/cs_bike.mp3",
    "/assets/voices/cs_elder.mp3": "assets/voices/cs_elder.mp3",
    "/assets/voices/cs_rip.mp3": "assets/voices/cs_rip.mp3",
    "/assets/voices/hit_truck1.mp3": "assets/voices/hit_truck1.mp3",
    "/assets/voices/hit_truck2.mp3": "assets/voices/hit_truck2.mp3",
    "/assets/voices/hit_car1.mp3": "assets/voices/hit_car1.mp3",
    "/assets/voices/hit_car2.mp3": "assets/voices/hit_car2.mp3",
    "/assets/voices/hit_doc1.mp3": "assets/voices/hit_doc1.mp3",
    "/assets/voices/hit_doc2.mp3": "assets/voices/hit_doc2.mp3",
    "/assets/voices/hit_bonk1.mp3": "assets/voices/hit_bonk1.mp3",
    "/assets/voices/hit_bonk2.mp3": "assets/voices/hit_bonk2.mp3",
    "/assets/voices/hit_slip1.mp3": "assets/voices/hit_slip1.mp3",
    "/assets/voices/hit_slip2.mp3": "assets/voices/hit_slip2.mp3",
    "/assets/voices/hit_bench1.mp3": "assets/voices/hit_bench1.mp3",
    "/assets/voices/hit_bench2.mp3": "assets/voices/hit_bench2.mp3",
    "/assets/voices/hit_rocket1.mp3": "assets/voices/hit_rocket1.mp3",
    "/assets/voices/hit_rocket2.mp3": "assets/voices/hit_rocket2.mp3",
}

ROOMS = {}  # code -> Room
CLIENTS = {}  # cid -> Client

# Master Owner Live Switch (controlled securely via /admin + ADMIN_KEY env var on Render)
ADMIN_KEY = os.environ.get("ADMIN_KEY", "").strip()
GAME_LIVE = os.environ.get("DEFAULT_LIVE", "true").strip().lower() not in ("0", "false", "no", "off")
ADMIN_FAILS = {}  # ip -> (count, lock_until)

CLOSED_HTML = """<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Micro Sprint — Offline</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 20%,#152540,#050d17);color:#eaf8ff;font-family:system-ui,sans-serif;padding:20px}
.box{max-width:460px;width:100%;background:rgba(9,24,38,.95);border:1px solid rgba(255,107,129,.4);border-radius:18px;padding:30px 26px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.6)}
.badge{display:inline-block;padding:5px 12px;border-radius:999px;background:rgba(255,107,129,.18);border:1px solid rgba(255,107,129,.5);color:#ff8fa3;font-size:.76rem;font-weight:800;letter-spacing:.1em;margin-bottom:14px}
h1{color:#5ef2ff;font-size:1.7rem;margin-bottom:10px}
p{color:#b7d9e8;font-size:.92rem;line-height:1.5;margin-bottom:20px}
.btn{display:inline-block;text-decoration:none;background:linear-gradient(135deg,#00d2d3,#5ef2ff);color:#041520;border-radius:10px;padding:10px 20px;font-weight:800;font-size:.9rem}
</style></head><body><div class="box">
<div class="badge">● GAME CURRENTLY CLOSED</div>
<h1>Micro Sprint is Offline</h1>
<p>The host has temporarily paused public access. Check back soon or wait for the host to turn the game live!</p>
<a class="btn" href="/">↻ Check Again</a>
</div></body></html>""".encode("utf-8")

ADMIN_HTML = """<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Micro Sprint — Owner Control</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 20%,#152540,#050d17);color:#eaf8ff;font-family:system-ui,sans-serif;padding:20px}
.card{max-width:460px;width:100%;background:rgba(9,24,38,.96);border:1px solid rgba(94,242,255,.35);border-radius:18px;padding:26px 24px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.6)}
h1{color:#5ef2ff;font-size:1.5rem;margin-bottom:6px}
.sub{color:#a9cfe0;font-size:.86rem;margin-bottom:16px}
.status{padding:12px;border-radius:12px;font-weight:800;font-size:1rem;margin-bottom:14px}
.status.on{background:rgba(56,239,125,.16);border:1px solid rgba(56,239,125,.5);color:#7dffb0}
.status.off{background:rgba(255,107,129,.16);border:1px solid rgba(255,107,129,.5);color:#ff8fa3}
.stats{font-size:.82rem;color:#9ac5d8;margin-bottom:16px}
input{width:100%;background:rgba(255,255,255,.08);border:1px solid rgba(94,242,255,.3);color:#fff;border-radius:10px;padding:10px 12px;font-size:.9rem;margin-bottom:12px;outline:none}
.row{display:flex;gap:10px}
button{flex:1;border:none;border-radius:10px;padding:12px;font-weight:800;font-size:.9rem;cursor:pointer}
.btn-on{background:linear-gradient(135deg,#20bf6b,#38ef7d);color:#041c10}
.btn-off{background:linear-gradient(135deg,#eb3b5a,#ff6b81);color:#fff}
.msg{margin-top:12px;font-size:.84rem;min-height:1.2em;color:#ffd166;font-weight:600}
a{display:inline-block;margin-top:14px;color:#5ef2ff;font-size:.84rem}
</style></head><body><div class="card">
<h1>Owner Live Switch</h1>
<p class="sub">Turn Micro Sprint live or offline for everyone instantly.</p>
<div class="status" id="st">Checking status...</div>
<div class="stats" id="stats"></div>
<input id="key" type="password" placeholder="Enter your secret ADMIN_KEY..." autocomplete="current-password">
<div class="row">
  <button class="btn-on" id="b-on" type="button">🟢 GO LIVE</button>
  <button class="btn-off" id="b-off" type="button">🔴 CLOSE GAME</button>
</div>
<div class="msg" id="msg"></div>
<a href="/">← Back to Micro Sprint</a>
</div>
<script>
const st=document.getElementById('st'),stats=document.getElementById('stats'),keyEl=document.getElementById('key'),msg=document.getElementById('msg');
async function load(){
  const r=await fetch('/health');const d=await r.json();
  st.textContent=d.live?'🟢 GAME IS LIVE (Public)':'🔴 GAME IS CLOSED (Offline)';
  st.className='status '+(d.live?'on':'off');
  stats.textContent='Online players: '+d.online+' · Active rooms: '+d.rooms+(d.adminConfigured?'':' · ⚠️ Set ADMIN_KEY in Render Environment');
}
async function setLive(live){
  msg.textContent='Updating...';
  const r=await fetch('/api/admin/toggle',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:keyEl.value,live})});
  const d=await r.json().catch(()=>({}));
  msg.textContent=r.ok?(d.live?'Game is now LIVE for everyone!':'Game is now CLOSED for everyone.'):(d.msg||'Access denied');
  load();
}
document.getElementById('b-on').onclick=()=>setLive(true);
document.getElementById('b-off').onclick=()=>setLive(false);
load();
</script></body></html>""".encode("utf-8")


async def close_all_clients():
    for cid, c in list(CLIENTS.items()):
        c.closed = True
        try:
            c.writer.write(encode_ws_frame(b"", opcode=0x8))
            await c.writer.drain()
        except Exception:
            pass
        try:
            c.writer.close()
        except Exception:
            pass
    CLIENTS.clear()
    for room in list(ROOMS.values()):
        if room.broadcast_task:
            room.broadcast_task.cancel()
    ROOMS.clear()


def make_code():
    chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    for _ in range(100):
        code = "".join(random.choice(chars) for _ in range(4))
        if code not in ROOMS:
            return code
    return "".join(random.choice(chars) for _ in range(6))


def encode_ws_frame(text: str, opcode: int = 0x1) -> bytes:
    payload = text.encode("utf-8") if isinstance(text, str) else text
    length = len(payload)
    header = bytearray([0x80 | opcode])
    if length < 126:
        header.append(length)
    elif length < 65536:
        header.append(126)
        header.extend(struct.pack("!H", length))
    else:
        header.append(127)
        header.extend(struct.pack("!Q", length))
    return bytes(header) + payload


async def read_ws_frame(reader: asyncio.StreamReader):
    hdr = await reader.readexactly(2)
    b1, b2 = hdr[0], hdr[1]
    opcode = b1 & 0x0F
    masked = bool(b2 & 0x80)
    length = b2 & 0x7F
    if length == 126:
        length = struct.unpack("!H", await reader.readexactly(2))[0]
    elif length == 127:
        length = struct.unpack("!Q", await reader.readexactly(8))[0]
    if length > 65536:
        raise ValueError("Frame too large")
    mask_key = await reader.readexactly(4) if masked else b""
    data = await reader.readexactly(length)
    if masked:
        data = bytes(b ^ mask_key[i & 3] for i, b in enumerate(data))
    return opcode, data


ALLOWED_HATS = {"none", "shades", "crown", "tophat", "cowboy", "horns"}


class Client:
    def __init__(self, cid: str, writer: asyncio.StreamWriter):
        self.id = cid
        self.writer = writer
        self.name = f"Racer-{cid[-3:]}"
        self.color = "#5ef2ff"
        self.hat = "none"
        self.room = None
        self.playing = False
        self.state = None
        self.finished = False
        self.finish_time = None
        self.stats = {}
        self.closed = False
        self.failed_pw = 0
        self.pw_lock_until = 0.0
        self.msg_window_ts = time.monotonic()
        self.msg_count = 0

    async def send(self, obj: dict):
        if self.closed:
            return
        try:
            self.writer.write(encode_ws_frame(json.dumps(obj, separators=(",", ":"))))
            await self.writer.drain()
        except Exception:
            self.closed = True


class Room:
    def __init__(self, code: str, host: Client, public: bool = False, password: str = ""):
        self.code = code
        self.public = public
        self.password = password.strip()
        self.host_id = host.id
        self.clients = {}  # cid -> Client
        self.phase = "lobby"  # lobby | countdown | racing | finished
        self.ai_fill = public  # Private rooms are friends-only (no AI) by default!
        self.start_stage = "full"  # full | hospital | bike
        self.track_length = 18800
        self.seed = random.randint(1000, 9999999)
        self.start_ts = 0.0
        self.results = []
        self.broadcast_task = None

    def roster(self):
        return [
            {
                "id": c.id,
                "name": c.name,
                "color": c.color,
                "hat": c.hat,
                "isHost": c.id == self.host_id,
            }
            for c in self.clients.values()
        ]

    async def broadcast(self, obj: dict, exclude_id: str = None):
        dead = []
        frame = encode_ws_frame(json.dumps(obj, separators=(",", ":")))
        for cid, c in list(self.clients.items()):
            if cid == exclude_id:
                continue
            if c.closed:
                dead.append(cid)
                continue
            try:
                c.writer.write(frame)
            except Exception:
                c.closed = True
                dead.append(cid)
        for cid, c in list(self.clients.items()):
            if cid != exclude_id and not c.closed:
                try:
                    await c.writer.drain()
                except Exception:
                    c.closed = True
                    dead.append(cid)
        for cid in set(dead):
            await self.remove_client(cid)

    async def broadcast_lobby(self):
        await self.broadcast({
            "t": "room",
            "code": self.code,
            "public": self.public,
            "hasPassword": bool(self.password),
            "phase": self.phase,
            "hostId": self.host_id,
            "aiFill": self.ai_fill,
            "startStage": self.start_stage,
            "trackLength": self.track_length,
            "players": self.roster(),
        })

    async def add_client(self, client: Client):
        if len(self.clients) >= 12:
            await client.send({"t": "err", "msg": "Room is full (max 12 players)."})
            return False
        self.clients[client.id] = client
        client.room = self
        await self.broadcast_lobby()
        await broadcast_global_stats()
        return True

    async def remove_client(self, cid: str):
        c = self.clients.pop(cid, None)
        if c:
            c.room = None
        if not self.clients:
            if self.broadcast_task:
                self.broadcast_task.cancel()
            ROOMS.pop(self.code, None)
            return
        if self.host_id == cid:
            self.host_id = next(iter(self.clients.keys()))
        if self.phase == "racing" and all(c.finished for c in self.clients.values()):
            self.phase = "finished"
            if self.broadcast_task:
                self.broadcast_task.cancel()
            await self.broadcast({"t": "over", "results": self.build_leaderboard()})
        else:
            await self.broadcast_lobby()
        await broadcast_global_stats()

    def build_leaderboard(self):
        ordered = sorted(self.results, key=lambda r: r["time"])
        board = []
        finished_ids = set()
        for idx, r in enumerate(ordered, start=1):
            finished_ids.add(r["id"])
            board.append({
                "place": idx,
                "id": r["id"],
                "name": r["name"],
                "color": r["color"],
                "hat": r.get("hat", "none"),
                "time": r["time"],
                "stats": r.get("stats", {}),
                "status": "finished",
            })
        for c in self.clients.values():
            if c.id not in finished_ids:
                board.append({
                    "place": None,
                    "id": c.id,
                    "name": c.name,
                    "color": c.color,
                    "time": None,
                    "status": "racing",
                })
        return board

    async def start_race(self):
        if self.phase == "racing":
            return
        self.phase = "racing"
        self.seed = random.randint(1000, 9999999)
        self.results = []
        self.start_ts = time.monotonic() + 10.2  # 10-second pre-race briefing countdown
        for c in self.clients.values():
            c.finished = False
            c.finish_time = None
            c.state = None

        await self.broadcast({
            "t": "start",
            "seed": self.seed,
            "trackLength": self.track_length,
            "aiFill": self.ai_fill,
            "startStage": self.start_stage,
            "countdown": 10.0,
            "players": self.roster(),
        })
        await broadcast_global_stats()
        if self.broadcast_task and not self.broadcast_task.done():
            self.broadcast_task.cancel()
        self.broadcast_task = asyncio.create_task(self._state_loop())

    async def _state_loop(self):
        try:
            while self.phase == "racing" and self.clients:
                await asyncio.sleep(0.05)  # 20Hz authoritative snapshot relay
                snap = {}
                for cid, c in list(self.clients.items()):
                    if c.state:
                        snap[cid] = c.state
                if snap:
                    await self.broadcast({"t": "s", "p": snap, "ts": int(time.time() * 1000)})
        except asyncio.CancelledError:
            pass

    async def record_finish(self, client: Client, race_time: float, stats: dict = None):
        if client.finished or self.phase != "racing":
            return
        client.finished = True
        client.finish_time = round(max(1.0, float(race_time)), 2)
        clean_stats = {}
        if isinstance(stats, dict):
            for k in ("hits", "mucus", "bullied", "taunts"):
                v = stats.get(k, 0)
                if isinstance(v, (int, float)) and math.isfinite(v):
                    clean_stats[k] = max(0, min(999, int(v)))
        client.stats = clean_stats
        self.results.append({
            "id": client.id,
            "name": client.name,
            "color": client.color,
            "hat": client.hat,
            "time": client.finish_time,
            "stats": clean_stats,
        })
        self.results.sort(key=lambda r: r["time"])
        board = self.build_leaderboard()
        await self.broadcast({
            "t": "fin",
            "results": board,
            "finishedCount": len(self.results),
            "totalPlayers": len(self.clients),
        })

        # Mark race complete once every human player in the room has reached the Egg
        if all(c.finished for c in self.clients.values()):
            self.phase = "finished"
            if self.broadcast_task:
                self.broadcast_task.cancel()
            await self.broadcast({
                "t": "over",
                "results": board,
                "finishedCount": len(self.results),
                "totalPlayers": len(self.clients),
            })

    async def return_to_lobby(self):
        self.phase = "lobby"
        if self.broadcast_task:
            self.broadcast_task.cancel()
        await self.broadcast_lobby()
        await broadcast_global_stats()


def get_live_stats():
    playing = sum(1 for c in CLIENTS.values() if not c.closed and (c.playing or (c.room and c.room.phase == "racing")))
    return {
        "t": "stats",
        "online": len(CLIENTS),
        "playing": playing,
        "rooms": len(ROOMS),
    }


async def broadcast_global_stats():
    payload = get_live_stats()
    frame = encode_ws_frame(json.dumps(payload, separators=(",", ":")))
    for c in list(CLIENTS.values()):
        if c.closed:
            continue
        try:
            c.writer.write(frame)
        except Exception:
            c.closed = True
    for c in list(CLIENTS.values()):
        if not c.closed:
            try:
                await c.writer.drain()
            except Exception:
                c.closed = True


async def handle_ws_message(client: Client, msg: dict):
    # Basic per-connection rate limit (max 60 msgs/sec) to prevent spam/DoS
    now = time.monotonic()
    if now - client.msg_window_ts >= 1.0:
        client.msg_window_ts = now
        client.msg_count = 0
    client.msg_count += 1
    if client.msg_count > 60:
        return

    t = msg.get("t")
    if t == "ping":
        await client.send({"t": "pong", "c": msg.get("c", 0)})
        return

    if t == "activity":
        new_playing = bool(msg.get("playing", False))
        if client.playing != new_playing:
            client.playing = new_playing
            await broadcast_global_stats()
        return

    if t == "profile":
        raw_name = str(msg.get("name", "")).strip()
        clean_name = re.sub(r"[<>&\"'\r\n\t]", "", raw_name)[:16]
        if clean_name:
            client.name = clean_name
        color = str(msg.get("color", ""))
        if HEX_COLOR_RE.match(color):
            client.color = color
        hat = str(msg.get("hat", "")).strip().lower()
        if hat in ALLOWED_HATS:
            client.hat = hat
        if client.room:
            await client.room.broadcast_lobby()
        return

    if t == "create":
        if len(ROOMS) >= MAX_ROOMS:
            await client.send({"t": "err", "msg": "Server room limit reached. Try again shortly."})
            return
        if client.room:
            await client.room.remove_client(client.id)
        code = make_code()
        pwd = str(msg.get("password", "")).strip()[:24]
        room = Room(code, client, public=bool(msg.get("public", False)), password=pwd)
        room.ai_fill = bool(msg.get("aiFill", room.public))
        room.track_length = max(6000, min(18000, int(msg.get("trackLength", 9600))))
        ROOMS[code] = room
        await room.add_client(client)
        return

    if t == "join":
        if now < client.pw_lock_until:
            await client.send({"t": "err", "msg": "Too many wrong passwords. Please wait a few seconds."})
            return
        code = str(msg.get("code", "")).strip().upper()
        pwd = str(msg.get("password", "")).strip()
        room = ROOMS.get(code)
        if not room:
            await client.send({"t": "err", "msg": f"Room '{code}' not found."})
            return
        if room.password and not hmac.compare_digest(room.password, pwd):
            client.failed_pw += 1
            if client.failed_pw >= 5:
                client.pw_lock_until = now + 20.0
                client.failed_pw = 0
            await client.send({"t": "err", "needPassword": True, "code": code, "msg": "Incorrect or missing room password."})
            return
        client.failed_pw = 0
        if room.phase == "racing":
            await client.send({"t": "err", "msg": f"Room '{code}' is currently mid-race. Try again shortly."})
            return
        if client.room:
            await client.room.remove_client(client.id)
        await room.add_client(client)
        return

    if t == "quick":
        if client.room:
            await client.room.remove_client(client.id)
        # Find an open public lobby with space
        for room in ROOMS.values():
            if room.public and room.phase == "lobby" and len(room.clients) < 10:
                await room.add_client(client)
                return
        code = make_code()
        room = Room(code, client, public=True)
        ROOMS[code] = room
        await room.add_client(client)
        return

    if t == "leave":
        if client.room:
            await client.room.remove_client(client.id)
            await client.send({"t": "left"})
        return

    if t == "config" and client.room and client.room.host_id == client.id:
        if "aiFill" in msg:
            client.room.ai_fill = bool(msg["aiFill"])
        if "startStage" in msg and msg["startStage"] in ("full", "hospital", "bike"):
            client.room.start_stage = msg["startStage"]
        if "trackLength" in msg:
            client.room.track_length = max(9000, min(24000, int(msg["trackLength"])))
        await client.room.broadcast_lobby()
        return

    if t == "start" and client.room and client.room.host_id == client.id:
        await client.room.start_race()
        return

    if t == "lobby" and client.room and client.room.host_id == client.id:
        await client.room.return_to_lobby()
        return

    if t == "u" and client.room and client.room.phase == "racing":
        # Compact validated player kinematics packet: [x, y, vx, vy, boost, shield]
        d = msg.get("d")
        if isinstance(d, list) and len(d) >= 4:
            vals = []
            for v in d[:7]:
                if isinstance(v, (int, float)) and math.isfinite(v):
                    vals.append(max(-2000, min(30000, int(v))))
                else:
                    return
            client.state = vals
        return

    if t == "rocket" and client.room and client.room.phase == "racing":
        # Broadcast homing rocket launch to everyone in the room
        try:
            rx = max(-500, min(25000, int(msg.get("x", 0))))
            ry = max(0, min(600, int(msg.get("y", 270))))
        except Exception:
            return
        target_id = str(msg.get("targetId", ""))[:24]
        await client.room.broadcast({
            "t": "rocket",
            "ownerId": client.id,
            "ownerName": client.name,
            "x": rx,
            "y": ry,
            "targetId": target_id,
        }, exclude_id=client.id)
        return

    if t == "mine" and client.room and client.room.phase == "racing":
        try:
            mx = max(-500, min(25000, int(msg.get("x", 0))))
            my = max(40, min(520, int(msg.get("y", 270))))
        except Exception:
            return
        await client.room.broadcast({
            "t": "mine", "ownerId": client.id, "ownerName": client.name, "x": mx, "y": my
        }, exclude_id=client.id)
        return

    if t == "yoink" and client.room and client.room.phase == "racing":
        target_id = str(msg.get("targetId", ""))[:24]
        await client.room.broadcast({
            "t": "yoink", "ownerId": client.id, "ownerName": client.name, "targetId": target_id
        }, exclude_id=client.id)
        return

    if t == "dizzy" and client.room and client.room.phase == "racing":
        target_id = str(msg.get("targetId", ""))[:24]
        await client.room.broadcast({
            "t": "dizzy", "ownerId": client.id, "ownerName": client.name, "targetId": target_id
        }, exclude_id=client.id)
        return

    if t == "emote" and client.room and client.room.phase in ("racing", "finished"):
        idx = msg.get("idx", 0)
        if isinstance(idx, int) and 0 <= idx <= 3:
            await client.room.broadcast({
                "t": "emote", "ownerId": client.id, "idx": idx
            }, exclude_id=client.id)
        return

    if t == "done" and client.room and client.room.phase == "racing":
        await client.room.record_finish(client, msg.get("time", 99.9), msg.get("stats"))
        return


async def handle_http_or_ws(reader: asyncio.StreamReader, writer: asyncio.StreamWriter):
    global GAME_LIVE
    try:
        raw_head = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), timeout=10.0)
    except Exception:
        writer.close()
        return

    lines = raw_head.decode("latin1", errors="ignore").split("\r\n")
    if not lines or " " not in lines[0]:
        writer.close()
        return
    parts = lines[0].split(" ")
    method, raw_path = parts[0], parts[1]
    path = raw_path.split("?", 1)[0]

    headers = {}
    for line in lines[1:]:
        if ":" in line:
            k, v = line.split(":", 1)
            headers[k.strip().lower()] = v.strip()

    # Check WebSocket upgrade
    if headers.get("upgrade", "").lower() == "websocket" and "sec-websocket-key" in headers:
        if not GAME_LIVE:
            writer.write(b"HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n")
            await writer.drain()
            writer.close()
            return
        if len(CLIENTS) >= MAX_CLIENTS:
            writer.write(b"HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n")
            await writer.drain()
            writer.close()
            return
        key = headers["sec-websocket-key"]
        accept = base64.b64encode(hashlib.sha1((key + WS_MAGIC).encode("utf-8")).digest()).decode("ascii")
        resp = (
            "HTTP/1.1 101 Switching Protocols\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            f"Sec-WebSocket-Accept: {accept}\r\n\r\n"
        )
        writer.write(resp.encode("ascii"))
        await writer.drain()

        cid = "p_" + "".join(random.choice(string.ascii_lowercase + string.digits) for _ in range(6))
        client = Client(cid, writer)
        CLIENTS[cid] = client
        st = get_live_stats()
        await client.send({"t": "welcome", "id": cid, "online": st["online"], "playing": st["playing"], "rooms": st["rooms"]})
        await broadcast_global_stats()

        try:
            while not client.closed:
                opcode, payload = await read_ws_frame(reader)
                if opcode == 0x8:  # close
                    break
                if opcode == 0x9:  # ping -> pong
                    writer.write(encode_ws_frame(payload, opcode=0xA))
                    await writer.drain()
                    continue
                if opcode == 0x1:  # text JSON
                    try:
                        msg = json.loads(payload.decode("utf-8"))
                    except Exception:
                        continue
                    await handle_ws_message(client, msg)
        except Exception:
            pass
        finally:
            client.closed = True
            CLIENTS.pop(cid, None)
            if client.room:
                await client.room.remove_client(cid)
            await broadcast_global_stats()
            try:
                writer.close()
            except Exception:
                pass
        return

    # Health check endpoint for cloud hosts (Render/Railway/Fly)
    if path == "/health":
        st = get_live_stats()
        body = json.dumps({
            "ok": True,
            "live": GAME_LIVE,
            "online": st["online"],
            "playing": st["playing"],
            "rooms": st["rooms"],
            "adminConfigured": bool(ADMIN_KEY),
        }).encode("utf-8")
        resp = (
            "HTTP/1.1 200 OK\r\n"
            "Content-Type: application/json\r\n"
            f"Content-Length: {len(body)}\r\n"
            "Cache-Control: no-store\r\n"
            "Connection: close\r\n\r\n"
        ).encode("ascii") + body
        writer.write(resp)
        await writer.drain()
        writer.close()
        return

    # Owner Control Panel UI (/admin) — always reachable so owner can flip site Live/Closed
    if method == "GET" and path == "/admin":
        head = (
            "HTTP/1.1 200 OK\r\n"
            "Content-Type: text/html; charset=utf-8\r\n"
            f"Content-Length: {len(ADMIN_HTML)}\r\n"
            "Cache-Control: no-store\r\n"
            "X-Content-Type-Options: nosniff\r\n"
            "X-Frame-Options: DENY\r\n"
            "Referrer-Policy: no-referrer\r\n"
            "Connection: close\r\n\r\n"
        ).encode("ascii")
        writer.write(head + ADMIN_HTML)
        await writer.drain()
        writer.close()
        return

    # Owner Live Switch API (POST /api/admin/toggle)
    if method == "POST" and path == "/api/admin/toggle":
        peer = writer.get_extra_info("peername")
        ip = headers.get("x-forwarded-for", peer[0] if peer else "unknown").split(",")[0].strip()
        now = time.monotonic()
        fails, lock_until = ADMIN_FAILS.get(ip, (0, 0.0))

        clen = min(2048, max(0, int(headers.get("content-length", "0") or 0)))
        raw_body = await reader.readexactly(clen) if clen else b"{}"

        def send_json(status_line, payload):
            b = json.dumps(payload).encode("utf-8")
            h = (
                f"HTTP/1.1 {status_line}\r\n"
                "Content-Type: application/json\r\n"
                f"Content-Length: {len(b)}\r\n"
                "Cache-Control: no-store\r\n"
                "Connection: close\r\n\r\n"
            ).encode("ascii")
            writer.write(h + b)

        if not ADMIN_KEY:
            send_json("503 Service Unavailable", {"ok": False, "msg": "Set ADMIN_KEY in Render Environment Variables first."})
            await writer.drain(); writer.close(); return

        if now < lock_until:
            send_json("429 Too Many Requests", {"ok": False, "msg": "Too many failed attempts. Wait 60 seconds."})
            await writer.drain(); writer.close(); return

        try:
            data = json.loads(raw_body.decode("utf-8"))
        except Exception:
            data = {}

        provided = str(data.get("key", "")).strip()
        if not hmac.compare_digest(ADMIN_KEY, provided):
            fails += 1
            if fails >= 5:
                ADMIN_FAILS[ip] = (0, now + 60.0)
            else:
                ADMIN_FAILS[ip] = (fails, 0.0)
            send_json("403 Forbidden", {"ok": False, "msg": "Incorrect ADMIN_KEY."})
            await writer.drain(); writer.close(); return

        ADMIN_FAILS.pop(ip, None)
        GAME_LIVE = bool(data.get("live", False))
        if not GAME_LIVE:
            await close_all_clients()
        send_json("200 OK", {"ok": True, "live": GAME_LIVE})
        await writer.drain()
        writer.close()
        return

    # Serve static game files (or clean Closed page when owner turns game offline)
    if method in ("GET", "HEAD") and path in ALLOWED_FILES:
        if not GAME_LIVE:
            head = (
                "HTTP/1.1 503 Service Unavailable\r\n"
                "Content-Type: text/html; charset=utf-8\r\n"
                f"Content-Length: {len(CLOSED_HTML)}\r\n"
                "Cache-Control: no-store\r\n"
                f"{SEC_HEADERS}"
                "Connection: close\r\n\r\n"
            ).encode("ascii")
            writer.write(head + (b"" if method == "HEAD" else CLOSED_HTML))
            await writer.drain()
            writer.close()
            return
        file_path = ROOT / ALLOWED_FILES[path]
        if file_path.is_file():
            data = file_path.read_bytes()
            ctype, _ = mimetypes.guess_type(str(file_path))
            ctype = ctype or "application/octet-stream"
            if ctype.startswith("text/") or ctype == "application/javascript":
                ctype += "; charset=utf-8"
            head = (
                "HTTP/1.1 200 OK\r\n"
                f"Content-Type: {ctype}\r\n"
                f"Content-Length: {len(data)}\r\n"
                "Cache-Control: no-cache\r\n"
                f"{SEC_HEADERS}"
                "Connection: close\r\n\r\n"
            ).encode("ascii")
            writer.write(head + (b"" if method == "HEAD" else data))
            await writer.drain()
            writer.close()
            return

    body = b"404 Not Found"
    writer.write(
        f"HTTP/1.1 404 Not Found\r\nContent-Length: {len(body)}\r\nConnection: close\r\n\r\n".encode("ascii") + body
    )
    await writer.drain()
    writer.close()


async def main():
    port = int(os.environ.get("PORT", "8080"))
    host = os.environ.get("HOST", "0.0.0.0")
    server = await asyncio.start_server(handle_http_or_ws, host, port)
    print(f"Micro Sprint global multiplayer server running at http://localhost:{port}")
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\nServer stopped.")
