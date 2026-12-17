package com.ammahomepickles.app;

import android.app.Activity;
import android.media.AudioManager;
import android.media.MediaPlayer;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.razorpay.Checkout;
import com.razorpay.PaymentData;

import org.json.JSONObject;

@CapacitorPlugin(name = "RazorpayNative")
public class RazorpayNativePlugin extends Plugin {
    private PluginCall pendingCall;
    private String pendingOrderId;

    @PluginMethod
    public void playSuccessSound(PluginCall call) {
        File audioFile = new File(getContext().getCacheDir(), "order-success.mp3");
        MediaPlayer player = new MediaPlayer();

        try {
            // Copy from Android app assets to cache so playback works whether
            // the APK build compresses the MP3 asset or not.
            try (
                InputStream input = getContext().getAssets().open("order-success.mp3");
                FileOutputStream output = new FileOutputStream(audioFile, false)
            ) {
                byte[] buffer = new byte[8192];
                int read;
                while ((read = input.read(buffer)) != -1) {
                    output.write(buffer, 0, read);
                }
                output.flush();
            }

            player.setAudioStreamType(AudioManager.STREAM_NOTIFICATION);
            player.setDataSource(audioFile.getAbsolutePath());
            player.setOnCompletionListener(completedPlayer -> {
                completedPlayer.release();
                //noinspection ResultOfMethodCallIgnored
                audioFile.delete();
            });
            player.setOnErrorListener((failedPlayer, what, extra) -> {
                failedPlayer.release();
                //noinspection ResultOfMethodCallIgnored
                audioFile.delete();
                call.reject("Unable to play order confirmation audio.", "SOUND_ERROR");
                return true;
            });
            player.setOnPreparedListener(preparedPlayer -> {
                try {
                    preparedPlayer.start();
                    call.resolve();
                } catch (Exception exception) {
                    preparedPlayer.release();
                    //noinspection ResultOfMethodCallIgnored
                    audioFile.delete();
                    call.reject("Unable to start order confirmation audio.", "SOUND_ERROR", exception);
                }
            });
            player.prepareAsync();
        } catch (Exception exception) {
            try { player.release(); } catch (Exception ignored) {}
            //noinspection ResultOfMethodCallIgnored
            audioFile.delete();
            call.reject("Unable to load order confirmation audio.", "SOUND_ERROR", exception);
        }
    }

    @PluginMethod
    public synchronized void open(PluginCall call) {
        if (pendingCall != null) {
            call.reject("Another payment is already in progress.");
            return;
        }

        String key = call.getString("key");
        String orderId = call.getString("order_id");
        Integer amount = call.getInt("amount");
        if (key == null || key.trim().isEmpty()
                || orderId == null || orderId.trim().isEmpty()
                || amount == null || amount <= 0) {
            call.reject("Invalid Razorpay payment details.");
            return;
        }

        JSONObject options = call.getData();
        pendingCall = call;
        pendingOrderId = orderId;
        call.setKeepAlive(true);

        Activity activity = getActivity();
        if (activity == null) {
            finishWithError("PAYMENT_START_FAILED", "Android activity is unavailable.");
            return;
        }

        activity.runOnUiThread(() -> {
            try {
                Checkout checkout = new Checkout();
                checkout.setKeyID(key);
                checkout.open(activity, options);
            } catch (Exception exception) {
                finishWithError(
                    "PAYMENT_START_FAILED",
                    exception.getMessage() == null
                        ? "Unable to open Razorpay checkout."
                        : exception.getMessage()
                );
            }
        });
    }

    public synchronized void onPaymentSuccess(String paymentId, PaymentData paymentData) {
        PluginCall call = pendingCall;
        if (call == null) return;

        try {
            JSObject result = new JSObject();
            result.put("razorpay_payment_id", paymentId);
            result.put(
                "razorpay_order_id",
                paymentData != null && paymentData.getOrderId() != null
                    ? paymentData.getOrderId()
                    : pendingOrderId
            );
            result.put(
                "razorpay_signature",
                paymentData == null ? null : paymentData.getSignature()
            );

            pendingCall = null;
            pendingOrderId = null;
            call.setKeepAlive(false);
            call.resolve(result);
        } catch (Exception exception) {
            pendingCall = null;
            pendingOrderId = null;
            call.setKeepAlive(false);
            call.reject("Could not read Razorpay payment result.", "PAYMENT_RESULT_ERROR");
        }
    }

    public synchronized void onPaymentError(int code, String description, PaymentData paymentData) {
        String errorCode = code == Checkout.PAYMENT_CANCELED
            ? "PAYMENT_CANCELLED"
            : "PAYMENT_FAILED";
        finishWithError(
            errorCode,
            description == null || description.trim().isEmpty()
                ? "Razorpay payment was not completed."
                : description
        );
    }

    private synchronized void finishWithError(String code, String message) {
        PluginCall call = pendingCall;
        pendingCall = null;
        pendingOrderId = null;
        if (call != null) {
            call.setKeepAlive(false);
            call.reject(message, code);
        }
    }
}
