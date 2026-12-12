package com.quickedit.app;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.PermissionState;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

@CapacitorPlugin(
  name = "QuickEditGallery",
  permissions = { @Permission(alias = "storage", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE }) }
)
public class GalleryPlugin extends Plugin {

  private static String safeName(String name) {
    if (name == null || name.trim().isEmpty()) {
      return "QE_" + new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(new Date()) + ".mp4";
    }
    String n = name.trim();
    if (!n.toLowerCase(Locale.US).endsWith(".mp4")) n = n + ".mp4";
    return n.replaceAll("[\\\\/:*?\"<>|]", "_");
  }

  @PluginMethod
  public void save(PluginCall call) {
    if (Build.VERSION.SDK_INT < 29 && getPermissionState("storage") != PermissionState.GRANTED) {
      requestPermissionForAlias("storage", call, "storagePermCallback");
      return;
    }
    doSave(call);
  }

  @PermissionCallback
  private void storagePermCallback(PluginCall call) {
    if (getPermissionState("storage") == PermissionState.GRANTED) {
      doSave(call);
    } else {
      call.reject("Нет разрешения на запись в галерею");
    }
  }

  private void doSave(PluginCall call) {
    String path = call.getString("path");
    if (path == null) {
      call.reject("Не передан путь к файлу");
      return;
    }
    if (path.startsWith("file://")) path = path.substring(7);
    File src = new File(path);
    if (!src.exists() || src.length() == 0) {
      call.reject("Файл не найден: " + path);
      return;
    }
    String name = safeName(call.getString("name"));
    Context ctx = getContext();
    try {
      if (Build.VERSION.SDK_INT >= 29) {
        ContentResolver resolver = ctx.getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.Video.Media.DISPLAY_NAME, name);
        values.put(MediaStore.Video.Media.MIME_TYPE, "video/mp4");
        values.put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/QE");
        values.put(MediaStore.Video.Media.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values);
        if (uri == null) {
          call.reject("Не удалось создать запись в галерее");
          return;
        }
        try (OutputStream os = resolver.openOutputStream(uri)) {
          if (os == null) throw new Exception("Нет доступа к потоку");
          copy(src, os);
        }
        ContentValues done = new ContentValues();
        done.put(MediaStore.Video.Media.IS_PENDING, 0);
        resolver.update(uri, done, null, null);
        call.resolve(new JSObject().put("uri", uri.toString()).put("path", "Movies/QE/" + name));
      } else {
        File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MOVIES), "QE");
        if (!dir.exists()) dir.mkdirs();
        File out = new File(dir, name);
        try (FileOutputStream fos = new FileOutputStream(out)) {
          copy(src, fos);
        }
        MediaScannerConnection.scanFile(ctx, new String[] { out.getAbsolutePath() }, new String[] { "video/mp4" }, null);
        call.resolve(new JSObject().put("uri", Uri.fromFile(out).toString()).put("path", out.getAbsolutePath()));
      }
    } catch (Throwable t) {
      call.reject("Не удалось сохранить видео: " + t.getMessage(), t instanceof Exception ? (Exception) t : new Exception(t));
    }
  }

  private static void copy(File src, OutputStream os) throws Exception {
    try (FileInputStream in = new FileInputStream(src)) {
      byte[] buf = new byte[256 * 1024];
      int n;
      while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
      os.flush();
    }
  }
}
