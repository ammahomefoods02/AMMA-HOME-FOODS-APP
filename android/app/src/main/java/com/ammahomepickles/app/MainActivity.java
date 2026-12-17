package com.ammahomepickles.app;

import android.content.Intent;
import android.os.Bundle;
import android.util.Log;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginHandle;
import com.razorpay.Checkout;
import com.razorpay.ExternalWalletListener;
import com.razorpay.PaymentData;
import com.razorpay.PaymentResultWithDataListener;

public class MainActivity extends BridgeActivity
        implements PaymentResultWithDataListener, ExternalWalletListener {

    private static final String TAG = "AmmaRazorpay";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(RazorpayNativePlugin.class);
        registerPlugin(SecureTokenPlugin.class);
        registerPlugin(NotificationBridgePlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == Checkout.RZP_REQUEST_CODE) {
            Checkout.handleActivityResult(
                this,
                requestCode,
                resultCode,
                data,
                this,
                this
            );
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    private RazorpayNativePlugin getRazorpayPlugin() {
        if (getBridge() == null) return null;
        PluginHandle handle = getBridge().getPlugin("RazorpayNative");
        if (handle == null) return null;
        Plugin plugin = handle.getInstance();
        return plugin instanceof RazorpayNativePlugin
            ? (RazorpayNativePlugin) plugin
            : null;
    }

    @Override
    public void onPaymentSuccess(String paymentId, PaymentData paymentData) {
        RazorpayNativePlugin plugin = getRazorpayPlugin();
        if (plugin != null) {
            plugin.onPaymentSuccess(paymentId, paymentData);
        } else {
            Log.e(TAG, "Razorpay success callback received without plugin instance.");
        }
    }

    @Override
    public void onPaymentError(int code, String description, PaymentData paymentData) {
        RazorpayNativePlugin plugin = getRazorpayPlugin();
        if (plugin != null) {
            plugin.onPaymentError(code, description, paymentData);
        } else {
            Log.e(TAG, "Razorpay error callback received without plugin instance.");
        }
    }

    @Override
    public void onExternalWalletSelected(String walletName, PaymentData paymentData) {
        Log.i(TAG, "External wallet selected.");
    }
}
