# QE — быстрый монтаж (Android, офлайн)

Портативная версия «быстрого монтажа» для телефона: вертикальное видео 1080×1920,
нарезка клипов по битам, текст по словам на таймлайне, рендер одним MP4 и сохранение
в галерею. Всё работает на устройстве, без ПК, без Python/Whisper/Demucs.

## Стек

- UI: Vite + React 19 + TypeScript, Capacitor 9 (WebView).
- Нативный рендер: AndroidX Media3 Transformer 1.11.1 (H.264 + AAC, MP4).
- Выбор медиа: собственный SAF-плагин (копии в кэш приложения, метаданные + превью).
- Галерея: MediaStore (`Movies/QE`, API ≥29) / `MediaScannerConnection` (API <29).
- Анализ битов: Web Audio `decodeAudioData` на главном потоке (без ffmpeg.wasm).

## Сборка APK — в облаке через GitHub Actions (рекомендуется)

Локально на телефоне APK не собирается (на aarch64-контейнере aapt2 из SDK x86_64,
а arm64-версии Google не публикует). Поэтому сборка — в GitHub Actions, APK качается
как Artifact. Сборка бесплатная, ~10–20 минут.

### 1. Инициализировать Git-репозиторий

```bash
cd /root/quickedit            # папка проекта (у вас — любая)
git init
git add -A
git commit -m "QE: phone video editor (Capacitor + Media3)"
git branch -M main
```

### 2. Связать с GitHub

- На github.com → «+» справа сверху → **New repository** → имя например `qe-android`,
  видимость **Public** (для Actions достаточно), НЕ галочку «Add a README».
- GitHub покажет две команды — выполните их (у вас уже есть история):

```bash
git remote add origin https://github.com/<ВАШ_ЛОГИН>/qe-android.git
git push -u origin main
```

Если GitHub просит авторизацию — создайте **PAT** (Settings → Developer settings →
Personal access tokens → repo) и используйте его как пароль, либо настройте SSH-ключ.

### 3. Запустить сборку

Само ничего делать не нужно: workflow запускается автоматически при **пуше в `main`**
(шаг 2 уже триггерит его). Повторный запуск вручную:
вкладка **Actions** → «Build QE APK» → **Run workflow** → ветка `main` → Run workflow.

### 4. Скачать готовый APK

1. Откройте репозиторий на github.com → вкладка **Actions** (вверху, рядом с Code/Issues).
2. Слева выберите workflow **«Build QE APK»** → кликните верхний запуск (зелёная галочка).
3. Прокрутите страницу запуска **вниз** до раздела **Artifacts**.
4. Нажмите **`qe-app-debug`** (или название артефакта) → APK скачается на устройство.
   Это `app-debug.apk`: установка тапом (при запросе разрешить установку из неизвестных
   источников).

### Что делает workflow (build.yml)

- Ubuntu-машина, Node 22 → `npm ci` → `npm run build` → `npx cap copy android`.
- JDK 17 (Temurin) + Android SDK (platform android-36, build-tools 36.0.0) через
  `setup-android`.
- `./gradlew :app:assembleDebug --no-daemon` внутри `android/`.
- `actions/upload-artifact` отдаёт `android/app/build/outputs/apk/debug/app-debug.apk`.

Подсказка: `android/local.properties` и `*.apk` не попадают в git (gitignore).

## Как пользоваться (в приложении)

1. Вкладка «Медиа»: «Выбрать аудио» → один MP3/WAV; «Добавить видео» → 2–3 ролика.
2. Вкладка «Экспорт»: «Анализ битов» → маркеры на таймлайне, BPM в шапке.
   Если ритм поплыл — впишите BPM и старт вручную, «Применить сетку вручную».
3. Вкладка «Текст»: вставьте текст песни, выберите шрифт/цвет/анимацию/фильтр.
4. «Создать видео» → прогресс в процентах → путь к файлу.
5. «Скачать в галерею» → файл появится в `Movies/QE`.

## Известные ограничения

- Превью в WebView — черновое: одно видео за раз, без точной покадровой синхронизации;
  финальную синхронность даёт нативный рендер Media3.
- Прогресс рендера — из `ProgressHolder.progress` (0–100), опрос каждые 250 мс.
- Выделения вокала и распознавания речи нет — текст вводится вручную.
- Сегменты 0.53–1.03 с; качество движка ≈ `veryfast`/crf 20. Оборудование Media3 ≈ реалтайм.
- Нативные плагины: `QuickEditPicker` (медиа), `QuickEditRender` (рендер), `QuickEditGallery` (сохранение).
- Имена методов JS ↔ Java должны совпадать: `render/cancel/isRendering`, `pickVideos/pickAudio`,
  `save`; событие `renderProgress {percent, done}`.

## Шрифты

8 TTF из архива лежат в `public/fonts/` и `android/app/src/main/assets/fonts/`,
имена соответствуют `FONT_FILES` (тип `name→file`, например `Russo One→RussoOne-Regular.ttf`).
