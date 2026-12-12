package com.quickedit.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

  @Override
  protected void onCreate(Bundle savedInstanceState) {
    registerPlugin(MediaPickerPlugin.class);
    registerPlugin(RenderPlugin.class);
    registerPlugin(GalleryPlugin.class);
    super.onCreate(savedInstanceState);
    EdgeToEdge.enable(this);
  }
}
