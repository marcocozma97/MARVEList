package com.marvelist.backend.services;

import com.marvelist.backend.repositories.EpisodeRatingRepository;
import com.marvelist.backend.repositories.UserProgressRepository;
import com.marvelist.backend.repositories.WatchEventRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.stream.Collectors;

// Voto MARVEList (media dei voti di tutti gli utenti) e classifiche della pagina Community
@Service
@RequiredArgsConstructor
public class CommunityService {

    static final int TOP_SIZE = 10;
    static final Duration WEEK = Duration.ofDays(7);
    static final long MIN_VOTES = 5; // voti minimi per entrare nella Top 10 più votati
    static final int TOP_100 = 100;

    private final UserProgressRepository progressRepository;
    private final EpisodeRatingRepository episodeRatingRepository;
    private final WatchEventRepository watchEventRepository;
    private final TmdbService tmdbService;

    public record Rating(Double average, long count) {}

    public record MediaRatings(Rating rating, Map<Integer, Rating> episodes) {}

    public record TopWatched(Long mediaId, long users, String type) {}

    public record TopRated(Long mediaId, double average, long count, String type) {}

    // Classifiche ricalcolate ogni 24 ore: tutti vedono la stessa versione fino al prossimo aggiornamento
    // top100: Top 100 film e Top 100 serie TV Marvel con la media ponderata di IMDb (vedi top100)
    public record Rankings(List<TopWatched> topWatched, List<TopRated> topRated, List<Top100Entry> top100, Instant updatedAt) {}

    private volatile Rankings rankings = new Rankings(List.of(), List.of(), List.of(), null);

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
            rankings = new Rankings(topWatchedThisWeek(), topRated(), top100(), Instant.now());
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

    // Top 100 con la media ponderata di IMDb: score = (v/(v+m))·R + (m/(v+m))·C, dove R è il voto medio del titolo,
    // v i suoi votanti e C il voto medio di tutti i voti della categoria (film o serie TV). Con pochi voti lo score resta
    // vicino a C, con tanti voti si avvicina al voto reale: un 8,7 con 87 voti passa sopra un 5,8 con 109.
    // Chi ha un voto sotto C non viene alzato (vedi score).
    // m parte da marvelist.top100.min-votes (50) e sale con la mediana dei votanti dei titoli in classifica, così se gli
    // utenti crescono molto la classifica resta equilibrata senza toccare la configurazione.
    // Chi ha al massimo marvelist.top100.low-votes voti (9) va comunque dopo tutti gli altri.
    // A parità di score passa chi ha più votanti, poi il voto TMDB. All'utente si mostra sempre il voto reale R
    public record Top100Entry(Long mediaId, double average, long count, String type) {}

    record RawVotes(Long mediaId, double average, long count, String type) {}

    @Value("${marvelist.top100.min-votes:50}")
    private long top100MinVotes = 50;

    @Value("${marvelist.top100.low-votes:9}")
    private long top100LowVotes = 9;

    List<Top100Entry> top100() {
        Map<Long, Long> tmdbIds = new HashMap<>();
        List<RawVotes> all = progressRepository.ratedTitles(1).stream().map(r -> {
            Long mediaId = (Long) r[0];
            if (r[4] != null) tmdbIds.put(mediaId, (Long) r[4]);
            return new RawVotes(mediaId, ((Number) r[1]).doubleValue(), ((Number) r[2]).longValue(), (String) r[3]);
        }).toList();
        Map<String, Double> tmdbVotes = new HashMap<>();
        Function<RawVotes, Double> tmdbVoteOf = t -> {
            Long tmdbId = tmdbIds.get(t.mediaId());
            if (tmdbId == null) return 0.0;
            String kind = "FILM".equals(t.type()) ? "movie" : "tv";
            return tmdbVotes.computeIfAbsent(kind + "/" + tmdbId, k -> tmdbVote(tmdbId, kind));
        };
        return java.util.stream.Stream.of("FILM", "SERIE_TV")
                .flatMap(type -> sortTop100(all.stream().filter(t -> type.equals(t.type())).toList(),
                        top100MinVotes, top100LowVotes, tmdbVoteOf).stream())
                .toList();
    }

    // m effettivo: almeno minVotes, oppure la mediana dei votanti dei titoli sopra la soglia dei pochi voti
    static double weightVotes(List<RawVotes> titles, long minVotes, long lowVotes) {
        long[] counts = titles.stream().mapToLong(RawVotes::count).filter(c -> c > lowVotes).sorted().toArray();
        if (counts.length == 0) return minVotes;
        int mid = counts.length / 2;
        double median = counts.length % 2 == 1 ? counts[mid] : (counts[mid - 1] + counts[mid]) / 2.0;
        return Math.max(minVotes, median);
    }

    // Il voto viene tirato verso C solo se è più alto di C: pochi voti possono far scendere un titolo, mai farlo salire.
    // Senza questo, con C alto un 6,1 con 15 voti finirebbe sopra un 7,5 con 172 voti
    static double score(RawVotes t, double m, double c) {
        double prior = Math.min(t.average(), c);
        return (t.count() / (t.count() + m)) * t.average() + (m / (t.count() + m)) * prior;
    }

    static List<Top100Entry> sortTop100(List<RawVotes> titles, long minVotes, long lowVotes, Function<RawVotes, Double> tmdbVoteOf) {
        if (titles.isEmpty()) return List.of();
        double c = titles.stream().mapToDouble(t -> t.average() * t.count()).sum() / titles.stream().mapToLong(RawVotes::count).sum();
        double m = weightVotes(titles, minVotes, lowVotes);
        Map<Long, Long> scores = titles.stream().collect(Collectors.toMap(RawVotes::mediaId, t -> Math.round(score(t, m, c) * 10000)));
        Function<RawVotes, Boolean> low = t -> t.count() <= lowVotes;

        Function<RawVotes, String> tieKey = t -> low.apply(t) + "|" + scores.get(t.mediaId()) + "|" + t.count();
        Map<String, Long> sameScore = titles.stream().collect(Collectors.groupingBy(tieKey, Collectors.counting()));
        Map<Long, Double> tieBreak = new HashMap<>();
        titles.stream().filter(t -> sameScore.get(tieKey.apply(t)) > 1).forEach(t -> tieBreak.put(t.mediaId(), tmdbVoteOf.apply(t)));

        return titles.stream()
                .sorted(Comparator.comparing(low)
                        .thenComparing(Comparator.comparingLong((RawVotes t) -> scores.get(t.mediaId())).reversed())
                        .thenComparing(Comparator.comparingLong(RawVotes::count).reversed())
                        .thenComparing(Comparator.comparingDouble((RawVotes t) -> tieBreak.getOrDefault(t.mediaId(), 0.0)).reversed())
                        .thenComparing(RawVotes::mediaId))
                .limit(TOP_100)
                .map(t -> new Top100Entry(t.mediaId(), round(t.average()), t.count(), t.type()))
                .toList();
    }

    private double tmdbVote(Long tmdbId, String kind) {
        try {
            Object vote = tmdbService.getMediaDetails(tmdbId, kind).get("vote_average");
            return vote instanceof Number n ? n.doubleValue() : 0.0;
        } catch (RuntimeException e) {
            return 0.0;
        }
    }

    // Una cifra decimale, come il voto TMDB
    private static Double round(Object value) {
        if (value == null) return null;
        return Math.round(((Number) value).doubleValue() * 10) / 10.0;
    }
}
