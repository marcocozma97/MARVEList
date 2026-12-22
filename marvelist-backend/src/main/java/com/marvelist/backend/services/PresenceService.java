package com.marvelist.backend.services;

import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

// Utenti online in questo momento: ogni pagina aperta e visibile chiede le notifiche una volta al minuto
// e quella richiesta segna l'utente come presente. Chi non si fa sentire da ONLINE_WINDOW non conta più.
// Resta tutto in memoria: niente scritture sul database e, al riavvio del server, il conto si riempie in un minuto
@Service
public class PresenceService {

    static final Duration ONLINE_WINDOW = Duration.ofMinutes(2);

    private final Map<String, Instant> lastSeen = new ConcurrentHashMap<>();
    private final Clock clock;

    public PresenceService() {
        this(Clock.systemUTC());
    }

    PresenceService(Clock clock) {
        this.clock = clock;
    }

    public void touch(String email) {
        lastSeen.put(email.toLowerCase(), clock.instant());
    }

    public long onlineCount() {
        Instant since = clock.instant().minus(ONLINE_WINDOW);
        lastSeen.values().removeIf(seen -> seen.isBefore(since));
        return lastSeen.size();
    }
}
