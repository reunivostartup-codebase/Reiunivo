package com.reunivo.calling.serviceimpl;

import com.reunivo.calling.service.CallBridge;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * For local runs: says a call started without ringing anyone. Logs only the last two digits of each number,
 * so phone numbers never end up in log files.
 */
public class LogCallBridge implements CallBridge {

    private static final Logger LOG = LoggerFactory.getLogger(LogCallBridge.class);

    @Override
    public boolean enabled() {
        return true;
    }

    @Override
    public void connect(String first, String second) {
        LOG.info("Masked call (log only): finder …{} -> owner …{}", tail(first), tail(second));
    }

    private static String tail(String phone) {
        return phone.length() <= 2 ? phone : phone.substring(phone.length() - 2);
    }
}
