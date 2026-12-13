// Lightweight WebSocket Multiplayer Client with Ping, Room Codes & Offline Fallback
const MicroNet = (() => {
  let ws = null;
  let myId = null;
  let connected = false;
  let pingMs = 0;
  let pingTimer = null;
  let stateSendAccum = 0;
  let reconnectTimer = null;
  let customServerUrl = "";
  const listeners = {};

  function on(type, fn) {
    (listeners[type] = listeners[type] || []).push(fn);
  }
  function emit(type, data) {
    (listeners[type] || []).forEach((fn) => fn(data));
  }

  function defaultWsUrl() {
    if (customServerUrl) return customServerUrl;
    if (location.protocol === "http:" || location.protocol === "https:") {
      const proto = location.protocol === "https:" ? "wss:" : "ws:";
      return `${proto}//${location.host}/ws`;
    }
    return "ws://localhost:8080/ws";
  }

  function connect(url) {
    if (url !== undefined) customServerUrl = url.trim();
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
      ws.close();
    }
    clearTimeout(reconnectTimer);
    const target = defaultWsUrl();
    emit("status", { state: "connecting", url: target });

    try {
      ws = new WebSocket(target);
    } catch {
      connected = false;
      emit("status", { state: "offline", url: target });
      return;
    }

    ws.onopen = () => {
      connected = true;
      emit("status", { state: "connected", url: target });
      clearInterval(pingTimer);
      pingTimer = setInterval(() => {
        send({ t: "ping", c: performance.now() });
      }, 2500);
      send({ t: "ping", c: performance.now() });
    };

    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg.t === "welcome") {
        myId = msg.id;
        emit("welcome", msg);
      } else if (msg.t === "pong") {
        pingMs = Math.max(1, Math.round(performance.now() - (msg.c || performance.now())));
        emit("ping", pingMs);
      } else {
        emit(msg.t, msg);
      }
    };

    ws.onclose = () => {
      const wasConnected = connected;
      connected = false;
      clearInterval(pingTimer);
      emit("status", { state: "offline", url: target });
      if (wasConnected) {
        reconnectTimer = setTimeout(() => connect(), 3000);
      }
    };

    ws.onerror = () => {
      // onclose handles cleanup
    };
  }

  function send(obj) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(obj));
      return true;
    }
    return false;
  }

  function sendState(dt, player) {
    if (!connected || !player) return;
    stateSendAccum += dt;
    if (stateSendAccum < 0.05) return; // 20Hz compact packets
    stateSendAccum = 0;
    send({
      t: "u",
      d: [
        Math.round(player.x),
        Math.round(player.y),
        Math.round(player.vx),
        Math.round(player.vy),
        player.boosting || player.boostTimer > 0 ? 1 : 0,
        player.shieldTimer > 0 ? 1 : 0,
        player.isBaby ? 1 : 0
      ]
    });
  }

  return {
    on,
    connect,
    send,
    sendState,
    isConnected: () => connected,
    getId: () => myId,
    getPing: () => pingMs,
    getInviteUrl: (code) => {
      if (location.protocol === "http:" || location.protocol === "https:") {
        return `${location.origin}${location.pathname}?room=${code}`;
      }
      return `http://localhost:8080/?room=${code}`;
    }
  };
})();
