/* Plausible Deniability - room server.
   One Node process: serves the game page (game.html next to this file, or ../plausible-deniability.html) and a WebSocket at /ws.
   Rooms live in memory (fine for the free 15-minute-sleep host: a sleeping server has no live games anyway).
   Rules implemented here:
   - join: not found / full / already started
   - reconnect: every player gets a token; the same token takes the same seat back
   - drop (or AFK) during a match: room PAUSES, others get a vote: wait / replace with bot / cancel.
       the host's vote is final; otherwise the first choice with a majority of connected humans wins; nobody decides in 3 min -> bot
   - leave on purpose: seat becomes a bot, the match goes on, host passes to the next human                                   */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const MAX = parseInt(process.env.MAX_HUMANS || '9', 10);
const GRACE_LOBBY = 120000;          // lobby: a dropped player keeps the seat this long
const VOTE_TIMEOUT = 180000;        // nobody decides -> replace with bot
const AFK_MS = 90000;               // playing + no input this long = treated like a drop
const EMPTY_ROOM_MS = 120000;       // nobody connected this long -> room deleted
const CHAT_MAX = 300;
const MAX_ONLINE = parseInt(process.env.MAX_ONLINE || '9', 10);   // how many visitors may be connected at once; the next one is told the server is full
const IDLE_MS = parseInt(process.env.IDLE_SEC || '600', 10) * 1000;         // connected but in no room and no input this long -> disconnected, frees the slot
const ACCESS_CODE = process.env.ACCESS_CODE || '';                // set it on Render to make the link private: visitors must type this code once
const AUTH = ACCESS_CODE ? crypto.createHmac('sha256', ACCESS_CODE).update('pd-access').digest('hex') : '';
const tries = {};                   // wrong-code attempts per IP

const rooms = {};                   // code -> room
const send = (ws, m) => { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); } catch (e) {} };
const rid = () => crypto.randomBytes(12).toString('hex');
const clean = (s, n) => String(s == null ? '' : s).replace(/[<>&]/g, '').slice(0, n || 24).trim();

function newCode() { let c; do { c = String(Math.floor(1000000000 + Math.random() * 9000000000)); } while (rooms[c]); return c; }
function humans(r) { return r.players.filter(p => !p.bot); }
function live(r) { return humans(r).filter(p => p.ws && p.ws.readyState === 1 && !p.away); }
function snap(r) {
    return {
        code: r.code, status: r.status, host: r.host, max: MAX, settings: r.settings, paused: !!r.vote,
        players: r.players.map(p => ({ ver: p.ver || '?', name: p.name, col: p.col, role: p.role || null, ready: !!p.ready, bot: !!p.bot, online: p.bot ? true : !!(p.ws && p.ws.readyState === 1), away: !!p.away, ping: p.ping || 0 }))
    };
}
function bcast(r, m, except) { r.players.forEach(p => { if (!p.bot && p !== except) send(p.ws, m); }); }
function pushRoom(r) { r.players.forEach(p => { if (!p.bot) send(p.ws, { t: 'room', room: snap(r), you: p.name }); }); }
function sysChat(r, en, fa) { bcast(r, { t: 'sys', en, fa }); }

function pickHost(r) {
    const h = humans(r);
    const next = h.find(p => p.ws && p.ws.readyState === 1) || h[0];
    if (next && r.host !== next.name) { r.host = next.name; sysChat(r, next.name + ' is now the host.', next.name + ' میزبان جدید است.'); }
}
function dropRoomIfEmpty(r) {
    if (humans(r).length === 0) { clearTimeout(r.vt); clearTimeout(r.gt); delete rooms[r.code]; return true; }
    return false;
}
function removeSeat(r, p, toBot) {
    if (toBot) { p.bot = true; p.ws = null; p.token = null; p.name = p.name + ' (bot)'; if (r.host === p.name.replace(' (bot)', '')) pickHost(r); }
    else { r.players = r.players.filter(x => x !== p); }
}

/* ---- drop / AFK vote ---- */
function startVote(r, p, reason) {
    if (r.status !== 'playing') return;
    if (!r.vote) { r.vote = { who: [], votes: {}, reason, started: Date.now() }; clearTimeout(r.vt); r.vt = setTimeout(() => resolveVote(r, 'bot', 'timeout'), VOTE_TIMEOUT); }
    if (!r.vote.who.includes(p.name)) r.vote.who.push(p.name);
    pushVote(r);
}
function pushVote(r) {
    if (!r.vote) return;
    const v = r.vote;
    bcast(r, { t: 'vote', who: v.who, reason: v.reason, votes: v.votes, host: r.host, ends: v.started + VOTE_TIMEOUT, voters: live(r).map(p => p.name) });
    pushRoom(r);
}
function tally(r) {
    const v = r.vote; if (!v) return;
    const voters = live(r).map(p => p.name), n = voters.length;
    if (v.votes[r.host] && voters.includes(r.host)) return resolveVote(r, v.votes[r.host], 'host');
    const c = { wait: 0, bot: 0, cancel: 0 };
    voters.forEach(nm => { if (c[v.votes[nm]] != null) c[v.votes[nm]]++; });
    for (const k of ['cancel', 'bot', 'wait']) if (c[k] > n / 2) return resolveVote(r, k, 'majority');
    pushVote(r);
}
function resolveVote(r, choice, how) {
    const v = r.vote; if (!v) return;
    clearTimeout(r.vt); r.vote = null;
    if (choice === 'cancel') {
        bcast(r, { t: 'cancelled', how });
        r.status = 'closed';
        humans(r).forEach(p => { p.token = null; if (p.ws) { p.ws.room = null; p.ws.seat = null; } });
        delete rooms[r.code]; return;
    }
    if (choice === 'bot') {
        v.who.forEach(nm => { const p = r.players.find(x => x.name === nm && !x.bot); if (p && !(p.ws && p.ws.readyState === 1 && !p.away)) { removeSeat(r, p, true); bcast(r, { t: 'botted', name: nm }); } });
        if (!dropRoomIfEmpty(r)) { bcast(r, { t: 'resumed', how, bot: true }); pickHost(r); pushRoom(r); }
        return;
    }
    // wait: the vote closes, the match stays paused ONLY until the player is back; ask again after the timeout window
    r.vote = { who: v.who, votes: {}, reason: v.reason, started: Date.now(), waiting: true };
    clearTimeout(r.vt); r.vt = setTimeout(() => resolveVote(r, 'bot', 'timeout'), VOTE_TIMEOUT);
    pushVote(r);
}
function checkBack(r) {   // everyone who caused the pause is back -> resume
    if (!r.vote) return;
    r.vote.who = r.vote.who.filter(nm => { const p = r.players.find(x => x.name === nm && !x.bot); return p && !(p.ws && p.ws.readyState === 1 && !p.away); });
    if (r.vote.who.length === 0) { clearTimeout(r.vt); r.vote = null; bcast(r, { t: 'resumed', how: 'back' }); pushRoom(r); }
    else pushVote(r);
}

/* ---- connection handling ---- */
function detach(ws) {
    const r = ws.room, p = ws.seat; if (!r || !p || p.ws !== ws) return;
    p.ws = null; p.dropAt = Date.now();
    if (r.status === 'lobby') {
        pushRoom(r);
        p.gt = setTimeout(() => { if (!p.ws && rooms[r.code]) { r.players = r.players.filter(x => x !== p); if (!dropRoomIfEmpty(r)) { pickHost(r); pushRoom(r); sysChat(r, p.name + ' left the lobby.', p.name + ' سالن را ترک کرد.'); } } }, GRACE_LOBBY);
    } else if (r.status === 'playing') {
        if (r.host === p.name) pickHost(r);
        startVote(r, p, 'drop'); tally(r);
    }
    r.emptyT = r.emptyT || null;
    if (live(r).length === 0 && !humans(r).some(x => x.ws)) { clearTimeout(r.emptyT); r.emptyT = setTimeout(() => { if (rooms[r.code] && !humans(rooms[r.code]).some(x => x.ws)) { clearTimeout(r.vt); delete rooms[r.code]; } }, EMPTY_ROOM_MS); }
}
function attach(ws, r, p) {
    ws.room = r; ws.seat = p; p.ws = ws; p.away = false; p.last = Date.now(); clearTimeout(p.gt); clearTimeout(r.emptyT);
    send(ws, { t: 'joined', token: p.token, name: p.name, room: snap(r) });
    if (r.status === 'playing') checkBack(r);
    pushRoom(r);
}

const wss = new WebSocketServer({ noServer: true });
function online() { return wss.clients.size; }
function pushOnline() { const m = JSON.stringify({ t: 'online', n: online(), max: MAX_ONLINE }); wss.clients.forEach(w => { try { if (w.readyState === 1) w.send(m); } catch (e) {} }); }
wss.on('connection', (ws) => {
    ws.lastAct = Date.now();
    if (online() > MAX_ONLINE) { send(ws, { t: 'full', n: MAX_ONLINE, max: MAX_ONLINE }); return ws.close(4001, 'full'); }
    pushOnline();
    ws.isAlive = true; ws.on('pong', () => { ws.isAlive = true; });
    ws.on('message', (raw) => {
        let m; try { m = JSON.parse(raw); } catch (e) { return; }
        if (!m || typeof m.t !== 'string') return;
        if (m.t !== 'ping') ws.lastAct = Date.now();
        if (m.t === 'hello') {   // one socket per open page: a page that opened a second one by accident loses the older one
            const id = clean(m.cid, 40); if (!id) return; ws.cid = id;
            wss.clients.forEach(w => { if (w !== ws && w.cid === id) { w.dup = true; try { w.close(4003, 'dup'); } catch (e) {} } });
            return pushOnline();
        }
        const r = ws.room, me = ws.seat;
        if (m.t === 'host') {
            if (r) return;
            const code = newCode(), name = clean(m.name) || 'Host';
            const room = rooms[code] = { code, status: 'lobby', host: name, settings: m.settings && typeof m.settings === 'object' ? m.settings : {}, players: [], chat: [], pins: [], muted: {}, vote: null };
            const p = { name, col: Number.isInteger(m.col) ? m.col : 0, role: null, token: rid(), ping: 0, last: Date.now(), ver: clean(m.ver, 12) || '?' };
            room.players.push(p); return attach(ws, room, p);
        }
        if (m.t === 'join') {
            if (r) return;
            const room = rooms[String(m.code)];
            if (!room || room.status === 'closed') return send(ws, { t: 'joinfail', error: 'notfound' });
            if (room.status !== 'lobby') return send(ws, { t: 'joinfail', error: 'started' });
            if (humans(room).length >= MAX) return send(ws, { t: 'joinfail', error: 'full', count: humans(room).length, max: MAX });
            let name = clean(m.name) || 'Guest'; const base = name; let k = 2;
            while (room.players.some(x => x.name === name)) name = base + k++;
            const taken = new Set(room.players.map(x => x.col)); let col = Number.isInteger(m.col) && !taken.has(m.col) ? m.col : 0; while (taken.has(col)) col++;
            const p = { name, col, role: null, token: rid(), ping: 0, last: Date.now(), ver: clean(m.ver, 12) || '?' };
            room.players.push(p); attach(ws, room, p);
            return sysChat(room, name + ' joined.', name + ' پیوست.');
        }
        if (m.t === 'resume') {   // reconnect with the saved token
            if (r) return;
            const room = rooms[String(m.code)];
            const p = room && room.players.find(x => x.token && x.token === m.token);
            if (!p) return send(ws, { t: 'resumefail' });
            if (p.ws && p.ws !== ws) { const old = p.ws; p.ws = null; try { old.close(); } catch (e) {} }
            attach(ws, room, p);
            return sysChat(room, p.name + ' reconnected.', p.name + ' دوباره وصل شد.');
        }
        if (!r || !me) return;
        me.last = Date.now();
        if (me.away) { me.away = false; if (r.status === 'playing') checkBack(r); pushRoom(r); }
        switch (m.t) {
            case 'act': break;   // activity heartbeat only
            case 'ping': me.ping = Math.min(9999, Math.max(0, parseInt(m.rtt, 10) || 0)); send(ws, { t: 'pong', c: m.c }); break;
            case 'settings': if (r.host === me.name && r.status === 'lobby' && m.settings && typeof m.settings === 'object') { r.settings = m.settings; pushRoom(r); } break;
            case 'ready': if (r.status === 'lobby') { if (m.v && m.role && r.players.some(x => x !== me && !x.bot && x.ready && x.role === clean(m.role, 40))) { send(ws, { t: 'rolefail', role: clean(m.role, 40) }); pushRoom(r); break; } me.ready = !!m.v; me.role = m.v && m.role ? clean(m.role, 40) : null; pushRoom(r); } break;
            case 'pick': if (r.status === 'lobby') { if (Number.isInteger(m.col)) { const o = r.players.find(x => x.col === m.col && x !== me); if (o) o.col = me.col; me.col = m.col; } pushRoom(r); } break;
            case 'pick_old': if (r.status === 'lobby') { if (Number.isInteger(m.col)) { const o = r.players.find(x => x.col === m.col && x !== me); if (o) o.col = me.col; me.col = m.col; } pushRoom(r); } break;
            case 'chat': {
                const text = clean(m.text, CHAT_MAX); if (!text) break;
                const now = Date.now(); if (me.lastChat && now - me.lastChat < 450) break; me.lastChat = now;
                if (r.muted[me.name]) break;
                const msg = { t: 'chat', name: me.name, text, id: rid().slice(0, 8) };
                r.chat.push(msg); if (r.chat.length > 200) r.chat.shift(); bcast(r, msg); break;
            }
            case 'chatmod': if (r.host === me.name) { if (m.a === 'mute' && m.name) r.muted[clean(m.name)] = true; if (m.a === 'unmute' && m.name) delete r.muted[clean(m.name)]; if (m.a === 'pin' || m.a === 'unpin') bcast(r, { t: 'pin', a: m.a, id: String(m.id) }); } break;
            case 'kick': if (r.host === me.name && r.status === 'lobby') { const p = r.players.find(x => x.name === m.name && x !== me); if (p) { send(p.ws, { t: 'kicked' }); p.token = null; if (p.ws) { p.ws.room = null; p.ws.seat = null; } r.players = r.players.filter(x => x !== p); pushRoom(r); sysChat(r, p.name + ' was kicked by the host.', p.name + ' توسط میزبان اخراج شد.'); } } break;
            case 'start': if (r.host === me.name && r.status === 'lobby' && humans(r).length >= 2) {
                const off = humans(r).filter(p => !(p.ws && p.ws.readyState === 1)).map(p => p.name), nr = humans(r).filter(p => !p.ready).map(p => p.name);
                if (off.length) { send(ws, { t: 'startfail', why: 'offline', names: off }); break; }
                if (nr.length) { send(ws, { t: 'startfail', why: 'notready', names: nr }); break; } { const vs = humans(r).filter(p => p.ver !== me.ver).map(p => p.name + ' (' + p.ver + ')'); if (vs.length) { send(ws, { t: 'startfail', why: 'version', names: vs, mine: me.ver }); break; } } r.status = 'playing'; r.players.forEach(p => { p.last = Date.now(); }); bcast(r, { t: 'started', room: snap(r) }); pushRoom(r); } break;
            case 'relay': if (r.status === 'playing' && !r.vote && JSON.stringify(m.data || '').length < 200000) bcast(r, { t: 'relay', from: me.name, data: m.data }, me); break;   // generic in-match message bus (next phase)
            case 'leave': {
                const wasHost = r.host === me.name;
                if (r.status === 'playing') { removeSeat(r, me, true); bcast(r, { t: 'left', name: me.name.replace(' (bot)', ''), bot: true }); }
                else { r.players = r.players.filter(x => x !== me); sysChat(r, me.name + ' left the lobby.', me.name + ' سالن را ترک کرد.'); }
                ws.room = null; ws.seat = null; send(ws, { t: 'bye' });
                if (!dropRoomIfEmpty(r)) { if (wasHost) pickHost(r); if (r.vote) { r.vote.who = r.vote.who.filter(n => n !== me.name); checkBack(r); tally(r); } pushRoom(r); }
                break;
            }
            case 'vote': if (r.vote && ['wait', 'bot', 'cancel'].includes(m.c) && live(r).includes(me)) { r.vote.votes[me.name] = m.c; tally(r); } break;
        }
    });
    ws.on('close', () => { if (ws.dup) { ws.room = null; ws.seat = null; } detach(ws); setTimeout(pushOnline, 50); });
    ws.on('error', () => {});
});

setInterval(() => {   // transport keep-alive (also keeps the free host awake while anybody is connected) + AFK scan
    wss.clients.forEach(ws => { if (!ws.isAlive) return ws.terminate(); ws.isAlive = false; try { ws.ping(); } catch (e) {} });
    const now = Date.now();
    wss.clients.forEach(w => { if (!w.room && now - (w.lastAct || now) > IDLE_MS) { send(w, { t: 'idle' }); try { w.close(4002, 'idle'); } catch (e) {} } });
    pushOnline();
    Object.values(rooms).forEach(r => { if (r.status !== 'playing') return; humans(r).forEach(p => { if (p.ws && !p.away && now - p.last > AFK_MS) { p.away = true; startVote(r, p, 'afk'); tally(r); } }); });
}, 10000);
setInterval(() => { Object.values(rooms).forEach(r => { const pg = {}; r.players.forEach(p => { if (!p.bot) pg[p.name] = p.ping || 0; }); bcast(r, { t: 'pings', p: pg }); }); }, 3000);   // everybody sees everybody's ping

/* ---- static page + health (+ optional access code) ---- */
const FILES = [path.join(__dirname, 'game.html'), path.join(__dirname, '..', 'plausible-deniability.html')];
const ip = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const cookieOk = (req) => !ACCESS_CODE || String(req.headers.cookie || '').split(/;\s*/).some(c => c === 'pd_auth=' + AUTH);
const PAGE = (body, extra) => '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + (extra || '') + '<title>Plausible Deniability</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#16181a;color:#d9dde0;font:16px/1.5 ui-monospace,Menlo,Consolas,monospace;padding:16px;box-sizing:border-box}.b{max-width:420px;width:100%;border:2px solid #d9dde0;padding:22px;text-align:center}h1{font-size:1.1rem;letter-spacing:2px;color:#ffb347;margin:0 0 12px}input,button{font:inherit;width:100%;box-sizing:border-box;padding:12px;margin-top:10px;background:#0c0e0f;color:#d9dde0;border:2px solid #d9dde0;text-align:center}button{cursor:pointer;font-weight:700;letter-spacing:1px}.e{color:#e5483f}</style></head><body><div class="b">' + body + '</div></body></html>';
const server = http.createServer((req, res) => {
    if (req.url === '/health') { res.writeHead(200); return res.end('ok'); }
    if (ACCESS_CODE && req.method === 'POST' && req.url === '/enter') {
        const who = ip(req), t = tries[who] || { n: 0, at: Date.now() };
        if (Date.now() - t.at > 600000) { t.n = 0; t.at = Date.now(); } tries[who] = t;
        let data = ''; req.on('data', c => { data += c; if (data.length > 500) req.destroy(); });
        req.on('end', () => {
            const code = (new URLSearchParams(data).get('code') || '').trim();
            if (t.n >= 10) { res.writeHead(429, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(PAGE('<h1>TOO MANY TRIES</h1><p class="e">Wait 10 minutes and try again.</p>')); }
            if (code === ACCESS_CODE) { res.writeHead(302, { 'Set-Cookie': 'pd_auth=' + AUTH + '; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax', Location: '/' }); return res.end(); }
            t.n++; res.writeHead(401, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(PAGE('<h1>PLAUSIBLE DENIABILITY</h1><p class="e">Wrong code.</p><form method="post" action="/enter"><input name="code" type="password" placeholder="Access code" autofocus autocomplete="off"><button>ENTER</button></form>'));
        });
        return;
    }
    if (!cookieOk(req)) { res.writeHead(401, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(PAGE('<h1>PLAUSIBLE DENIABILITY</h1><p>Private game. Type the access code your host gave you.</p><form method="post" action="/enter"><input name="code" type="password" placeholder="Access code" autofocus autocomplete="off"><button>ENTER</button></form>')); }
    if (online() >= MAX_ONLINE) { res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(PAGE('<h1>SERVER FULL</h1><p>' + online() + '/' + MAX_ONLINE + ' people are online. This page checks again every 15 seconds.</p>', '<meta http-equiv="refresh" content="15">')); }
    const f = FILES.find(x => fs.existsSync(x));
    if (!f) { res.writeHead(500); return res.end('game.html missing - copy plausible-deniability.html into the server folder as game.html'); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }); fs.createReadStream(f).pipe(res);
});
server.on('upgrade', (req, sock, head) => { if (req.url === '/ws' && cookieOk(req)) wss.handleUpgrade(req, sock, head, (ws) => wss.emit('connection', ws, req)); else { try { sock.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); } catch (e) {} sock.destroy(); } });
server.listen(PORT, () => console.log('PD server on :' + PORT + ' (max humans ' + MAX + ', max online ' + MAX_ONLINE + (ACCESS_CODE ? ', access code ON' : ', open') + ')'));
module.exports = { rooms };
