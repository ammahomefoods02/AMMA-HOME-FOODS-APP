package com.ammahomepickles.app;

import android.Manifest;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NotificationBridge")
public class NotificationBridgePlugin extends Plugin {

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                intent.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(Uri.parse("package:" + getContext().getPackageName()));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("Unable to open Android notification settings.", error);
        }
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("Unable to open app settings.", error);
        }
    }


    @PluginMethod
    public void shareApp(PluginCall call) {
        String title = call.getString("title", "Amma Home Foods");
        String text = call.getString("text", "Discover Amma Home Foods.");
        String url = call.getString("url", "https://www.ammahomepickles.in");
        try {
            Intent sendIntent = new Intent(Intent.ACTION_SEND);
            sendIntent.setType("text/plain");
            sendIntent.putExtra(Intent.EXTRA_SUBJECT, title);
            sendIntent.putExtra(Intent.EXTRA_TEXT, text + "\\n" + url);
            Intent chooser = Intent.createChooser(sendIntent, "Share Amma Home Foods");
            getActivity().startActivity(chooser);
            call.resolve();
        } catch (Exception error) {
            call.reject("Unable to open Android share menu.", error);
        }
    }

    @PluginMethod
    public void showNotification(PluginCall call) {
        String title = call.getString("title", "Amma Home Foods");
        String body = call.getString("body", "You have a new update.");
        String channelId = call.getString("channelId", "order_updates");
        String route = call.getString("route", "/notifications");

        if (Build.VERSION.SDK_INT >= 33 &&
            getContext().checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            call.reject("Android notification permission is not granted.");
            return;
        }

        try {
            Intent tapIntent = new Intent(getContext(), MainActivity.class);
            tapIntent.setAction(Intent.ACTION_VIEW);
            tapIntent.setData(Uri.parse("ammahomefoods://open" + (route.startsWith("/") ? route : "/home")));
            tapIntent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

            int requestCode = (int) (System.currentTimeMillis() & 0x7fffffff);
            PendingIntent pendingIntent = PendingIntent.getActivity(
                getContext(),
                requestCode,
                tapIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            NotificationCompat.Builder builder = new NotificationCompat.Builder(getContext(), channelId)
                .setSmallIcon(R.drawable.ic_stat_amma_home_foods)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setPriority((channelId.equals("order_updates") || channelId.equals("marketing_updates_v2"))
                    ? NotificationCompat.PRIORITY_HIGH
                    : NotificationCompat.PRIORITY_DEFAULT)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent);

            NotificationManagerCompat.from(getContext()).notify(requestCode, builder.build());
            JSObject result = new JSObject();
            result.put("shown", true);
            call.resolve(result);
        } catch (SecurityException error) {
            call.reject("Android did not allow this notification to be displayed.", error);
        } catch (Exception error) {
            call.reject("Unable to display the notification.", error);
        }
    }
}
