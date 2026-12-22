package com.marvelist.backend.services;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.assertEquals;

class PresenceServiceTest {

    static class MovableClock extends Clock {
        Instant now = Instant.parse("2026-12-22T10:00:00Z");
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    }

    @Test
    void contaOgniUtenteUnaVoltaSolaAncheConPiuPagineAperte() {
        var presence = new PresenceService(new MovableClock());
        presence.touch("tony@stark.com");
        presence.touch("TONY@stark.com");
        presence.touch("peter@parker.com");
        assertEquals(2, presence.onlineCount());
    }

    @Test
    void chiNonSiFaSentirePerDueMinutiNonEPiuOnline() {
        var clock = new MovableClock();
        var presence = new PresenceService(clock);
        presence.touch("tony@stark.com");
        clock.now = clock.now.plus(Duration.ofSeconds(90));
        presence.touch("peter@parker.com");
        assertEquals(2, presence.onlineCount());
        clock.now = clock.now.plus(Duration.ofSeconds(45));
        assertEquals(1, presence.onlineCount());
        clock.now = clock.now.plus(Duration.ofMinutes(5));
        assertEquals(0, presence.onlineCount());
    }
}
