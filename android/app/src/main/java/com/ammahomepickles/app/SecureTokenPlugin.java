package com.ammahomepickles.app;

import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "SecureToken")
public class SecureTokenPlugin extends Plugin {
    private static final String KEY_ALIAS = "amma_home_foods_auth_key";
    private static final String PREFS_NAME = "amma_secure_auth";
    private static final String TOKEN_KEY = "encrypted_access_token";
    private static final String ANDROID_KEYSTORE = "AndroidKeyStore";
    private static final int GCM_IV_BYTES = 12;

    @PluginMethod
    public void set(PluginCall call) {
        String token = call.getString("value");
        if (token == null || token.trim().isEmpty()) {
            call.reject("A valid token is required.");
            return;
        }

        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey());
            byte[] encrypted = cipher.doFinal(token.getBytes(StandardCharsets.UTF_8));
            byte[] iv = cipher.getIV();

            ByteBuffer buffer = ByteBuffer.allocate(iv.length + encrypted.length);
            buffer.put(iv);
            buffer.put(encrypted);

            String stored = Base64.encodeToString(buffer.array(), Base64.NO_WRAP);
            boolean saved = preferences().edit().putString(TOKEN_KEY, stored).commit();
            if (!saved) {
                call.reject("Unable to persist the encrypted authentication token.");
                return;
            }
            call.resolve();
        } catch (Exception exception) {
            call.reject("Unable to securely save authentication token.", exception);
        }
    }

    @PluginMethod
    public void get(PluginCall call) {
        SharedPreferences prefs = preferences();
        String stored = prefs.getString(TOKEN_KEY, null);
        JSObject result = new JSObject();

        if (stored == null) {
            result.put("value", (String) null);
            call.resolve(result);
            return;
        }

        try {
            byte[] combined = Base64.decode(stored, Base64.NO_WRAP);
            if (combined.length <= GCM_IV_BYTES) {
                throw new IllegalStateException("Stored token data is invalid.");
            }

            byte[] iv = new byte[GCM_IV_BYTES];
            byte[] encrypted = new byte[combined.length - GCM_IV_BYTES];
            System.arraycopy(combined, 0, iv, 0, GCM_IV_BYTES);
            System.arraycopy(combined, GCM_IV_BYTES, encrypted, 0, encrypted.length);

            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(
                Cipher.DECRYPT_MODE,
                getOrCreateKey(),
                new GCMParameterSpec(128, iv)
            );

            String token = new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
            result.put("value", token);
            call.resolve(result);
        } catch (Exception exception) {
            // A restored/corrupted ciphertext must never keep a broken session
            // alive or prevent the customer from signing in again.
            prefs.edit().remove(TOKEN_KEY).commit();
            result.put("value", (String) null);
            call.resolve(result);
        }
    }

    @PluginMethod
    public void remove(PluginCall call) {
        boolean removed = preferences().edit().remove(TOKEN_KEY).commit();
        if (!removed) {
            call.reject("Unable to clear authentication token.");
            return;
        }
        call.resolve();
    }

    private SharedPreferences preferences() {
        return getContext().getSharedPreferences(PREFS_NAME, android.content.Context.MODE_PRIVATE);
    }

    private SecretKey getOrCreateKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance(ANDROID_KEYSTORE);
        keyStore.load(null);

        if (keyStore.containsAlias(KEY_ALIAS)) {
            try {
                SecretKey existing = (SecretKey) keyStore.getKey(KEY_ALIAS, null);
                if (existing != null) return existing;
            } catch (Exception ignored) {
                // Regenerate an invalidated key; unreadable old ciphertext is
                // cleared by get() and the customer will authenticate again.
            }
            keyStore.deleteEntry(KEY_ALIAS);
        }

        KeyGenerator generator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            ANDROID_KEYSTORE
        );
        generator.init(
            new KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build()
        );
        return generator.generateKey();
    }
}
