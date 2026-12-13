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
    "Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:;\r\n"
)
ALLOWED_FILES = {
    "/": "index.html",
    "/index.html": "index.html",
    "/style.css": "style.css",
    "/textures.js": "textures.js",
    "/entities.js": "entities.js",
    "/net.js": "net.js",
    "/game.js": "game.js",
}

ROOMS = {}  # code -> Room
CLIENTS = {}  # cid -> Client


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


class Client:
    def __init__(self, cid: str, writer: asyncio.StreamWriter):
        self.id = cid
        self.writer = writer
        self.name = f"Racer-{cid[-3:]}"
        self.color = "#5ef2ff"
        self.room = None
        self.state = None
        self.finished = False
        self.finish_time = None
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
        self.track_length = 9600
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
                "time": r["time"],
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
            "countdown": 10.0,
            "players": self.roster(),
        })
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

    async def record_finish(self, client: Client, race_time: float):
        if client.finished or self.phase != "racing":
            return
        client.finished = True
        client.finish_time = round(max(1.0, float(race_time)), 2)
        self.results.append({
            "id": client.id,
            "name": client.name,
            "color": client.color,
            "time": client.finish_time,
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

    if t == "profile":
        raw_name = str(msg.get("name", "")).strip()
        clean_name = re.sub(r"[<>&\"'\r\n\t]", "", raw_name)[:16]
        if clean_name:
            client.name = clean_name
        color = str(msg.get("color", ""))
        if HEX_COLOR_RE.match(color):
            client.color = color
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
        if "trackLength" in msg:
            client.room.track_length = max(6000, min(18000, int(msg["trackLength"])))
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
            for v in d[:6]:
                if isinstance(v, (int, float)) and math.isfinite(v):
                    vals.append(max(-2000, min(25000, int(v))))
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

    if t == "done" and client.room and client.room.phase == "racing":
        await client.room.record_finish(client, msg.get("time", 99.9))
        return


async def handle_http_or_ws(reader: asyncio.StreamReader, writer: asyncio.StreamWriter):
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
        await client.send({"t": "welcome", "id": cid, "online": len(CLIENTS)})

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
            try:
                writer.close()
            except Exception:
                pass
        return

    # Health check endpoint for cloud hosts (Render/Railway/Fly)
    if path == "/health":
        body = json.dumps({"ok": True, "online": len(CLIENTS), "rooms": len(ROOMS)}).encode("utf-8")
        resp = (
            "HTTP/1.1 200 OK\r\n"
            "Content-Type: application/json\r\n"
            f"Content-Length: {len(body)}\r\n"
            "Connection: close\r\n\r\n"
        ).encode("ascii") + body
        writer.write(resp)
        await writer.drain()
        writer.close()
        return

    # Serve static game files
    if method in ("GET", "HEAD") and path in ALLOWED_FILES:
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
