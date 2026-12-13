# Bloombound — Native Android Studio Project

Bloombound is a 2D botanical grid-puzzle game built in **Kotlin** for Android using a custom `Canvas`/`Paint` 2D renderer, offline `SharedPreferences` progression, procedural `AudioTrack` sound synthesis, tactile haptic feedback, and 20 handcrafted validated levels.

## Opening & Building in Android Studio

1. Open **Android Studio** (Ladybug / Koala or newer).
2. Choose **File → Open...** and select the root directory containing `settings.gradle.kts` and `app/`.
3. Allow Gradle sync to download Android Gradle Plugin `8.5.2` and Kotlin `1.9.24` (requires JDK 17).
4. Run unit tests (`BloomboundEngineTest`) via **Run → Run 'BloomboundEngineTest'** or `./gradlew testDebugUnitTest`.
5. Connect an Android smartphone (API 24+) or start a portrait Android Emulator and click **Run 'app'** (or run `./gradlew assembleDebug`).

## Google Play Store Release Build (`.aab`)

The release configuration targets **API 35 (`targetSdk = 35`)** with R8 minification, resource shrinking, Android 12+ backup/extraction rules, edge-to-edge system bar insets, and Material You monochrome adaptive icons.

1. Generate an upload keystore using Android Studio (**Build → Generate Signed App Bundle / APK...**) or `keytool`.
2. Copy `keystore.properties.example` to `keystore.properties` in the repository root and fill in your keystore path, alias, and passwords (`keystore.properties` and `*.jks` are gitignored).
3. Build the signed Android App Bundle:
   ```bash
   ./gradlew bundleRelease
   ```
   The release `.aab` will be written to `app/build/outputs/bundle/release/app-release.aab`, ready to upload to Google Play Console.

## Architecture Overview

- `MainActivity.kt` — Portrait single-activity host managing edge-to-edge `WindowInsetsCompat`, screen transitions, dialogs, audio, and lifecycle.
- `board/` — `GridPoint`, `Cell`, `BoardModel`, and `BoardRenderer` (directional golden-hour Canvas renderer).
- `drawing/` — `PolygonGeometry` (ray-casting point-in-polygon), `VinePath`, `LoopValidator`, and `VineInputHandler`.
- `entities/` — `Flower` (`BUD`, `BLOOMING`, `BLOOMED`, optional Harmony `requiredGroupSize`), `Dewdrop` (`vineBonus`), and `Obstacle` (`ROCK`).
- `game/` — `GameState`, `GameRules`, `GameSession`, and `GameController`.
- `levels/` — `LevelData`, `LevelValidator`, and `LevelRepository` (20 handcrafted levels).
- `ui/` — `BotanicalCanvasView` (with `HapticFeedbackConstants`), `MainMenuView`, `LevelSelectionView`, `GameplayView`, `HowToPlayDialog`, `PauseDialog`, `SettingsDialog`, and `ResultDialog`.
- `audio/SoundManager.kt` — Procedural PCM synthesis for all gameplay SFX and optional garden ambience.
- `progression/ProgressManager.kt` — Local `SharedPreferences` storage for unlocked levels, star ratings, audio toggles, and haptics.
