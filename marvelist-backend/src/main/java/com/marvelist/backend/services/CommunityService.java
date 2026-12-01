package com.marvelist.backend.services;

import com.marvelist.backend.repositories.EpisodeRatingRepository;
import com.marvelist.backend.repositories.UserProgressRepository;
import com.marvelist.backend.repositories.WatchEventRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

// Voto MARVEList (media dei voti di tutti gli utenti) e classifiche della pagina Community
@Service
@RequiredArgsConstructor
public class CommunityService {

    static final int TOP_SIZE = 10;
    static final Duration WEEK = Duration.ofDays(7);
    static final long MIN_VOTES = 5; // voti minimi per entrare nella Top 10 più votati

    private final UserProgressRepository progressRepository;
    private final EpisodeRatingRepository episodeRatingRepository;
    private final WatchEventRepository watchEventRepository;

    public record Rating(Double average, long count) {}

    public record MediaRatings(Rating rating, Map<Integer, Rating> episodes) {}

    public record TopWatched(Long mediaId, long users, String type) {}

    public record TopRated(Long mediaId, double average, long count, String type) {}

    // Classifiche ricalcolate ogni 24 ore: tutti vedono la stessa versione fino al prossimo aggiornamento
    public record Rankings(List<TopWatched> topWatched, List<TopRated> topRated, Instant updatedAt) {}

    private volatile Rankings rankings = new Rankings(List.of(), List.of(), null);

    @Transactional(readOnly = true)
    public MediaRatings ratings(Long mediaId) {
        Object[] row = progressRepository.averageRating(mediaId).stream().findFirst().orElse(new Object[]{null, 0L});
        Map<Integer, Rating> episodes = new TreeMap<>();
        for (Object[] r : episodeRatingRepository.averageByEpisode(mediaId)) {
            episodes.put(((Number) r[0]).intValue(), new Rating(round(r[1]), ((Number) r[2]).longValue()));
        }
        return new MediaRatings(new Rating(round(row[0]), row[1] == null ? 0 : ((Number) row[1]).longValue()), episodes);
    }

    // Le classifiche si ricalcolano quando qualcuno apre la Community e sono passate almeno 24 ore dall'ultimo
    // calcolo: per chi guarda restano "aggiornate ogni 24 ore", ma il database (Neon, a consumo) non viene svegliato
    // 24 volte al giorno quando nessuno usa l'app
    public Rankings rankings() {
        Rankings current = rankings;
        if (current.updatedAt() == null || current.updatedAt().isBefore(Instant.now().minus(REFRESH_EVERY))) {
            synchronized (this) {
                if (rankings == current) refreshRankings();
            }
        }
        return rankings;
    }

    static final Duration REFRESH_EVERY = Duration.ofHours(24);

    // All'avvio del backend (il database è già acceso) e poi su richiesta, al massimo una volta ogni 24 ore
    @EventListener(ApplicationReadyEvent.class)
    public void refreshRankings() {
        try {
            rankings = new Rankings(topWatchedThisWeek(), topRated(), Instant.now());
        } catch (RuntimeException e) {
            // Database momentaneamente irraggiungibile: resta la classifica precedente
            System.err.println("Aggiornamento delle classifiche della Community fallito: " + e.getMessage());
        }
    }

    // Persone diverse che negli ultimi 7 giorni hanno segnato il titolo come visto (per le serie anche nuovi episodi)
    List<TopWatched> topWatchedThisWeek() {
        List<TopWatched> all = watchEventRepository.topWatchedSince(Instant.now().minus(WEEK), PageRequest.of(0, 500)).stream()
                .map(r -> new TopWatched((Long) r[0], ((Number) r[1]).longValue(), (String) r[2]))
                .toList();
        return java.util.stream.Stream.of("FILM", "SERIE_TV")
                .flatMap(type -> all.stream().filter(t -> type.equals(t.type())).limit(TOP_SIZE))
                .toList();
    }

    // Voto MARVEList di ogni titolo (media dei voti di tutti gli utenti), dal più alto.
    // A parità di voto mostrato (es. 8,3 e 8,3) passa sopra chi ha ricevuto più voti, anche se la media esatta è un po' più bassa.
    // Entrano solo i titoli con almeno MIN_VOTES voti, così un singolo 10 non scavalca titoli votati da tanti
    List<TopRated> topRated() {
        List<TopRated> all = progressRepository.ratedTitles(MIN_VOTES).stream()
                .map(r -> new TopRated((Long) r[0], round(r[1]), ((Number) r[2]).longValue(), (String) r[3]))
                .toList();
        return java.util.stream.Stream.of("FILM", "SERIE_TV")
                .flatMap(type -> sortTopRated(all.stream().filter(t -> type.equals(t.type())).toList()).stream())
                .toList();
    }

    static List<TopRated> sortTopRated(List<TopRated> titles) {
        return titles.stream()
                .sorted(Comparator.comparingDouble(TopRated::average).reversed()
                        .thenComparing(Comparator.comparingLong(TopRated::count).reversed()))
                .limit(TOP_SIZE)
                .toList();
    }

    // Una cifra decimale, come il voto TMDB
    private static Double round(Object value) {
        if (value == null) return null;
        return Math.round(((Number) value).doubleValue() * 10) / 10.0;
    }
}
