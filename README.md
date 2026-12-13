# Bloom

Bloombound — a 2D botanical grid-puzzle game for Android, written in Kotlin.

Connect living vines through wildflowers, close loops to clear them in blossom waves, and
spend dewdrops on the tricky beds. Everything is drawn with a custom `Canvas`/`Paint`
renderer: no game engine and no image-based UI kit.

- **Native Android**, single activity, portrait, offline
- **Custom 2D renderer** (`ui/BotanicalCanvasView.kt`, `board/BoardRenderer.kt`)
- **Procedural audio** through `AudioTrack` (`audio/SoundManager.kt`)
- **Local progression** in `SharedPreferences` (`progression/ProgressManager.kt`)
- **20 handcrafted levels** plus a procedural generator (`levels/`)

See [README_ANDROID.md](README_ANDROID.md) for the architecture and the signed
`.aab` release steps.

## Building

CI builds the app on every push to `main` and on every pull request
(`.github/workflows/android.yml`): it runs the unit tests, then builds the debug APK
and uploads it as the `bloom-debug-apk` artifact of the run.

Locally, open the folder in Android Studio and run the `app` configuration, or with
Gradle 8.7 on the command line:

```
gradle testDebugUnitTest
gradle assembleDebug
```

The APK lands in `app/build/outputs/apk/debug/`.

| Piece                  | Version |
| ---------------------- | ------- |
| Android Gradle plugin  | 8.5.2   |
| Gradle                 | 8.7     |
| Kotlin                 | 1.9.24  |
| JDK                    | 17      |
| Compile / target SDK   | 35      |
| Minimum SDK            | 24      |

## Web prototype

The `src/` folder, `index.html` and `package.json` hold the browser version the Android
game was ported from (React + Vite). It is not part of the Android build.
