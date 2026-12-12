package com.quickedit.app;

import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.graphics.BlurMaskFilter;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.Typeface;
import androidx.media3.effect.CanvasOverlay;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Draws the karaoke-style lyric cues on top of the rendered video.
 * Coordinates come from the JS side in a fixed 1080x1920 space (Premiere-style
 * canvas) so the preview in the WebView and the native render always agree.
 */
public class TextOverlay extends CanvasOverlay {

  public static final float BASE_W = 1080f;
  public static final float BASE_H = 1920f;

  public static class Event {
    public long t0;
    public long t1;
    public String text = "";
    public float x = BASE_W / 2f;
    public float y = BASE_H / 2f;
    public float size = 92f;
    public String font = "Unbounded Bold";
    public int color = Color.WHITE;
    public float alpha = 1f;
    public String anim = "fade";
    public float animMs = 280f;
    public float fadeIn = 280f;
    public float fadeOut = 160f;
    public boolean outline = false;
    public float outlineW = 3f;
    public int outlineColor = Color.BLACK;
    public boolean shadow = false;
    public float shadowX = 2f;
    public float shadowY = 2f;
    public float shadowBlur = 0f;
    public int shadowColor = Color.BLACK;
    public float shadowAlpha = 0.6f;
    public boolean glow = false;
    public float glowRadius = 20f;
    public int glowColor = 0xFF8B5CF6;
    public float glowAlpha = 0.6f;
    public float maxWidth = 908f;
  }

  private static final Map<String, Typeface> TYPEFACES = new ConcurrentHashMap<>();
  private static final Map<String, String> FONT_FILES = new java.util.HashMap<>();
  static {
    FONT_FILES.put("Unbounded Bold", "Unbounded-Bold.ttf");
    FONT_FILES.put("Inter Black", "Inter-Black.ttf");
    FONT_FILES.put("Montserrat ExtraBold", "Montserrat-ExtraBold.ttf");
    FONT_FILES.put("Oswald SemiBold", "Oswald-SemiBold.ttf");
    FONT_FILES.put("Rubik Bold", "Rubik-Bold.ttf");
    FONT_FILES.put("Russo One", "RussoOne-Regular.ttf");
    FONT_FILES.put("Caveat Bold", "Caveat-Bold.ttf");
    FONT_FILES.put("Yeseva One", "YesevaOne-Regular.ttf");
  }

  private final AssetManager assets;
  private final List<Event> events;
  private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Paint hairline = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Paint halo = new Paint(Paint.ANTI_ALIAS_FLAG);
  private final Paint.FontMetrics metrics = new Paint.FontMetrics();

  public TextOverlay(AssetManager assets, List<Event> events) {
    super(true);
    this.assets = assets;
    this.events = events == null ? new ArrayList<Event>() : events;
    fill.setStyle(Paint.Style.FILL);
    fill.setTextAlign(Paint.Align.CENTER);
    hairline.setStyle(Paint.Style.STROKE);
    hairline.setTextAlign(Paint.Align.CENTER);
    halo.setStyle(Paint.Style.FILL);
    halo.setTextAlign(Paint.Align.CENTER);
  }

  private Typeface typeface(String name) {
    String key = name == null ? "Unbounded Bold" : name;
    Typeface cached = TYPEFACES.get(key);
    if (cached != null) return cached;
    String mapped = FONT_FILES.get(key);
    String file = mapped == null ? "Unbounded-Bold.ttf" : mapped;
    Typeface tf;
    try {
      tf = Typeface.createFromAsset(assets, "fonts/" + file);
    } catch (Throwable t) {
      try {
        tf = Typeface.createFromAsset(assets, "fonts/Unbounded-Bold.ttf");
      } catch (Throwable t2) {
        tf = Typeface.create("sans-serif", Typeface.BOLD);
      }
    }
    TYPEFACES.put(key, tf);
    return tf;
  }

  private static float clamp01(float v) {
    return v < 0f ? 0f : (v > 1f ? 1f : v);
  }

  private static float easeOut(float v) {
    float p = 1f - clamp01(v);
    return 1f - p * p * p;
  }

  @Override
  public void onDraw(Canvas canvas, long presentationTimeUs) {
    canvas.drawColor(Color.TRANSPARENT, PorterDuff.Mode.CLEAR);
    float sx = canvas.getWidth() / BASE_W;
    float sy = canvas.getHeight() / BASE_H;
    canvas.save();
    canvas.scale(sx, sy);
    double tMs = presentationTimeUs / 1000.0;
    for (int i = 0; i < events.size(); i++) {
      Event e = events.get(i);
      if (tMs < e.t0 || tMs > e.t1) continue;
      drawEvent(canvas, e, tMs);
    }
    canvas.restore();
  }

  private void drawEvent(Canvas canvas, Event e, double tMs) {
    float life = (float) (tMs - e.t0);
    float remain = (float) (e.t1 - tMs);
    float fadeIn = Math.max(1f, e.fadeIn);
    float fadeOut = Math.max(1f, e.fadeOut);
    float inA = clamp01(life / fadeIn);
    float outA = clamp01(remain / fadeOut);
    float alpha = Math.min(inA, outA) * clamp01(e.alpha);
    float scale = 1f;
    float dy = 0f;
    String anim = e.anim == null ? "fade" : e.anim;
    int reveal = -1;

    if ("none".equals(anim)) {
      alpha = inA > 0f ? clamp01(e.alpha) : 0f;
      alpha *= outA;
    } else if ("pop".equals(anim)) {
      float p = easeOut(Math.min(1f, life / Math.max(60f, e.animMs)));
      scale = 0.72f + 0.28f * p;
      alpha = Math.min(clamp01(life / Math.min(fadeIn, 120f)), outA) * clamp01(e.alpha);
    } else if ("slide".equals(anim)) {
      float p = easeOut(Math.min(1f, life / Math.max(80f, e.animMs)));
      dy = (1f - p) * e.size * 0.85f;
    } else if ("typewriter".equals(anim)) {
      int len = e.text == null ? 0 : e.text.length();
      reveal = (int) Math.ceil(len * clamp01(life / Math.max(120f, e.animMs)));
      alpha = outA * clamp01(e.alpha);
    } else if ("flash".equals(anim)) {
      float pulse = 0.72f + 0.28f * (float) Math.abs(Math.cos(life / 42.0));
      alpha = Math.min(clamp01(life / 50f), outA) * pulse * clamp01(e.alpha);
    } else if ("fade_previous".equals(anim)) {
      alpha = Math.min(inA, clamp01(remain / Math.max(fadeOut, e.animMs))) * clamp01(e.alpha);
    }

    if (alpha <= 0.002f) return;

    Typeface tf = typeface(e.font);
    String text = e.text == null ? "" : e.text;
    if (reveal >= 0) {
      if (reveal <= 0) return;
      if (reveal < text.length()) text = text.substring(0, reveal);
    }

    float size = e.size;
    fill.setTypeface(tf);
    fill.setTextSize(size);
    String[] lines = text.split("\n", -1);
    float widest = 0f;
    for (String line : lines) widest = Math.max(widest, fill.measureText(line));
    float maxW = e.maxWidth > 0f ? e.maxWidth : BASE_W * 0.84f;
    if (widest > maxW && widest > 1f) {
      size = size * (maxW / widest);
      fill.setTextSize(size);
    }

    fill.setColor(e.color);
    int a = (int) (alpha * 255f);
    fill.setAlpha(a);
    fill.setShadowLayer(0f, 0f, 0f, Color.TRANSPARENT);

    if (e.shadow) {
      int sa = (int) (alpha * clamp01(e.shadowAlpha) * 255f);
      fill.setShadowLayer(Math.max(0.3f, e.shadowBlur), e.shadowX, e.shadowY, (sa << 24) | (e.shadowColor & 0x00FFFFFF));
    }

    hairline.setTypeface(tf);
    hairline.setTextSize(size);
    hairline.setStrokeWidth(Math.max(0.6f, e.outlineW * 2f));
    hairline.setColor(((int) (alpha * 255f) << 24) | (e.outlineColor & 0x00FFFFFF));

    halo.setTypeface(tf);
    halo.setTextSize(size);
    if (e.glow || e.outline) {
      halo.setMaskFilter(null);
    }
    if (e.glow) {
      int ga = (int) (alpha * clamp01(e.glowAlpha) * 255f);
      halo.setColor((ga << 24) | (e.glowColor & 0x00FFFFFF));
      halo.setMaskFilter(new BlurMaskFilter(Math.max(1f, e.glowRadius * 0.6f), BlurMaskFilter.Blur.NORMAL));
    }

    float lineH = size * 1.16f;
    float totalH = lineH * lines.length;
    float top = e.y - totalH / 2f;

    canvas.save();
    if (scale != 1f) canvas.scale(scale, scale, e.x, e.y);
    if (dy != 0f) canvas.translate(0f, dy);

    for (int i = 0; i < lines.length; i++) {
      String line = lines[i];
      if (line.isEmpty()) continue;
      fill.getFontMetrics(metrics);
      float centerY = top + lineH * (i + 0.5f);
      float baseline = centerY - (metrics.ascent + metrics.descent) / 2f;
      if (e.glow) canvas.drawText(line, e.x, baseline, halo);
      if (e.outline && e.outlineW > 0f) canvas.drawText(line, e.x, baseline, hairline);
      canvas.drawText(line, e.x, baseline, fill);
    }
    canvas.restore();
  }
}
