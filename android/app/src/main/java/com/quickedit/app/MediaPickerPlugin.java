package com.quickedit.app;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.provider.OpenableColumns;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.UUID;

@CapacitorPlugin(name = "QuickEditPicker")
public class MediaPickerPlugin extends Plugin {

  @PluginMethod
  public void pickVideos(PluginCall call) {
    open(call, "video/*", "onPickedMedia");
  }

  @PluginMethod
  public void pickAudio(PluginCall call) {
    open(call, "audio/*", "onPickedMedia");
  }

  private void open(PluginCall call, String mime, String callback) {
    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
    intent.addCategory(Intent.CATEGORY_OPENABLE);
    intent.setType(mime);
    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
    startActivityForResult(call, intent, callback);
  }

  @ActivityCallback
  private void onPickedMedia(PluginCall call, ActivityResult result) {
    if (call == null) return;
    if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
      call.reject("Выбор отменён");
      return;
    }
    Intent data = result.getData();
    java.util.List<Uri> uris = new java.util.ArrayList<>();
    if (data.getClipData() != null) {
      int count = data.getClipData().getItemCount();
      for (int i = 0; i < count; i++) uris.add(data.getClipData().getItemAt(i).getUri());
    } else if (data.getData() != null) {
      uris.add(data.getData());
    }
    if (uris.isEmpty()) {
      call.reject("Файлы не выбраны");
      return;
    }
    JSArray files = new JSArray();
    for (Uri uri : uris) {
      try {
        JSObject item = importUri(uri);
        if (item != null) files.put(item);
      } catch (Throwable t) {
        // skip broken entries, keep the rest
      }
    }
    if (files.length() == 0) {
      call.reject("Не удалось прочитать выбранные файлы");
      return;
    }
    call.resolve(new JSObject().put("files", files));
  }

  private String displayName(Uri uri) {
    String name = null;
    try (Cursor c = getContext().getContentResolver().query(uri, null, null, null, null)) {
      if (c != null && c.moveToFirst()) {
        int idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
        if (idx >= 0) name = c.getString(idx);
      }
    } catch (Throwable ignored) {}
    if (name == null || name.isEmpty()) name = "media_" + System.currentTimeMillis();
    return name;
  }

  private JSObject importUri(Uri uri) throws Exception {
    ContentResolver resolver = getContext().getContentResolver();
    String name = displayName(uri);
    String ext = "";
    int dot = name.lastIndexOf('.');
    if (dot > 0) ext = name.substring(dot);
    File dir = new File(getContext().getCacheDir(), "picked");
    if (!dir.exists()) dir.mkdirs();
    File out = new File(dir, UUID.randomUUID().toString().replace("-", "") + ext);
    try (InputStream in = resolver.openInputStream(uri)) {
      if (in == null) return null;
      try (OutputStream os = new FileOutputStream(out)) {
        byte[] buf = new byte[64 * 1024];
        int n;
        while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
      }
    }
    long size = out.length();
    if (size <= 0) return null;

    JSObject item = new JSObject();
    item.put("path", out.getAbsolutePath());
    item.put("uri", out.toURI().toString());
    item.put("name", name);
    item.put("size", size);
    item.put("type", resolver.getType(uri));

    MediaMetadataRetriever mmr = new MediaMetadataRetriever();
    try {
      mmr.setDataSource(out.getAbsolutePath());
      String dur = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
      String w = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH);
      String h = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT);
      String rot = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION);
      String fps = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_CAPTURE_FRAMERATE);
      item.put("durationMs", dur == null ? 0 : Long.parseLong(dur));
      int width = w == null ? 0 : Integer.parseInt(w);
      int height = h == null ? 0 : Integer.parseInt(h);
      int rotation = rot == null ? 0 : Integer.parseInt(rot);
      if ((rotation == 90 || rotation == 270) && width > 0 && height > 0) {
        int tmp = width;
        width = height;
        height = tmp;
      }
      item.put("width", width);
      item.put("height", height);
      try {
        item.put("fps", fps == null ? 0 : Float.parseFloat(fps));
      } catch (Throwable ignored) {
        item.put("fps", 0);
      }
      if (width > 0 && height > 0) {
        Bitmap frame = mmr.getFrameAtTime(0);
        if (frame != null) item.put("thumb", toBase64(frame));
      }
    } catch (Throwable ignored) {
      if (!item.has("durationMs")) item.put("durationMs", 0);
    } finally {
      try {
        mmr.release();
      } catch (Throwable ignored) {}
    }
    return item;
  }

  private String toBase64(Bitmap bitmap) {
    Bitmap scaled = bitmap;
    int target = 360;
    int w = bitmap.getWidth();
    int h = bitmap.getHeight();
    if (w > target) {
      float k = (float) target / (float) w;
      scaled = Bitmap.createScaledBitmap(bitmap, target, Math.max(1, Math.round(h * k)), true);
    }
    ByteArrayOutputStream bos = new ByteArrayOutputStream();
    scaled.compress(Bitmap.CompressFormat.JPEG, 70, bos);
    String b64 = android.util.Base64.encodeToString(bos.toByteArray(), android.util.Base64.NO_WRAP);
    if (scaled != bitmap) scaled.recycle();
    return b64;
  }
}
