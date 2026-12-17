package com.ammahomepickles.app;

import android.app.Activity;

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
        android.media.ToneGenerator tone = null;
        try {
            tone = new android.media.ToneGenerator(
                android.media.AudioManager.STREAM_NOTIFICATION,
                85
            );
            boolean started = tone.startTone(
                android.media.ToneGenerator.TONE_PROP_ACK,
                420
            );
            if (!started) {
                tone.release();
                call.reject("Unable to play order confirmation sound.");
                return;
            }
            final android.media.ToneGenerator activeTone = tone;
            new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> {
                try {
                    activeTone.release();
                } catch (Exception ignored) {
                    // The short confirmation tone has already finished.
                }
            }, 550);
            call.resolve();
        } catch (Exception exception) {
            if (tone != null) {
                try { tone.release(); } catch (Exception ignored) {}
            }
            call.reject("Unable to play order confirmation sound.", "SOUND_ERROR", exception);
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
