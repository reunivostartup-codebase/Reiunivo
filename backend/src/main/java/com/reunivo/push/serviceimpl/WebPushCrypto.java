package com.reunivo.push.serviceimpl;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.interfaces.ECPublicKey;
import java.util.Arrays;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * The two pieces of maths Web Push needs, with the JDK only (no extra library):
 *  - encrypt(): the message body, encrypted for one browser (RFC 8291, "aes128gcm")
 *  - vapidJwt(): the signed token proving the push comes from this server (RFC 8292)
 */
final class WebPushCrypto {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int RECORD_SIZE = 4096;

    private WebPushCrypto() {
    }

    /** Encrypts the payload for a browser with its p256dh public key and auth secret (both base64url). */
    static byte[] encrypt(byte[] payload, String p256dh, String auth) throws Exception {
        byte[] salt = new byte[16];
        RANDOM.nextBytes(salt);
        return encrypt(payload, p256dh, auth, VapidKeys.newPair(), salt); // a one-off key pair and salt per message
    }

    /** Same, with the key pair and salt given (the RFC 8291 example in the tests uses fixed ones). */
    static byte[] encrypt(byte[] payload, String p256dh, String auth, KeyPair local, byte[] salt) throws Exception {
        byte[] uaPublic = VapidKeys.b64(p256dh);
        byte[] authSecret = VapidKeys.b64(auth);

        // Agree a shared secret with the browser's key (ECDH).
        byte[] asPublic = VapidKeys.encodePoint((ECPublicKey) local.getPublic());
        KeyAgreement ecdh = KeyAgreement.getInstance("ECDH");
        ecdh.init(local.getPrivate());
        ecdh.doPhase(VapidKeys.publicKeyOf(uaPublic), true);
        byte[] shared = ecdh.generateSecret();

        // Key derivation (HKDF-SHA256) exactly as RFC 8291 section 3.4.
        byte[] keyInfo = concat("WebPush: info\0".getBytes(StandardCharsets.US_ASCII), uaPublic, asPublic);
        byte[] ikm = hkdf(authSecret, shared, keyInfo, 32);
        byte[] cek = hkdf(salt, ikm, "Content-Encoding: aes128gcm\0".getBytes(StandardCharsets.US_ASCII), 16);
        byte[] nonce = hkdf(salt, ikm, "Content-Encoding: nonce\0".getBytes(StandardCharsets.US_ASCII), 12);

        // One record: the payload plus the 0x02 "last record" delimiter, then AES-128-GCM.
        Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
        aes.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(cek, "AES"), new GCMParameterSpec(128, nonce));
        byte[] cipherText = aes.doFinal(concat(payload, new byte[] {2}));

        // Header: salt(16) | record size(4) | key length(1) | our one-off public key(65), then the cipher text.
        return ByteBuffer.allocate(16 + 4 + 1 + asPublic.length + cipherText.length)
                .put(salt).putInt(RECORD_SIZE).put((byte) asPublic.length).put(asPublic).put(cipherText).array();
    }

    /** "vapid t=<JWT>, k=<public key>" for the Authorization header. audience = scheme + host of the push endpoint. */
    static String vapidHeader(VapidKeys keys, String audience, String subject, long expiresAtSeconds) throws Exception {
        Base64.Encoder b64 = Base64.getUrlEncoder().withoutPadding();
        String header = b64.encodeToString("{\"typ\":\"JWT\",\"alg\":\"ES256\"}".getBytes(StandardCharsets.UTF_8));
        String claims = b64.encodeToString(("{\"aud\":\"" + audience + "\",\"exp\":" + expiresAtSeconds + ",\"sub\":\"" + subject + "\"}")
                .getBytes(StandardCharsets.UTF_8));
        Signature es256 = Signature.getInstance("SHA256withECDSAinP1363Format"); // raw R||S, as JWT wants
        es256.initSign(keys.privateKey());
        es256.update((header + "." + claims).getBytes(StandardCharsets.US_ASCII));
        String jwt = header + "." + claims + "." + b64.encodeToString(es256.sign());
        return "vapid t=" + jwt + ", k=" + keys.publicKeyText();
    }

    /** HKDF-SHA256 with a single expand block (all lengths here are at most 32 bytes). */
    private static byte[] hkdf(byte[] salt, byte[] ikm, byte[] info, int length) throws Exception {
        byte[] prk = hmac(salt, ikm);
        return Arrays.copyOf(hmac(prk, concat(info, new byte[] {1})), length);
    }

    private static byte[] hmac(byte[] key, byte[] data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(key, "HmacSHA256"));
        return mac.doFinal(data);
    }

    private static byte[] concat(byte[]... parts) {
        int n = 0;
        for (byte[] p : parts) {
            n += p.length;
        }
        ByteBuffer out = ByteBuffer.allocate(n);
        for (byte[] p : parts) {
            out.put(p);
        }
        return out.array();
    }
}
