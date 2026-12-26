package app.waraq;

import java.net.URI;
import java.util.Arrays;
import java.util.List;

/** The only servers the app may contact. Mirrors isAllowed() in server.js. */
final class Hosts {
    private static final List<String> EXACT = Arrays.asList(
            "api.mangadex.org", "uploads.mangadex.org", "gutendex.com", "www.gutenberg.org");

    static boolean isAllowed(String raw) {
        try {
            URI u = new URI(raw);
            String host = u.getHost();
            return "https".equals(u.getScheme()) && u.getPort() == -1 && u.getUserInfo() == null
                    && host != null && (EXACT.contains(host) || host.endsWith(".mangadex.network"));
        } catch (Exception e) {
            return false;
        }
    }
}
