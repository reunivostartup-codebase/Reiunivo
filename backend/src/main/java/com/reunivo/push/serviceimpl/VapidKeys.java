package com.reunivo.push.serviceimpl;

import java.math.BigInteger;
import java.security.AlgorithmParameters;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPrivateKeySpec;
import java.security.spec.ECPublicKeySpec;
import java.util.Arrays;
import java.util.Base64;

/**
 * The server's own push key pair (VAPID, RFC 8292). Browsers only accept pushes signed with the private key that
 * matches the public key they subscribed with, so the pair must stay the same between restarts in production.
 * Keys are base64url: the public key is 65 bytes (uncompressed P-256 point), the private key 32 bytes.
 * Make a pair once with:  npx web-push generate-vapid-keys
 */
public record VapidKeys(ECPublicKey publicKey, ECPrivateKey privateKey) {

    static final ECParameterSpec P256 = p256();

    /** From the two base64url strings in the environment. */
    public static VapidKeys of(String publicKey, String privateKey) {
        try {
            KeyFactory kf = KeyFactory.getInstance("EC");
            ECPublicKey pub = (ECPublicKey) kf.generatePublic(new ECPublicKeySpec(decodePoint(b64(publicKey)), P256));
            ECPrivateKey priv = (ECPrivateKey) kf.generatePrivate(new ECPrivateKeySpec(new BigInteger(1, b64(privateKey)), P256));
            return new VapidKeys(pub, priv);
        } catch (Exception e) {
            throw new IllegalStateException("RV_PUSH_PUBLIC_KEY / RV_PUSH_PRIVATE_KEY are not a valid VAPID key pair", e);
        }
    }

    /** A fresh pair, for local runs and tests (subscriptions don't survive a restart). */
    public static VapidKeys random() {
        KeyPair pair = newPair();
        return new VapidKeys((ECPublicKey) pair.getPublic(), (ECPrivateKey) pair.getPrivate());
    }

    /** The public key as browsers want it (applicationServerKey): base64url, 65 bytes. */
    public String publicKeyText() {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(encodePoint(publicKey));
    }

    // ---- P-256 helpers, also used by WebPushCrypto ----------------------------------------------------------

    /** A new random P-256 key pair. */
    static KeyPair newPair() {
        try {
            KeyPairGenerator gen = KeyPairGenerator.getInstance("EC");
            gen.initialize(new ECGenParameterSpec("secp256r1"));
            return gen.generateKeyPair();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    /** 0x04 || X(32) || Y(32) */
    static byte[] encodePoint(ECPublicKey key) {
        byte[] out = new byte[65];
        out[0] = 4;
        copy32(key.getW().getAffineX(), out, 1);
        copy32(key.getW().getAffineY(), out, 33);
        return out;
    }

    /** The reverse of encodePoint. */
    static ECPoint decodePoint(byte[] raw) {
        if (raw.length != 65 || raw[0] != 4) {
            throw new IllegalArgumentException("not an uncompressed P-256 point");
        }
        return new ECPoint(new BigInteger(1, Arrays.copyOfRange(raw, 1, 33)), new BigInteger(1, Arrays.copyOfRange(raw, 33, 65)));
    }

    /** A browser's raw 65-byte public key as a Java key. */
    static ECPublicKey publicKeyOf(byte[] raw) throws Exception {
        return (ECPublicKey) KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(decodePoint(raw), P256));
    }

    /** Decodes base64url, also accepting standard base64 and padding. */
    static byte[] b64(String text) {
        return Base64.getUrlDecoder().decode(text.trim().replace('+', '-').replace('/', '_').replace("=", ""));
    }

    private static void copy32(BigInteger n, byte[] out, int at) {
        byte[] b = n.toByteArray(); // may have a leading 0 or be shorter than 32 bytes
        int len = Math.min(b.length, 32);
        System.arraycopy(b, b.length - len, out, at + 32 - len, len);
    }

    private static ECParameterSpec p256() {
        try {
            AlgorithmParameters params = AlgorithmParameters.getInstance("EC");
            params.init(new ECGenParameterSpec("secp256r1"));
            return params.getParameterSpec(ECParameterSpec.class);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
