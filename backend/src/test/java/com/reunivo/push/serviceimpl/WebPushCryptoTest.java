package com.reunivo.push.serviceimpl;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.Signature;
import java.util.Base64;
import org.junit.jupiter.api.Test;

class WebPushCryptoTest {

    /** RFC 8291 Appendix A: with its keys and salt, the encrypted body must match byte for byte. */
    @Test
    void encryptsExactlyLikeTheRfcExample() throws Exception {
        VapidKeys sender = VapidKeys.of(
                "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
                "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw");
        byte[] body = WebPushCrypto.encrypt(
                "When I grow up, I want to be a watermelon".getBytes(StandardCharsets.UTF_8),
                "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
                "BTBZMqHH6r4Tts7J_aSIgg",
                new KeyPair(sender.publicKey(), sender.privateKey()),
                VapidKeys.b64("DGv6ra1nlYgDCS1FRnbzlw"));
        assertEquals("DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
                Base64.getUrlEncoder().withoutPadding().encodeToString(body));
    }

    /** The VAPID token is a valid ES256 JWT for the push service's origin, signed with our key. */
    @Test
    void signsTheVapidToken() throws Exception {
        VapidKeys keys = VapidKeys.random();
        String header = WebPushCrypto.vapidHeader(keys, "https://fcm.googleapis.com", "mailto:a@b.c", 1_900_000_000L);
        assertTrue(header.startsWith("vapid t="));
        assertTrue(header.endsWith(", k=" + keys.publicKeyText()));
        String[] jwt = header.substring(8, header.indexOf(',')).split("\\.");
        String claims = new String(Base64.getUrlDecoder().decode(jwt[1]), StandardCharsets.UTF_8);
        assertEquals("{\"aud\":\"https://fcm.googleapis.com\",\"exp\":1900000000,\"sub\":\"mailto:a@b.c\"}", claims);
        Signature es256 = Signature.getInstance("SHA256withECDSAinP1363Format");
        es256.initVerify(keys.publicKey());
        es256.update((jwt[0] + "." + jwt[1]).getBytes(StandardCharsets.US_ASCII));
        assertTrue(es256.verify(Base64.getUrlDecoder().decode(jwt[2])));
        assertEquals(87, keys.publicKeyText().length()); // 65 bytes, base64url
    }

    /** Only https addresses of real push services are accepted. */
    @Test
    void acceptsOnlyKnownPushServices() {
        assertTrue(PushServiceImpl.isPushService("https://fcm.googleapis.com/fcm/send/abc"));
        assertTrue(PushServiceImpl.isPushService("https://web.push.apple.com/QGh"));
        assertTrue(PushServiceImpl.isPushService("https://updates.push.services.mozilla.com/wpush/v2/x"));
        assertFalse(PushServiceImpl.isPushService("http://fcm.googleapis.com/x"));
        assertFalse(PushServiceImpl.isPushService("https://evil.example/x"));
        assertFalse(PushServiceImpl.isPushService("https://fcm.googleapis.com.evil.example/x"));
        assertFalse(PushServiceImpl.isPushService("https://localhost/x"));
        assertFalse(PushServiceImpl.isPushService(null));
    }
}
