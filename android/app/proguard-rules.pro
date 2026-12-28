# Keep Capacitor & Native WebView JavaScript Interfaces intact under R8 minification!
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

-keepclassmembers class com.ducchi.tankarena.TankBluetoothBridge {
    @android.webkit.JavascriptInterface <methods>;
    public *;
}

-keepclassmembers class com.ducchi.tankarena.TankOTAUpdater {
    @android.webkit.JavascriptInterface <methods>;
    public *;
}

-keep class com.ducchi.tankarena.** { *; }
-keep class com.getcapacitor.** { *; }
-dontwarn com.getcapacitor.**
