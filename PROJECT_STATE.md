# PROJECT_STATE.md — QE Android (телефонная сборка из архива QuickEditing_Portable.rar)

Статус: 2026-12-12, контейнер `localhost` (aarch64), сборка в `/root/quickedit`.

## Что сделано

### 1. Фронтенд (Vite+React+TS, dist собран — `npm run build` exit 0)
- `index.html` — lang=ru, viewport-fit=cover, theme #0B0713, title «QE — быстрый монтаж».
- `src/styles.css` — тёмная графит+фиолет тема (токены из `index-BDsIPWO7.css`), 8 `@font-face`
  (public/fonts/*.ttf), layout: топбар 44px / превью 58% (9:16 stage 1080×1920, scale) /
  таймлайн (ruler с блоками сегментов + beat-ticks + playhead) / таббар (Медиа/Текст/Экспорт,
  min-height 46px) / нижняя шторка 62vh с grabber и safe-area.
- `src/types.ts` — контракты: MediaFile/Clip/Word/Cue/TextSettings(camelCase zt)/EditSettings(Bt
  + beatStep+snapToBeats)/Segment/BeatData/RenderTextEvent(точный JSON-контракт RenderPlugin),
  BASE_W/H, SAFE_MARGIN=86, MAX_W=908, TEXT_DEFAULTS (zt verbatim), EDIT_DEFAULTS (Bt + 2/true),
  FONTS (8 объектов id/label), FONT_FILES (8, включая Russo One/Yeseva One), ANIMATIONS,
  FILTERS (9 рус. меток), PALETTE (16), SLOTS (4 поз.), applyFilterCss.
- `src/lib/native.ts` — три плагина (QuickEditPicker/QuickEditRender/QuickEditGallery),
  isNative(), toWebUrl (https?|content|data|blob как есть, иначе convertFileSrc).
- `src/lib/beats.ts` — main-thread AudioContext decodeAudioData, RMS-энергия per hop 256,
  BPM 70–190 step 0.25 с темповым приором, фаза + локальный рефайн, strong = ≥72-й перцентиль,
  gridFromBpm.
- `src/lib/planner.ts` — buildBoundaries (snap 1/30, MIN_SEG 0.34, дедуп), usable (excludeBadChunks:
  durationMs≥min(dur*1000,700) и fps≥20), planSegments (без повтора prevId, sourceStart в
  [0, clipDur−D]), totalDuration.
- `src/lib/text.ts` — buildWords (последовательный курсор по длительности, shift = syncOffsetMs
  − syncLeadMs, min 0.06 с, beatSnap ≤ beatSnapMs/1000, clamp end к duration),
  buildCues (wordsPerCue 1|2, слоты center/chessboard/random, auto-fit только уменьшает size,
  x в [SAFE_MARGIN+w/2, BASE_W−SAFE_MARGIN−w/2], y не трогается), toRenderEvents
  (fadeIn=max(40,animationMs), fadeOut=120, shadowAlpha/glowAlpha из процентов).
- `src/store.ts` — zustand: track/clips/lyrics/beats/settings/edit/segments/phase/progress/
  status/error/resultPath/savedPath/sheet/bpmDraft/offsetDraft + действия pickVideos/pickTrack/
  removeClip/replan/analyze/applyGrid/render/saveToGallery/reset (render: listener через
  addListener, 250 мс тик уже в плагине).
- `src/App.tsx` + `components/*` (PreviewStage — одно muted video, re-seek при дрейфе >0.28 с,
  cue-anims none/pop/slide/typewriter/flash/fade_previous, фильтр CSS) / Timeline / Sheet /
  panels (MediaPanel, TextPanel — все ползунки и свитчи из zt, ExportPanel — шаги 1–3,
  прогресс, «Скачать в галерею», отмена рендера).

### 2. Нативный слой (Java, компилируется — BUILD SUCCESSFUL, EXIT=0)
- `TextOverlay.java` — CanvasOverlay(true), 1080×1920 пространство, TYPEFACES из assets/fonts,
  onDraw: CLEAR → scale → tMs → skip outside [t0,t1] → 7 анимаций + outline/shadow/glow halo.
- `RenderPlugin.java` — QuickEditRender: clips→MediaItem+ClippingConfiguration(1080×1920,
  LAYOUT_SCALE_TO_FIT_WITH_CROP=1, grade из filter), audio clipped + setRemoveVideo(true);
  sequences через Builder; textEvents→OverlayEffect(Collections.singletonList(new TextOverlay));
  Composition.setTransmuxAudio/Video(false); DefaultEncoderFactory + VideoEncoderSettings
  (bitrate 8M, iFrameInterval 2s); Transformer.Listener → resolve {path,durationMs:
  result.approximateDurationMs} + notifyListeners renderProgress 100; тикер 250 мс из
  ProgressHolder.progress; cancel/isRendering.
- `MediaPickerPlugin.java` — QuickEditPicker: ACTION_OPEN_DOCUMENT + EXTRA_ALLOW_MULTIPLE,
  importUri → cacheDir/picked/<32hex><ext> + MediaMetadataRetriever (durationMs/width/height/fps/
  thumb base64 360px q70).
- `GalleryPlugin.java` — QuickEditGallery: MediaStore Video RELATIVE_PATH=Movies/QE IS_PENDING
  (API≥29), иначе DIRECTORY_MOVIES/QE + scanFile; WRITE_EXTERNAL_STORAGE только API<29.
- `MainActivity.java` — BridgeActivity + registerPlugin до super.onCreate (3 плагина),
  EdgeToEdge.enable.
- `AndroidManifest.xml` — portrait, INTERNET, READ_MEDIA_VIDEO/AUDIO/IMAGES,
  READ/WRITE_EXTERNAL_STORAGE (maxSdk 32/28), uses-feature camera false + glEsVersion.
- `android/variables.gradle` — 26/36/36 + media3Version 1.11.1; `app/build.gradle` — 5 media3
  impl, packaging excludes, compileOptions 21; `gradle.properties` — no-daemon/workers 2/1536m.

### 3. Сборка
- `dist/` собран (index-cLmB7OF3.js 260.9kB, index-foYBi2Kd.css 11.2kB).
- `npx cap copy android` — assets/public + fonts обновлены.
- `:app:compileDebugJavaWithJavac` — BUILD SUCCESSFUL (после фиксов: reject(Throwable)→Exception,
  TextOverlay→OverlayEffect, durationUs→approximateDurationMs, outPath→final outPathFinal).
- `:app:assembleDebug` — запущен в фоне (job bash-568008a3c2204300, лог /tmp/gradle-package1.log).

## Осталось
1. Дождаться assembleDebug, проверить EXIT= и наличие
   `android/app/build/outputs/apk/debug/app-debug.apk`.
2. Скопировать APK в /storage/emulated/0/Download/QuickEdit/ (mkdir -p), chmod 644.
3. Ручной тест-план (пользователь ставит тапом): 2–3 видео + MP3 → текст → Анализ битов →
   Создать видео → прогресс → файл в Movies/QE.
4. Финализировать goal (update_goal complete) после подтверждения APK на устройстве.

## Решения/заметки
- Java, не Kotlin (без kotlin plugin). Media3 API только Java-friendly, @UnstableApi — lint.
- Нет FFmpeg: ffmpeg-kit 404 на Maven Central → Media3 Transformer (trim/crop/concat/text overlay).
- AudioContext только main-thread; Web Workers без Web Audio — осознанный выбор.
- Прогресс Transformer: getProgress возвращает @ProgressState; процент = ProgressHolder.progress.
- coordinate touch не используется — только семантика/preview; нативные плагины через Capacitor.
- APK без adb: доставка через Download/QuickEdit + тап (телефон realme RMX3630, SDK 34,
  storage_free 81 ГБ — места хватает).
