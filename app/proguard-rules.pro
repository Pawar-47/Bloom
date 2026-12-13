# Keep Bloombound entrypoints and model reflection safe under R8
-keep class com.bloombound.** { *; }

# Preserve source/line metadata for Google Play Console stack trace deobfuscation
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# Strip verbose and debug logs in release builds
-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int d(...);
}
