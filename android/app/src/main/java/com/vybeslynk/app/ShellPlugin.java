package com.vybeslynk.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.view.View;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.IOException;

/** What the stock plugins cannot do: open a cached file (calendar apps accept "open", not "share") and colour the system bar strips. */
@CapacitorPlugin(name = "Shell")
public class ShellPlugin extends Plugin {

    /** Android 15+ draws the app edge to edge and ignores status bar colours: what shows behind the bars is the window. */
    @PluginMethod
    public void paint(PluginCall call) {
        String color = call.getString("color");
        if (color == null || !color.matches("#[0-9a-fA-F]{6}")) {
            call.reject("invalid");
            return;
        }
        getActivity().runOnUiThread(() -> {
            int c = Color.parseColor(color);
            getActivity().getWindow().getDecorView().setBackgroundColor(c);
            ((View) getBridge().getWebView().getParent()).setBackgroundColor(c);
            call.resolve();
        });
    }

    @PluginMethod
    public void open(PluginCall call) {
        String uri = call.getString("uri");
        String type = call.getString("type");
        if (uri == null || type == null) {
            call.reject("invalid");
            return;
        }
        try {
            File file = new File(String.valueOf(Uri.parse(uri).getPath()));
            String cache = getContext().getCacheDir().getCanonicalPath() + File.separator;
            if (!file.getCanonicalPath().startsWith(cache)) {
                call.reject("invalid");
                return;
            }
            Uri content = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent view = new Intent(Intent.ACTION_VIEW).setDataAndType(content, type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(view);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("no_app");
        } catch (IOException | IllegalArgumentException e) {
            call.reject("invalid");
        }
    }
}
