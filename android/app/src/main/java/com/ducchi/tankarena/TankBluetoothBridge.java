package com.ducchi.tankarena;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothServerSocket;
import android.bluetooth.BluetoothSocket;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Native Android Bluetooth Classic SPP (RFCOMM) Host & Client Bridge
 * Exposed to WebView as window.AndroidTankBT
 */
public class TankBluetoothBridge {
    private static final String SERVICE_NAME = "ChienXaDoiKhangBT";
    private static final UUID APP_UUID = UUID.fromString("fa87c0d0-afac-11de-8a39-0800200c9a66");
    private static final int REQ_BT_PERMS = 4091;

    private final Activity activity;
    private final WebView webView;
    private final ExecutorService writeExecutor = Executors.newSingleThreadExecutor();

    private volatile BluetoothServerSocket serverSocket;
    private volatile BluetoothSocket activeSocket;
    private volatile OutputStream outStream;
    private volatile boolean running = false;

    public TankBluetoothBridge(Activity activity, WebView webView) {
        this.activity = activity;
        this.webView = webView;
    }

    private BluetoothAdapter getAdapter() {
        BluetoothManager bm = (BluetoothManager) activity.getSystemService(Context.BLUETOOTH_SERVICE);
        return bm != null ? bm.getAdapter() : BluetoothAdapter.getDefaultAdapter();
    }

    private boolean hasBtPermissions() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return ContextCompat.checkSelfPermission(activity, Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED
                && ContextCompat.checkSelfPermission(activity, Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED;
        }
        return true;
    }

    @JavascriptInterface
    public boolean isAvailable() {
        return getAdapter() != null;
    }

    @JavascriptInterface
    public void requestPermissions() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !hasBtPermissions()) {
            activity.runOnUiThread(() -> ActivityCompat.requestPermissions(
                activity,
                new String[] {
                    Manifest.permission.BLUETOOTH_CONNECT,
                    Manifest.permission.BLUETOOTH_SCAN,
                    Manifest.permission.BLUETOOTH_ADVERTISE
                },
                REQ_BT_PERMS
            ));
        }
    }

    @SuppressLint("MissingPermission")
    @JavascriptInterface
    public String getPairedDevices() {
        JSONArray arr = new JSONArray();
        try {
            BluetoothAdapter adapter = getAdapter();
            if (adapter == null || !adapter.isEnabled() || !hasBtPermissions()) return arr.toString();
            Set<BluetoothDevice> bonded = adapter.getBondedDevices();
            if (bonded != null) {
                for (BluetoothDevice d : bonded) {
                    JSONObject o = new JSONObject();
                    o.put("name", d.getName() != null ? d.getName() : "Bluetooth Device");
                    o.put("address", d.getAddress());
                    arr.put(o);
                }
            }
        } catch (Exception ignored) {}
        return arr.toString();
    }

    @SuppressLint("MissingPermission")
    @JavascriptInterface
    public String startHostServer() {
        BluetoothAdapter adapter = getAdapter();
        if (adapter == null) return "Thiết bị không có Bluetooth.";
        if (!adapter.isEnabled()) return "Vui lòng bật Bluetooth trong Cài đặt điện thoại trước.";
        if (!hasBtPermissions()) {
            requestPermissions();
            return "Vui lòng cấp quyền Bluetooth rồi bấm lại!";
        }

        disconnect();
        running = true;

        Thread acceptThread = new Thread(() -> {
            try {
                serverSocket = adapter.listenUsingRfcommWithServiceRecord(SERVICE_NAME, APP_UUID);
                BluetoothSocket socket = serverSocket.accept();
                if (socket != null) {
                    closeServerSocket();
                    String peer = socket.getRemoteDevice() != null && socket.getRemoteDevice().getName() != null
                        ? socket.getRemoteDevice().getName() : "Client Phone";
                    attachSocket(socket, peer);
                }
            } catch (IOException e) {
                if (running) notifyDisconnected();
            }
        }, "TankBT-Accept");
        acceptThread.setDaemon(true);
        acceptThread.start();
        return "Đang mở phòng Bluetooth Host... Hãy bảo máy đối thủ ghép đôi & chọn điện thoại này!";
    }

    @SuppressLint("MissingPermission")
    @JavascriptInterface
    public String connectToDevice(String address) {
        BluetoothAdapter adapter = getAdapter();
        if (adapter == null) return "Thiết bị không có Bluetooth.";
        if (!adapter.isEnabled()) return "Vui lòng bật Bluetooth trước.";
        if (!hasBtPermissions()) {
            requestPermissions();
            return "Vui lòng cấp quyền Bluetooth rồi bấm lại!";
        }

        disconnect();
        running = true;

        Thread connectThread = new Thread(() -> {
            try {
                BluetoothDevice device = adapter.getRemoteDevice(address);
                try { adapter.cancelDiscovery(); } catch (Exception ignored) {}
                BluetoothSocket socket = device.createRfcommSocketToServiceRecord(APP_UUID);
                socket.connect();
                String peer = device.getName() != null ? device.getName() : address;
                attachSocket(socket, peer);
            } catch (Exception e) {
                if (running) notifyDisconnected();
            }
        }, "TankBT-Connect");
        connectThread.setDaemon(true);
        connectThread.start();
        return "Đang kết nối Bluetooth tới " + address + "...";
    }

    private void attachSocket(BluetoothSocket socket, String peerName) throws IOException {
        activeSocket = socket;
        outStream = socket.getOutputStream();
        InputStream inStream = socket.getInputStream();

        String safeName = JSONObject.quote(peerName);
        evalJS("window.TankNetBridge && window.TankNetBridge.setNativeConnected(true, " + safeName + ");");

        byte[] buffer = new byte[2048];
        while (running && activeSocket != null) {
            int n = inStream.read(buffer);
            if (n <= 0) break;
            String b64 = Base64.encodeToString(buffer, 0, n, Base64.NO_WRAP);
            evalJS("window.TankNetBridge && window.TankNetBridge.receiveBase64Chunk('" + b64 + "');");
        }
        notifyDisconnected();
    }

    @JavascriptInterface
    public void send(String data) {
        if (!running || outStream == null || data == null) return;
        final byte[] bytes = data.getBytes(StandardCharsets.UTF_8);
        writeExecutor.execute(() -> {
            try {
                OutputStream os = outStream;
                if (os != null) {
                    os.write(bytes);
                    os.flush();
                }
            } catch (IOException e) {
                if (running) notifyDisconnected();
            }
        });
    }

    @JavascriptInterface
    public void disconnect() {
        running = false;
        closeServerSocket();
        try { if (outStream != null) outStream.close(); } catch (Exception ignored) {}
        outStream = null;
        try { if (activeSocket != null) activeSocket.close(); } catch (Exception ignored) {}
        activeSocket = null;
    }

    private void closeServerSocket() {
        try { if (serverSocket != null) serverSocket.close(); } catch (Exception ignored) {}
        serverSocket = null;
    }

    private void notifyDisconnected() {
        disconnect();
        evalJS("window.TankNetBridge && window.TankNetBridge.setNativeConnected(false, '');");
    }

    private void evalJS(String script) {
        activity.runOnUiThread(() -> {
            if (webView != null) webView.evaluateJavascript(script, null);
        });
    }
}
