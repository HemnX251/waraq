package app.waraq;

import java.net.URI;
import java.util.Collections;
import java.util.Map;

/** Hosts of the catalogs the user added. Mirrors catalogs.js. */
final class Catalogs {
    private volatile Map<String, String> byOrigin = Collections.emptyMap();

    static String origin(String raw) {
        try {
            URI u = new URI(raw);
            String scheme = u.getScheme();
            if (u.getHost() == null || u.getUserInfo() != null
                    || !("http".equals(scheme) || "https".equals(scheme))) return null;
            int port = u.getPort() != -1 ? u.getPort() : "https".equals(scheme) ? 443 : 80;
            return scheme + "://" + u.getHost().toLowerCase() + ":" + port;
        } catch (Exception e) {
            return null;
        }
    }

    void replace(Map<String, String> next) { byOrigin = next; }

    /** The sign-in for this address ("" if none), or null if it is not a catalog host. */
    String auth(String raw) {
        String key = raw == null ? null : origin(raw);
        return key == null ? null : byOrigin.get(key);
    }
}
