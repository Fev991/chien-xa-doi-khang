(function (global) {
  'use strict';

  const DEFAULT_CONFIG = {
    version: '1.1.0',
    build: 2,
    manifestUrl: 'https://fev991.github.io/chien-xa-doi-khang/ota/version.json'
  };
  const LS_URL_KEY = 'tank_ota_custom_url';

  const TankOTA = {
    config: Object.assign({}, DEFAULT_CONFIG),
    nativeInfo: null,
    _toastTimer: null,

    hasNative() {
      return !!(global.AndroidTankOTA && typeof global.AndroidTankOTA.checkAndUpdate === 'function');
    },

    getManifestUrl() {
      try {
        const custom = localStorage.getItem(LS_URL_KEY);
        if (custom && custom.trim()) return custom.trim();
      } catch (_) {}
      if (this.nativeInfo && this.nativeInfo.customUrl) return this.nativeInfo.customUrl;
      return this.config.manifestUrl;
    },

    setManifestUrl(url) {
      const clean = (url || '').trim();
      try {
        if (clean) localStorage.setItem(LS_URL_KEY, clean);
        else localStorage.removeItem(LS_URL_KEY);
      } catch (_) {}
      if (this.hasNative() && typeof global.AndroidTankOTA.setCustomManifestUrl === 'function') {
        global.AndroidTankOTA.setCustomManifestUrl(clean);
      }
    },

    showToast(msg, sticky = false) {
      const el = document.getElementById('ota-toast');
      if (!el) return;
      if (this._toastTimer) clearTimeout(this._toastTimer);
      el.textContent = msg;
      el.classList.remove('hidden');
      if (!sticky) {
        this._toastTimer = setTimeout(() => el.classList.add('hidden'), 3600);
      }
    },

    setStatusLine(html) {
      const el = document.getElementById('ota-status-line');
      if (el) el.innerHTML = html;
    },

    async init() {
      // 1. Confirm healthy boot to Android native rollback guard
      if (this.hasNative()) {
        try {
          global.AndroidTankOTA.confirmBootSuccess();
          this.nativeInfo = JSON.parse(global.AndroidTankOTA.getStatusJson() || '{}');
        } catch (_) {}
      }

      // 2. Load bundled ota-config.json
      try {
        const res = await fetch('./ota-config.json?t=' + Date.now(), { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          Object.assign(this.config, data);
        }
      } catch (_) {}

      this.syncUI();
      this.wireUI();

      // 3. Silent background auto-update check 1.5s after app opens (like Facebook!)
      this._lastAutoCheckAt = Date.now();
      setTimeout(() => this.checkForUpdates(true), 1500);

      // 4. Also auto-check silently when user returns to app from background (every 5 min)
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && Date.now() - this._lastAutoCheckAt > 300000) {
          this._lastAutoCheckAt = Date.now();
          this.checkForUpdates(true);
        }
      });
    },

    syncUI() {
      const verEl = document.getElementById('ota-version-badge');
      const urlInput = document.getElementById('ota-url-input');
      const resetBtn = document.getElementById('btn-ota-reset');
      const srcTag = this.nativeInfo && this.nativeInfo.isOtaActive ? 'OTA Live' : (this.hasNative() ? 'APK Gốc' : 'Web');
      const curVer = (this.nativeInfo && this.nativeInfo.activeVersion) ? this.nativeInfo.activeVersion : this.config.version;
      const curBuild = Math.max(this.config.build, (this.nativeInfo && this.nativeInfo.activeBuild) || 0);

      if (verEl) verEl.textContent = `v${curVer} · Build #${curBuild} (${srcTag})`;
      if (urlInput && !urlInput.value) urlInput.value = this.getManifestUrl();
      if (resetBtn) resetBtn.style.display = (this.nativeInfo && this.nativeInfo.isOtaActive) ? 'inline-block' : 'none';
    },

    wireUI() {
      const btnCheck = document.getElementById('btn-ota-check');
      const btnReset = document.getElementById('btn-ota-reset');
      const btnAdv = document.getElementById('btn-ota-adv');
      const advBox = document.getElementById('ota-adv-box');
      const urlInput = document.getElementById('ota-url-input');

      if (btnAdv && advBox) {
        btnAdv.addEventListener('click', () => {
          advBox.style.display = advBox.style.display === 'none' ? 'block' : 'none';
        });
      }

      if (urlInput) {
        urlInput.addEventListener('change', () => {
          this.setManifestUrl(urlInput.value);
          this.setStatusLine('<b>OTA:</b> Đã lưu địa chỉ máy chủ cập nhật.');
        });
      }
      if (btnCheck) {
        btnCheck.addEventListener('click', () => {
          if (urlInput) this.setManifestUrl(urlInput.value);
          this.checkForUpdates(false);
        });
      }
      if (btnReset) {
        btnReset.addEventListener('click', () => {
          if (this.hasNative()) {
            this.showToast('↩️ Đang khôi phục bản gốc APK...', true);
            global.AndroidTankOTA.resetToBuiltin();
          }
        });
      }
    },

    async checkForUpdates(silent = false) {
      const url = this.getManifestUrl();
      if (!url) return;

      if (!silent) this.setStatusLine('<b>OTA:</b> Đang kiểm tra bản cập nhật mới...');

      // Inside Android APK: delegate to Native TankOTAUpdater (downloads & extracts bundle.zip offline!)
      if (this.hasNative()) {
        global.AndroidTankOTA.checkAndUpdate(url, Number(this.config.build) || 1, !!silent);
        return;
      }

      // On Web browser: check version.json and reload page if newer build exists
      try {
        const sep = url.includes('?') ? '&' : '?';
        const res = await fetch(`${url}${sep}t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const remote = await res.json();
        if ((remote.build || 0) > (this.config.build || 1)) {
          this.showToast(`🚀 Có bản mới v${remote.version}! Đang tải lại...`, true);
          setTimeout(() => location.reload(), 900);
        } else if (!silent) {
          this.setStatusLine(`<b>OTA:</b> Đang dùng bản mới nhất (v${this.config.version} · Build #${this.config.build}).`);
        }
      } catch (_) {
        if (!silent) {
          this.setStatusLine('<b>OTA:</b> Chưa kết nối được link GitHub Pages (hãy đẩy code lên GitHub & bật GitHub Pages trước).');
        }
      }
    },

    // Callback invoked from TankOTAUpdater.java
    _onNativeStatus(state, version, msg, extraUrl) {
      if (state === 'downloading') {
        this.showToast(`⬇️ Đang tự động cập nhật lên v${version}...`, true);
        this.setStatusLine(`<b>OTA:</b> Đang tải bản cập nhật <b>v${version}</b>${msg ? ' — ' + msg : ''}...`);
      } else if (state === 'ready') {
        this.showToast(`✅ Đã cập nhật v${version}! Đang áp dụng...`, true);
        this.setStatusLine(`<b>OTA:</b> Đã cài xong <b>v${version}</b>! Đang khởi động lại game...`);
      } else if (state === 'uptodate') {
        this.setStatusLine(`<b>OTA:</b> ${msg || 'Đã ở phiên bản mới nhất!'} (v${version || this.config.version})`);
      } else if (state === 'apk_required') {
        this.showToast(`📦 Có bản APK mới v${version}! Mở Cài Đặt để tải.`, false);
        this.setStatusLine(`<b>OTA:</b> Bản v${version} cần cập nhật APK mới: <a href="${extraUrl}" target="_blank" style="color:#38bdf8;">Tải APK mới</a>`);
      } else if (state === 'error') {
        this.setStatusLine(`<b>OTA:</b> ${msg || 'Lỗi kiểm tra cập nhật.'}`);
      }
    }
  };

  global.TankOTA = TankOTA;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => TankOTA.init());
  } else {
    TankOTA.init();
  }
})(window);
