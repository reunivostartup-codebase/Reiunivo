-- Phones and browsers that asked for scan alerts (Web Push). One row per browser; a person may have several.
-- endpoint is the push service address the browser gave us; p256dh and auth are its keys for encrypting messages.
CREATE TABLE push_subscriptions (
    endpoint   VARCHAR(1000) PRIMARY KEY,
    user_id    VARCHAR(64)   NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    p256dh     VARCHAR(200)  NOT NULL,
    auth       VARCHAR(100)  NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX push_subscriptions_user_idx ON push_subscriptions (user_id);
