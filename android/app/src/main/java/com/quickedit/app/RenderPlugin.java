package com.quickedit.app;

import android.graphics.Color;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import androidx.media3.common.Effect;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.effect.Brightness;
import androidx.media3.effect.Contrast;
import androidx.media3.transformer.Effects;
import androidx.media3.effect.OverlayEffect;
import androidx.media3.effect.Presentation;
import androidx.media3.effect.RgbAdjustment;
import androidx.media3.effect.RgbFilter;
import androidx.media3.transformer.Composition;
import androidx.media3.transformer.DefaultEncoderFactory;
import androidx.media3.transformer.EditedMediaItem;
import androidx.media3.transformer.EditedMediaItemSequence;
import androidx.media3.transformer.ExportException;
import androidx.media3.transformer.ExportResult;
import androidx.media3.transformer.ProgressHolder;
import androidx.media3.transformer.Transformer;
import androidx.media3.transformer.VideoEncoderSettings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import org.json.JSONObject;

@CapacitorPlugin(name = "QuickEditRender")
public class RenderPlugin extends Plugin {

  private static final int OUT_W = 1080;
  private static final int OUT_H = 1920;

  private Transformer transformer;
  private Handler handler;
  private Runnable ticker;
  private boolean running;
  private int lastPercent = -1;

  private static int color(String hex, int fallback) {
    if (hex == null || hex.isEmpty()) return fallback;
    try {
      return Color.parseColor(hex);
    } catch (Throwable t) {
      return fallback;
    }
  }

  private static float f(JSONObject o, String k, float d) {
    double v = o.optDouble(k, d);
    return Double.isNaN(v) ? d : (float) v;
  }

  private static boolean b(JSONObject o, String k, boolean d) {
    return o.optBoolean(k, d);
  }

  private static String s(JSONObject o, String k, String d) {
    String v = o.optString(k, d);
    return v == null || v.isEmpty() ? d : v;
  }

  private static float lerp(float from, float to, float t) {
    float k = Math.max(0f, Math.min(1f, t));
    return from + (to - from) * k;
  }

  private List<Effect> colorEffects(String filter, float strength) {
    float t = Math.max(0f, Math.min(1f, strength / 100f));
    List<Effect> out = new ArrayList<>();
    if (filter == null) return out;
    switch (filter) {
      case "bw":
        if (t > 0.02f) out.add(RgbFilter.createGrayscaleFilter());
        break;
      case "warm":
        out.add(
          new RgbAdjustment.Builder()
            .setRedScale(lerp(1f, 1.16f, t))
            .setGreenScale(lerp(1f, 1.02f, t))
            .setBlueScale(lerp(1f, 0.86f, t))
            .build()
        );
        break;
      case "cold":
        out.add(
          new RgbAdjustment.Builder()
            .setRedScale(lerp(1f, 0.88f, t))
            .setGreenScale(lerp(1f, 0.99f, t))
            .setBlueScale(lerp(1f, 1.16f, t))
            .build()
        );
        break;
      case "contrast":
        out.add(new Contrast(0.22f * t));
        break;
      case "dark":
        out.add(new Brightness(-0.22f * t));
        out.add(new Contrast(0.08f * t));
        break;
      case "grain":
        out.add(new Contrast(0.16f * t));
        out.add(new Brightness(-0.04f * t));
        break;
      case "vhs":
        out.add(
          new RgbAdjustment.Builder()
            .setRedScale(lerp(1f, 1.1f, t))
            .setGreenScale(lerp(1f, 1.02f, t))
            .setBlueScale(lerp(1f, 1.06f, t))
            .build()
        );
        out.add(new Contrast(0.26f * t));
        break;
      case "vignette":
        out.add(new Brightness(-0.12f * t));
        out.add(new Contrast(0.14f * t));
        break;
      default:
        break;
    }
    return out;
  }

  @PluginMethod
  public void render(final PluginCall call) {
    if (running) {
      call.reject("Рендер уже идёт");
      return;
    }
    final JSArray clips = call.getArray("clips");
    final String audioPath = call.getString("audioPath");
    final String outPathArg = call.getString("outputPath");
    if (clips == null || clips.length() == 0) {
      call.reject("Нет клипов для рендера");
      return;
    }
    if (audioPath == null || audioPath.isEmpty()) {
      call.reject("Не найден аудиофайл");
      return;
    }
    final double audioStartMs = call.getDouble("audioStartMs", 0.0);
    final double totalMs = call.getDouble("durationMs", 0.0);
    final String filter = call.getString("filter", "none");
    final double strength = call.getDouble("filterStrength", 100.0);
    final double bitrate = call.getDouble("bitrate", 8000000.0);
    final JSArray textEvents = call.getArray("textEvents");

    getActivity()
      .runOnUiThread(
        () -> {
          try {
            startRender(call, clips, audioPath, outPathArg, audioStartMs, totalMs, filter, (float) strength, (int) bitrate, textEvents);
          } catch (Throwable t) {
            running = false;
            call.reject("Не удалось запустить рендер: " + t.getMessage(), t instanceof Exception ? (Exception) t : new Exception(t));
          }
        }
      );
  }

  private void startRender(
    final PluginCall call,
    JSArray clips,
    String audioPath,
    String outPathArg,
    double audioStartMs,
    double totalMs,
    String filter,
    float strength,
    int bitrate,
    JSArray textEvents
  ) throws Exception {
    List<Effect> grade = colorEffects(filter, strength);
    List<EditedMediaItem> videoItems = new ArrayList<>();

    for (int i = 0; i < clips.length(); i++) {
      JSONObject c = clips.getJSONObject(i);
      String path = c.optString("path", "");
      if (path.startsWith("file://")) path = path.substring(7);
      File file = new File(path);
      if (!file.exists()) throw new Exception("Файл не найден: " + path);
      long startMs = Math.max(0L, (long) c.optDouble("startMs", 0.0));
      long endMs = (long) c.optDouble("endMs", 0.0);

      MediaItem.Builder mb = new MediaItem.Builder().setUri(Uri.fromFile(file));
      if (endMs > startMs) {
        mb.setClippingConfiguration(
          new MediaItem.ClippingConfiguration.Builder()
            .setStartPositionMs(startMs)
            .setEndPositionMs(endMs)
            .build()
        );
      }
      MediaItem mediaItem = mb.build();

      List<Effect> itemEffects = new ArrayList<>();
      itemEffects.add(Presentation.createForWidthAndHeight(OUT_W, OUT_H, Presentation.LAYOUT_SCALE_TO_FIT_WITH_CROP));
      itemEffects.addAll(grade);
      Effects effects = new Effects(Collections.<androidx.media3.common.audio.AudioProcessor>emptyList(), itemEffects);

      videoItems.add(new EditedMediaItem.Builder(mediaItem).setRemoveAudio(true).setEffects(effects).build());
    }

    String ap = audioPath.startsWith("file://") ? audioPath.substring(7) : audioPath;
    File audioFile = new File(ap);
    if (!audioFile.exists()) throw new Exception("Аудио не найдено: " + ap);

    MediaItem.Builder ab = new MediaItem.Builder().setUri(Uri.fromFile(audioFile));
    if (totalMs > 0) {
      ab.setClippingConfiguration(
        new MediaItem.ClippingConfiguration.Builder()
          .setStartPositionMs(Math.max(0L, (long) audioStartMs))
          .setEndPositionMs(Math.max(0L, (long) audioStartMs + (long) totalMs))
          .build()
      );
    }
    EditedMediaItem audioItem = new EditedMediaItem.Builder(ab.build()).setRemoveVideo(true).build();

    EditedMediaItemSequence audioSeq = new EditedMediaItemSequence.Builder(Collections.singletonList(audioItem)).build();
    EditedMediaItemSequence videoSeq = new EditedMediaItemSequence.Builder(videoItems).build();

    List<Effect> compEffects = new ArrayList<>();
    if (textEvents != null && textEvents.length() > 0) {
      List<TextOverlay.Event> events = new ArrayList<>();
      for (int i = 0; i < textEvents.length(); i++) {
        JSONObject o = textEvents.getJSONObject(i);
        TextOverlay.Event e = new TextOverlay.Event();
        e.t0 = (long) o.optDouble("t0", 0.0);
        e.t1 = (long) o.optDouble("t1", 0.0);
        e.text = o.optString("text", "");
        if (e.t1 <= e.t0 || e.text.isEmpty()) continue;
        e.x = f(o, "x", TextOverlay.BASE_W / 2f);
        e.y = f(o, "y", TextOverlay.BASE_H / 2f);
        e.size = f(o, "size", 92f);
        e.font = s(o, "font", "Unbounded Bold");
        e.color = color(o.optString("color", "#FFFFFF"), Color.WHITE);
        e.alpha = f(o, "alpha", 1f);
        e.anim = s(o, "anim", "fade");
        e.animMs = f(o, "animMs", 280f);
        e.fadeIn = f(o, "fadeIn", 280f);
        e.fadeOut = f(o, "fadeOut", 160f);
        e.outline = b(o, "outline", false);
        e.outlineW = f(o, "outlineW", 3f);
        e.outlineColor = color(o.optString("outlineColor", "#000000"), Color.BLACK);
        e.shadow = b(o, "shadow", false);
        e.shadowX = f(o, "shadowX", 2f);
        e.shadowY = f(o, "shadowY", 2f);
        e.shadowBlur = f(o, "shadowBlur", 0f);
        e.shadowColor = color(o.optString("shadowColor", "#000000"), Color.BLACK);
        e.shadowAlpha = f(o, "shadowAlpha", 0.6f);
        e.glow = b(o, "glow", false);
        e.glowRadius = f(o, "glowRadius", 20f);
        e.glowColor = color(o.optString("glowColor", "#8B5CF6"), 0xFF8B5CF6);
        e.glowAlpha = f(o, "glowAlpha", 0.6f);
        e.maxWidth = f(o, "maxWidth", TextOverlay.BASE_W * 0.84f);
        events.add(e);
      }
      if (!events.isEmpty()) {
        compEffects.add(
          new OverlayEffect(Collections.singletonList(new TextOverlay(getContext().getAssets(), events)))
        );
      }
    }

    Composition composition = new Composition.Builder(audioSeq, videoSeq)
      .setEffects(new Effects(Collections.<androidx.media3.common.audio.AudioProcessor>emptyList(), compEffects))
      .setTransmuxAudio(false)
      .setTransmuxVideo(false)
      .build();

    File outDir = new File(getContext().getCacheDir(), "export");
    if (!outDir.exists()) outDir.mkdirs();
    String outPath = outPathArg != null && !outPathArg.isEmpty()
      ? outPathArg
      : new File(outDir, "QE_" + System.currentTimeMillis() + ".mp4").getAbsolutePath();
    if (outPath.startsWith("file://")) outPath = outPath.substring(7);
    final String outPathFinal = outPath;
    File outFile = new File(outPath);
    if (outFile.exists()) outFile.delete();

    DefaultEncoderFactory encoderFactory = new DefaultEncoderFactory.Builder(getContext())
      .setRequestedVideoEncoderSettings(
        new VideoEncoderSettings.Builder().setBitrate(bitrate).setiFrameIntervalSeconds(2f).build()
      )
      .build();

    handler = new Handler(Looper.getMainLooper());
    running = true;
    lastPercent = -1;

    transformer = new Transformer.Builder(getContext())
      .setVideoMimeType(MimeTypes.VIDEO_H264)
      .setAudioMimeType(MimeTypes.AUDIO_AAC)
      .setEncoderFactory(encoderFactory)
      .addListener(
        new Transformer.Listener() {
          @Override
          public void onCompleted(Composition c, ExportResult result) {
            stopTicker();
            running = false;
            transformer = null;
            notifyListeners("renderProgress", new JSObject().put("percent", 100).put("done", true));
            JSObject ret = new JSObject();
            ret.put("path", outPathFinal);
            ret.put("durationMs", (double) result.approximateDurationMs);
            call.resolve(ret);
          }

          @Override
          public void onError(Composition c, ExportResult result, ExportException error) {
            stopTicker();
            running = false;
            transformer = null;
            String msg = error.getMessage() == null ? "Ошибка рендера" : error.getMessage();
            call.reject("Ошибка рендера: " + msg);
          }
        }
      )
      .build();

    notifyListeners("renderProgress", new JSObject().put("percent", 0).put("done", false));
    transformer.start(composition, outPath);

    ticker = new Runnable() {
      final ProgressHolder holder = new ProgressHolder();

      @Override
      public void run() {
        if (!running || transformer == null) return;
        try {
          int state = transformer.getProgress(holder);
          if (state == Transformer.PROGRESS_STATE_AVAILABLE && holder.progress > lastPercent) {
            lastPercent = holder.progress;
            notifyListeners("renderProgress", new JSObject().put("percent", holder.progress).put("done", false));
          }
        } catch (Throwable ignored) {}
        if (running) handler.postDelayed(this, 250);
      }
    };
    handler.postDelayed(ticker, 250);
  }

  private void stopTicker() {
    if (handler != null && ticker != null) handler.removeCallbacks(ticker);
    ticker = null;
  }

  @PluginMethod
  public void cancel(PluginCall call) {
    getActivity()
      .runOnUiThread(
        () -> {
          stopTicker();
          running = false;
          if (transformer != null) {
            transformer.cancel();
            transformer = null;
          }
          call.resolve();
        }
      );
  }

  @PluginMethod
  public void isRendering(PluginCall call) {
    call.resolve(new JSObject().put("value", running));
  }
}
