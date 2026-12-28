(function (global) {
  'use strict';

  /**
   * TankNetBridge v2 — Production Bluetooth / Wi-Fi / Capacitor Multiplayer Layer
   *
   * Supports 3 transport backends transparently with the exact same protocol:
   *  1. Native Android / Capacitor Bluetooth SPP/BLE plugin:
   *     - Plugin assigns:  window.TankNetBridge.onSend = (framedStr) => BluetoothSerial.write(framedStr)
   *     - Plugin delivers: window.TankNetBridge.feedRawChunk(chunkStr)  (handles fragmented streams!)
   *       or directly:     window.TankNetBridge.receivePacket(jsonStrOrObj)
   *  2. Web Bluetooth API (BLE Nordic UART Service):
   *     - Built-in connectWebBluetooth() with automatic 20-byte MTU chunking.
   *  3. Local 2-Tab BroadcastChannel Bridge (connectTabBridge):
   *     - Lets you test real Host <-> Client snapshot sync live in 2 browser tabs!
   *
   * Protocol (newline-delimited compact JSON):
   *  - { t: 'hello', role, tank, map, fmt }
   *  - { t: 'start', map, fmt, p1Tank, p2Tank, round }
   *  - { t: 'inp',   dx, dy, f, s, d, sh, aim }   (Client -> Host, throttled ~30Hz / on change)
   *  - { t: 'snap',  ... }                        (Host -> Client, 20Hz authoritative world state)
   *  - { t: 'evt',   kind, ... }                  (Host -> Client, explosions / text / sfx / roundEnd)
   *  - { t: 'ping',  ts } / { t: 'pong', ts }     (RTT latency monitor)
   */

  const BLE_NUS_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
  const BLE_NUS_TX_CHAR = '6e400002-b5a3-f393-e0a9-e50e24dcca9e'; // Write
  const BLE_NUS_RX_CHAR = '6e400003-b5a3-f393-e0a9-e50e24dcca9e'; // Notify

  const TankNetBridge = {
    connected: false,
    transport: 'none', // 'none' | 'native' | 'webble' | 'tab'
    role: 'host',      // 'host' (P1 authoritative) | 'client' (P2 interpolated)
    peerName: '',
    rttMs: 0,

    // Latest remote input received by Host (from Client P2)
    remoteInput: { dx: 0, dy: 0, fire: false, special: false, dash: false, shield: false, aimAngle: null },
    // Latest world snapshot received by Client (from Host)
    latestSnapshot: null,
    prevSnapshot: null,
    snapshotReceivedAt: 0,

    // Hooks set by Native Capacitor plugin or Game Engine
    onSend: null,
    onStatusChange: null,
    onStartMatch: null,
    onGameEvent: null,

    // Internal stream & throttle state
    _rxBuffer: '',
    _lastInputJson: '',
    _lastInputAt: 0,
    _lastSnapAt: 0,
    _bleDevice: null,
    _bleTxChar: null,
    _bleWriteQueue: Promise.resolve(),
    _tabChannel: null,
    _rtcPeer: null,
    _rtcConn: null,
    roomCode: '',
    _pingTimer: null,

    setRole(newRole) {
      this.role = newRole === 'client' ? 'client' : 'host';
      this._notifyStatus();
      if (this.connected) {
        this.sendPacket({ t: 'hello', role: this.role });
      }
    },

    _notifyStatus() {
      if (typeof this.onStatusChange === 'function') {
        this.onStatusChange({
          connected: this.connected,
          role: this.role,
          transport: this.transport,
          peerName: this.peerName,
          rttMs: this.rttMs
        });
      }
    },

    // Send any protocol object as a newline-framed packet
    sendPacket(obj) {
      const framed = JSON.stringify(obj) + '\n';

      // 1. Native Android APK Bluetooth Classic SPP interface (MainActivity @JavascriptInterface)
      if (global.AndroidTankBT && typeof global.AndroidTankBT.send === 'function') {
        try { global.AndroidTankBT.send(framed); } catch (_) {}
      }

      // 2. Custom native callback hook
      if (typeof this.onSend === 'function') {
        try { this.onSend(framed); } catch (_) {}
      }

      // 2. Web Bluetooth BLE GATT (chunked to 20 bytes for universal BLE MTU)
      if (this.transport === 'webble' && this._bleTxChar) {
        const encoder = new TextEncoder();
        const bytes = encoder.encode(framed);
        this._bleWriteQueue = this._bleWriteQueue.then(async () => {
          for (let off = 0; off < bytes.length; off += 20) {
            const chunk = bytes.slice(off, off + 20);
            if (this._bleTxChar.writeValueWithoutResponse) {
              await this._bleTxChar.writeValueWithoutResponse(chunk);
            } else {
              await this._bleTxChar.writeValue(chunk);
            }
          }
        }).catch(() => {});
      }

      // 3. Local 2-Tab BroadcastChannel transport
      if (this.transport === 'tab' && this._tabChannel) {
        try { this._tabChannel.postMessage(framed); } catch (_) {}
      }

      // 4. Online WebRTC P2P Room transport (PeerJS)
      if (this.transport === 'webrtc' && this._rtcConn && this._rtcConn.open) {
        try { this._rtcConn.send(framed); } catch (_) {}
      }
    },

    // Feed raw stream chunks from Bluetooth SPP / RFCOMM / BLE notifications
    feedRawChunk(chunk) {
      const str = typeof chunk === 'string'
        ? chunk
        : new TextDecoder().decode(chunk instanceof ArrayBuffer ? new Uint8Array(chunk) : chunk);
      this._rxBuffer += str;
      // Guard against runaway corrupt buffer
      if (this._rxBuffer.length > 65536) this._rxBuffer = '';

      let nlIdx;
      while ((nlIdx = this._rxBuffer.indexOf('\n')) !== -1) {
        const line = this._rxBuffer.slice(0, nlIdx).trim();
        this._rxBuffer = this._rxBuffer.slice(nlIdx + 1);
        if (line) this.receivePacket(line);
      }
    },

    // Backward-compatible direct input receiver (also accepts full v2 packets)
    receiveInput(jsonStr) {
      this.receivePacket(jsonStr);
    },

    receivePacket(raw) {
      let data = raw;
      if (typeof raw === 'string') {
        try { data = JSON.parse(raw); } catch (_) { return; }
      }
      if (!data || typeof data !== 'object') return;

      if (!this.connected) {
        this.connected = true;
        if (this.transport === 'none') this.transport = 'native';
        this._notifyStatus();
      }

      // Legacy raw input object without `t` field
      if (!data.t) {
        Object.assign(this.remoteInput, {
          dx: Number(data.dx) || 0,
          dy: Number(data.dy) || 0,
          fire: !!data.fire,
          special: !!data.special,
          dash: !!data.dash,
          shield: !!data.shield,
          aimAngle: typeof data.aimAngle === 'number' ? data.aimAngle : null
        });
        return;
      }

      switch (data.t) {
        case 'hello':
          // Auto-align roles if both tabs/phones happened to be on same role
          if (data.role && data.role === this.role && this.transport === 'tab') {
            this.role = data.role === 'host' ? 'client' : 'host';
          }
          this.peerName = data.name || (this.transport === 'tab' ? 'Tab Đối Thủ' : 'Thiết bị Bluetooth');
          this._notifyStatus();
          break;

        case 'ping':
          this.sendPacket({ t: 'pong', ts: data.ts });
          break;

        case 'pong':
          if (typeof data.ts === 'number') {
            this.rttMs = Math.max(1, Math.round(performance.now() - data.ts));
            this._notifyStatus();
          }
          break;

        case 'inp':
          this.remoteInput = {
            dx: Number(data.dx) || 0,
            dy: Number(data.dy) || 0,
            fire: !!data.f,
            special: !!data.s,
            dash: !!data.d,
            shield: !!data.sh,
            aimAngle: typeof data.aim === 'number' ? data.aim : null
          };
          break;

        case 'start':
          this.latestSnapshot = null;
          this.prevSnapshot = null;
          if (typeof this.onStartMatch === 'function') this.onStartMatch(data);
          break;

        case 'snap':
          this.prevSnapshot = this.latestSnapshot;
          this.latestSnapshot = data;
          this.snapshotReceivedAt = performance.now();
          break;

        case 'evt':
          if (typeof this.onGameEvent === 'function') this.onGameEvent(data);
          break;
      }
    },

    // Client -> Host: send compact input packet (change-detected + 30Hz cap)
    emitLocalInput(inp) {
      if (!this.connected) return;
      const now = performance.now();
      const pkt = {
        t: 'inp',
        dx: Math.round((inp.dx || 0) * 100) / 100,
        dy: Math.round((inp.dy || 0) * 100) / 100,
        f: inp.fire ? 1 : 0,
        s: inp.special ? 1 : 0,
        d: inp.dash ? 1 : 0,
        sh: inp.shield ? 1 : 0,
        aim: typeof inp.aimAngle === 'number' ? Math.round(inp.aimAngle * 100) / 100 : null
      };
      const str = JSON.stringify(pkt);
      if ((str !== this._lastInputJson && now - this._lastInputAt >= 25) || now - this._lastInputAt >= 110) {
        this._lastInputJson = str;
        this._lastInputAt = now;
        this.sendPacket(pkt);
      }
    },

    // Host -> Client: send authoritative world snapshot at 20Hz (every 50ms)
    emitSnapshot(snapObj) {
      if (!this.connected || this.role !== 'host') return;
      const now = performance.now();
      if (now - this._lastSnapAt < 48) return;
      this._lastSnapAt = now;
      snapObj.t = 'snap';
      this.sendPacket(snapObj);
    },

    // Host -> Client: send discrete combat/match events immediately
    emitEvent(kind, payload = {}) {
      if (!this.connected || this.role !== 'host') return;
      this.sendPacket(Object.assign({ t: 'evt', kind }, payload));
    },

    emitMatchStart(cfg) {
      if (!this.connected || this.role !== 'host') return;
      this.sendPacket(Object.assign({ t: 'start' }, cfg));
    },

    // Native Android APK Bluetooth Classic SPP helpers
    hasNativeAndroidBT() {
      return !!(global.AndroidTankBT && typeof global.AndroidTankBT.getPairedDevices === 'function');
    },

    receiveBase64Chunk(b64) {
      try {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        this.feedRawChunk(bytes);
      } catch (_) {}
    },

    startAndroidHost() {
      if (!this.hasNativeAndroidBT()) return { ok: false, msg: 'Chỉ khả dụng trong ứng dụng Android APK.' };
      this.disconnect();
      this.role = 'host';
      this.transport = 'native';
      global.AndroidTankBT.requestPermissions();
      const res = global.AndroidTankBT.startHostServer();
      this._notifyStatus();
      return { ok: true, msg: res || 'Đang mở phòng Bluetooth Host... Chờ máy đối thủ kết nối!' };
    },

    getAndroidPairedDevices() {
      if (!this.hasNativeAndroidBT()) return [];
      try {
        global.AndroidTankBT.requestPermissions();
        return JSON.parse(global.AndroidTankBT.getPairedDevices() || '[]');
      } catch (_) { return []; }
    },

    connectAndroidDevice(address, name) {
      if (!this.hasNativeAndroidBT()) return { ok: false, msg: 'Chỉ khả dụng trong Android APK.' };
      this.disconnect();
      this.role = 'client';
      this.transport = 'native';
      const res = global.AndroidTankBT.connectToDevice(address);
      this._notifyStatus();
      return { ok: true, msg: res || `Đang kết nối tới ${name || address}...` };
    },

    // Native Capacitor helper: mark connected when Android Bluetooth SPP connects
    setNativeConnected(isConn, deviceName = 'Android Bluetooth') {
      this.connected = !!isConn;
      this.transport = isConn ? 'native' : 'none';
      this.peerName = isConn ? deviceName : '';
      if (isConn) {
        this._startPingLoop();
        this.sendPacket({ t: 'hello', role: this.role, name: deviceName });
      } else {
        this._stopPingLoop();
      }
      this._notifyStatus();
    },

    // Web Bluetooth GATT UART Connector (works on Chrome Android / Desktop with BLE UART)
    async connectWebBluetooth() {
      if (!navigator.bluetooth) {
        return { ok: false, msg: 'Trình duyệt này không hỗ trợ Web Bluetooth (hãy dùng Chrome trên Android/PC hoặc đóng gói Capacitor APK).' };
      }
      try {
        const device = await navigator.bluetooth.requestDevice({
          filters: [{ services: [BLE_NUS_SERVICE] }],
          optionalServices: [BLE_NUS_SERVICE]
        });
        this._bleDevice = device;
        device.addEventListener('gattserverdisconnected', () => this.disconnect());

        const server = await device.gatt.connect();
        const service = await server.getPrimaryService(BLE_NUS_SERVICE);
        this._bleTxChar = await service.getCharacteristic(BLE_NUS_TX_CHAR);
        const rxChar = await service.getCharacteristic(BLE_NUS_RX_CHAR);
        await rxChar.startNotifications();
        rxChar.addEventListener('characteristicvaluechanged', e => {
          this.feedRawChunk(e.target.value.buffer);
        });

        this.connected = true;
        this.transport = 'webble';
        this.peerName = device.name || 'BLE Tank Peer';
        this._startPingLoop();
        this.sendPacket({ t: 'hello', role: this.role, name: this.peerName });
        this._notifyStatus();
        return { ok: true, msg: `Đã kết nối BLE: ${this.peerName}` };
      } catch (err) {
        return { ok: false, msg: err && err.message ? err.message : 'Đã hủy kết nối Bluetooth.' };
      }
    },

    // Local 2-Tab BroadcastChannel Bridge (tests the exact framed Host<->Client BT protocol live!)
    connectTabBridge(roleChoice) {
      this.disconnect();
      if (typeof BroadcastChannel === 'undefined') {
        return { ok: false, msg: 'Trình duyệt không hỗ trợ BroadcastChannel.' };
      }
      if (roleChoice) this.role = roleChoice;
      this.transport = 'tab';
      this.connected = true;
      this.peerName = this.role === 'host' ? 'Chờ Tab Client...' : 'Đang tìm Tab Host...';
      this._tabChannel = new BroadcastChannel('cyber-tank-bt-v2');
      this._tabChannel.onmessage = e => {
        if (typeof e.data === 'string') this.feedRawChunk(e.data);
      };
      this._startPingLoop();
      this.sendPacket({ t: 'hello', role: this.role, name: this.role === 'host' ? 'Host Tab' : 'Client Tab' });
      this._notifyStatus();
      return { ok: true, msg: `Đã mở cầu nối 2 Tab (${this.role.toUpperCase()}). Mở thêm 1 tab nữa để đấu 1v1 trực tiếp!` };
    },

    // ================= ONLINE 1v1 ROOM CODE (WebRTC P2P via PeerJS) =================
    _loadPeerJS() {
      if (typeof global.Peer === 'function') return Promise.resolve();
      return new Promise((resolve, reject) => {
        const sc = document.createElement('script');
        sc.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
        sc.async = true;
        sc.onload = () => typeof global.Peer === 'function' ? resolve() : reject(new Error('PeerJS không tải được'));
        sc.onerror = () => reject(new Error('Không có mạng để tải kết nối Online WebRTC'));
        document.head.appendChild(sc);
      });
    },

    _genRoomCode() {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let code = '';
      for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
      return code;
    },

    _bindRtcConn(conn, peerLabel) {
      this._rtcConn = conn;
      conn.on('open', () => {
        this.connected = true;
        this.transport = 'webrtc';
        this.peerName = peerLabel;
        this._startPingLoop();
        this.sendPacket({ t: 'hello', role: this.role, name: this.role === 'host' ? `Host #${this.roomCode}` : `Client #${this.roomCode}` });
        this._notifyStatus();
      });
      conn.on('data', data => {
        if (typeof data === 'string') this.feedRawChunk(data);
      });
      conn.on('close', () => this.disconnect());
      conn.on('error', () => this.disconnect());
    },

    async hostOnlineRoom(onProgress) {
      this.disconnect();
      try {
        if (onProgress) onProgress('Đang khởi tạo kết nối Online...');
        await this._loadPeerJS();
      } catch (e) {
        return { ok: false, msg: e.message || 'Lỗi tải module Online.' };
      }

      const code = this._genRoomCode();
      const peerId = `tankarena-room-${code}`;
      this.role = 'host';
      this.roomCode = code;
      this.transport = 'webrtc';

      return new Promise(resolve => {
        const peer = new global.Peer(peerId);
        this._rtcPeer = peer;
        let settled = false;

        peer.on('open', () => {
          if (!settled) {
            settled = true;
            this._notifyStatus();
            resolve({ ok: true, code, msg: `Đã tạo phòng ${code}! Gửi mã này cho bạn bè để vào đấu 1v1.` });
          }
        });
        peer.on('connection', conn => {
          this._bindRtcConn(conn, `Đối thủ (${code})`);
        });
        peer.on('error', err => {
          const msg = err && err.type === 'unavailable-id'
            ? 'Mã phòng bị trùng, vui lòng bấm Tạo Phòng lại.'
            : 'Lỗi kết nối phòng Online (kiểm tra mạng).';
          if (!settled) { settled = true; this.disconnect(); resolve({ ok: false, msg }); }
        });
      });
    },

    async joinOnlineRoom(rawCode, onProgress) {
      const code = String(rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length < 3) return { ok: false, msg: 'Vui lòng nhập mã phòng hợp lệ (4 ký tự).' };

      this.disconnect();
      try {
        if (onProgress) onProgress(`Đang kết nối vào phòng ${code}...`);
        await this._loadPeerJS();
      } catch (e) {
        return { ok: false, msg: e.message || 'Lỗi tải module Online.' };
      }

      this.role = 'client';
      this.roomCode = code;
      this.transport = 'webrtc';

      return new Promise(resolve => {
        const peer = new global.Peer();
        this._rtcPeer = peer;
        let settled = false;
        const timeout = setTimeout(() => {
          if (!settled) {
            settled = true;
            this.disconnect();
            resolve({ ok: false, msg: `Không tìm thấy phòng ${code}. Hãy kiểm tra lại mã phòng!` });
          }
        }, 10000);

        peer.on('open', () => {
          const conn = peer.connect(`tankarena-room-${code}`, { reliable: true });
          this._bindRtcConn(conn, `Host (${code})`);
          conn.on('open', () => {
            if (!settled) {
              settled = true;
              clearTimeout(timeout);
              resolve({ ok: true, code, msg: `Đã vào phòng ${code}! Chờ Chủ phòng bấm VÀO TRẬN NGAY.` });
            }
          });
        });
        peer.on('error', () => {
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
            this.disconnect();
            resolve({ ok: false, msg: `Không thể kết nối vào phòng ${code}.` });
          }
        });
      });
    },

    disconnect() {
      this._stopPingLoop();
      if (global.AndroidTankBT && typeof global.AndroidTankBT.disconnect === 'function') {
        try { global.AndroidTankBT.disconnect(); } catch (_) {}
      }
      if (this._tabChannel) { try { this._tabChannel.close(); } catch (_) {} this._tabChannel = null; }
      if (this._rtcConn) { try { this._rtcConn.close(); } catch (_) {} this._rtcConn = null; }
      if (this._rtcPeer) { try { this._rtcPeer.destroy(); } catch (_) {} this._rtcPeer = null; }
      if (this._bleDevice && this._bleDevice.gatt && this._bleDevice.gatt.connected) {
        try { this._bleDevice.gatt.disconnect(); } catch (_) {}
      }
      this._bleDevice = null;
      this._bleTxChar = null;
      this.roomCode = '';
      this.connected = false;
      this.transport = 'none';
      this.peerName = '';
      this.rttMs = 0;
      this.latestSnapshot = null;
      this.prevSnapshot = null;
      this._rxBuffer = '';
      this._notifyStatus();
    },

    _startPingLoop() {
      this._stopPingLoop();
      this._pingTimer = setInterval(() => {
        if (this.connected) this.sendPacket({ t: 'ping', ts: performance.now() });
      }, 2000);
    },

    _stopPingLoop() {
      if (this._pingTimer !== null) { clearInterval(this._pingTimer); this._pingTimer = null; }
    }
  };

  global.TankNetBridge = TankNetBridge;
})(window);
