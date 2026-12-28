package com.ducchi.tankarena;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import java.io.BufferedInputStream;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.json.JSONObject;

/**
 * Native Capacitor OTA Live Updater (GitHub Pages / Static HTTPS / LAN)
 * - Downloads bundle.zip into internal storage (works 100% offline after update)
 * - Switches Capacitor server base path via bridge.setServerBasePath()
 * - Automatic crash-safe rollback if a bad bundle fails to confirm boot
 */
public class TankOTAUpdater {
    private static final String PREFS = "tank_ota_prefs";
    private static final String KEY_ACTIVE_DIR = "active_dir";
    private static final String KEY_ACTIVE_BUILD = "active_build";
    private static final String KEY_ACTIVE_VERSION = "active_version";
    private static final String KEY_APK_VERSION_CODE = "apk_version_code";
    private static final String KEY_BOOT_PENDING = "boot_pending";
    private static final String KEY_CUSTOM_URL = "custom_manifest_url";

    private final Activity activity;
    private final Bridge bridge;
    private final WebView webView;
    private final SharedPreferences prefs;
    private volatile boolean busy = false;

    public TankOTAUpdater(Activity activity, Bridge bridge, WebView webView) {
        this.activity = activity;
        this.bridge = bridge;
        this.webView = webView;
        this.prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private int getApkVersionCode() {
        try {
            PackageInfo pi = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0);
            return (int) (android.os.Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode);
        } catch (Exception e) {
            return 1;
        }
    }

    /**
     * Called on MainActivity.onCreate() to load latest verified OTA bundle from local storage.
     * Automatically rolls back to built-in APK assets if previous OTA boot crashed or a newer APK was installed.
     */
    public void applyActiveBundleOnBoot() {
        int currentApkCode = getApkVersionCode();
        int savedApkCode = prefs.getInt(KEY_APK_VERSION_CODE, -1);

        // If user installed a newer APK, clear stale OTA bundle so built-in APK assets take precedence
        if (savedApkCode != -1 && currentApkCode > savedApkCode) {
            clearActiveBundlePrefs();
            return;
        }

        String activeDir = prefs.getString(KEY_ACTIVE_DIR, null);
        if (activeDir == null || activeDir.isEmpty()) return;

        // Crash-safe rollback: if last OTA boot never called confirmBootSuccess(), roll back!
        if (prefs.getBoolean(KEY_BOOT_PENDING, false)) {
            clearActiveBundlePrefs();
            return;
        }

        File dir = new File(activeDir);
        File indexFile = new File(dir, "index.html");
        if (dir.isDirectory() && indexFile.isFile()) {
            prefs.edit().putBoolean(KEY_BOOT_PENDING, true).apply();
            bridge.setServerBasePath(dir.getAbsolutePath());
        } else {
            clearActiveBundlePrefs();
        }
    }

    @JavascriptInterface
    public void confirmBootSuccess() {
        if (prefs.getBoolean(KEY_BOOT_PENDING, false)) {
            prefs.edit().putBoolean(KEY_BOOT_PENDING, false).apply();
        }
    }

    @JavascriptInterface
    public String getStatusJson() {
        JSONObject o = new JSONObject();
        try {
            String activeDir = prefs.getString(KEY_ACTIVE_DIR, "");
            o.put("isOtaActive", activeDir != null && !activeDir.isEmpty() && new File(activeDir, "index.html").isFile());
            o.put("activeBuild", prefs.getInt(KEY_ACTIVE_BUILD, 0));
            o.put("activeVersion", prefs.getString(KEY_ACTIVE_VERSION, ""));
            o.put("apkVersionCode", getApkVersionCode());
            o.put("customUrl", prefs.getString(KEY_CUSTOM_URL, ""));
        } catch (Exception ignored) {}
        return o.toString();
    }

    @JavascriptInterface
    public void setCustomManifestUrl(String url) {
        prefs.edit().putString(KEY_CUSTOM_URL, url != null ? url.trim() : "").apply();
    }

    @JavascriptInterface
    public void resetToBuiltin() {
        clearActiveBundlePrefs();
        deleteRecursive(new File(activity.getFilesDir(), "ota_bundles"));
        activity.runOnUiThread(() -> bridge.setServerAssetPath("public"));
    }

    @JavascriptInterface
    public void checkAndUpdate(String manifestUrl, int currentBuild, boolean silent) {
        if (busy || manifestUrl == null || manifestUrl.trim().isEmpty()) return;
        busy = true;

        Thread worker = new Thread(() -> {
            try {
                String cleanUrl = manifestUrl.trim();
                String sep = cleanUrl.contains("?") ? "&" : "?";
                String jsonStr = httpGetString(cleanUrl + sep + "t=" + System.currentTimeMillis());
                JSONObject remote = new JSONObject(jsonStr);

                int remoteBuild = remote.optInt("build", 0);
                String remoteVersion = remote.optString("version", "1.0.0");
                String bundleUrl = remote.optString("bundleUrl", "");
                String notes = remote.optString("notes", "");
                int minApk = remote.optInt("minApkVersion", 1);
                String apkUrl = remote.optString("apkUrl", "");

                if (minApk > getApkVersionCode() && !apkUrl.isEmpty()) {
                    notifyJS("apk_required", remoteVersion, notes, apkUrl);
                    return;
                }

                int effectiveLocalBuild = Math.max(currentBuild, prefs.getInt(KEY_ACTIVE_BUILD, 0));
                if (remoteBuild <= effectiveLocalBuild || bundleUrl.isEmpty()) {
                    if (!silent) notifyJS("uptodate", remoteVersion, "Bạn đang dùng bản mới nhất!", "");
                    return;
                }

                // Resolve relative bundleUrl against manifestUrl
                String resolvedBundleUrl = bundleUrl.startsWith("http")
                    ? bundleUrl
                    : new URL(new URL(cleanUrl), bundleUrl).toString();

                notifyJS("downloading", remoteVersion, notes, "");

                File otaRoot = new File(activity.getFilesDir(), "ota_bundles");
                File stagingDir = new File(otaRoot, "staging_" + remoteBuild);
                File targetDir = new File(otaRoot, "b" + remoteBuild);
                File zipFile = new File(activity.getCacheDir(), "ota_update_" + remoteBuild + ".zip");

                deleteRecursive(stagingDir);
                stagingDir.mkdirs();

                httpDownloadFile(resolvedBundleUrl + (resolvedBundleUrl.contains("?") ? "&" : "?") + "t=" + System.currentTimeMillis(), zipFile);
                unzipSafe(zipFile, stagingDir);
                zipFile.delete();

                File checkIndex = new File(stagingDir, "index.html");
                if (!checkIndex.isFile()) {
                    deleteRecursive(stagingDir);
                    notifyJS("error", remoteVersion, "Gói cập nhật thiếu index.html", "");
                    return;
                }

                deleteRecursive(targetDir);
                if (!stagingDir.renameTo(targetDir)) {
                    deleteRecursive(stagingDir);
                    notifyJS("error", remoteVersion, "Không thể lưu gói cập nhật", "");
                    return;
                }

                // Cleanup old bundle folders to save phone storage
                File[] children = otaRoot.listFiles();
                if (children != null) {
                    for (File child : children) {
                        if (!child.getName().equals(targetDir.getName())) {
                            deleteRecursive(child);
                        }
                    }
                }

                prefs.edit()
                    .putString(KEY_ACTIVE_DIR, targetDir.getAbsolutePath())
                    .putInt(KEY_ACTIVE_BUILD, remoteBuild)
                    .putString(KEY_ACTIVE_VERSION, remoteVersion)
                    .putInt(KEY_APK_VERSION_CODE, getApkVersionCode())
                    .putBoolean(KEY_BOOT_PENDING, true)
                    .apply();

                notifyJS("ready", remoteVersion, notes, "");

                // Wait briefly so user sees the success toast, then hot-swap WebView base path!
                Thread.sleep(900);
                activity.runOnUiThread(() -> bridge.setServerBasePath(targetDir.getAbsolutePath()));

            } catch (Exception e) {
                if (!silent) {
                    notifyJS("error", "", "Không thể kiểm tra cập nhật (kiểm tra mạng hoặc link OTA).", "");
                }
            } finally {
                busy = false;
            }
        }, "TankOTA-Worker");
        worker.setDaemon(true);
        worker.start();
    }

    private String httpGetString(String urlStr) throws IOException {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setConnectTimeout(5000);
        conn.setReadTimeout(6000);
        conn.setRequestProperty("Cache-Control", "no-cache");
        int code = conn.getResponseCode();
        if (code < 200 || code >= 300) throw new IOException("HTTP " + code);
        try (BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = br.readLine()) != null) sb.append(line);
            return sb.toString();
        } finally {
            conn.disconnect();
        }
    }

    private void httpDownloadFile(String urlStr, File dest) throws IOException {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setConnectTimeout(6000);
        conn.setReadTimeout(15000);
        int code = conn.getResponseCode();
        if (code < 200 || code >= 300) throw new IOException("HTTP " + code);
        try (InputStream in = new BufferedInputStream(conn.getInputStream());
             FileOutputStream out = new FileOutputStream(dest)) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
        } finally {
            conn.disconnect();
        }
    }

    private void unzipSafe(File zipFile, File targetDir) throws IOException {
        String canonicalDest = targetDir.getCanonicalPath() + File.separator;
        try (ZipInputStream zis = new ZipInputStream(new BufferedInputStream(new FileInputStream(zipFile)))) {
            ZipEntry entry;
            byte[] buf = new byte[8192];
            while ((entry = zis.getNextEntry()) != null) {
                String normalizedName = entry.getName().replace('\\', '/');
                File outFile = new File(targetDir, normalizedName);
                String canonicalOut = outFile.getCanonicalPath();
                if (!canonicalOut.startsWith(canonicalDest)) {
                    throw new IOException("Blocked unsafe zip entry: " + normalizedName);
                }
                if (entry.isDirectory() || normalizedName.endsWith("/")) {
                    outFile.mkdirs();
                } else {
                    File parent = outFile.getParentFile();
                    if (parent != null) parent.mkdirs();
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        int len;
                        while ((len = zis.read(buf)) != -1) fos.write(buf, 0, len);
                    }
                }
                zis.closeEntry();
            }
        }
    }

    private void clearActiveBundlePrefs() {
        prefs.edit()
            .remove(KEY_ACTIVE_DIR)
            .remove(KEY_ACTIVE_BUILD)
            .remove(KEY_ACTIVE_VERSION)
            .putBoolean(KEY_BOOT_PENDING, false)
            .apply();
    }

    private void deleteRecursive(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] kids = f.listFiles();
            if (kids != null) for (File k : kids) deleteRecursive(k);
        }
        f.delete();
    }

    private void notifyJS(String state, String version, String msg, String extraUrl) {
        String js = "window.TankOTA && window.TankOTA._onNativeStatus("
            + JSONObject.quote(state) + ","
            + JSONObject.quote(version) + ","
            + JSONObject.quote(msg) + ","
            + JSONObject.quote(extraUrl) + ");";
        activity.runOnUiThread(() -> {
            if (webView != null) webView.evaluateJavascript(js, null);
        });
    }
}
