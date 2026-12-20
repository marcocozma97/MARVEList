package com.marvelist.backend.services;

import com.marvelist.backend.dto.ProgressRequest;
import com.marvelist.backend.dto.ProgressResponse;
import com.marvelist.backend.entities.EpisodePartial;
import com.marvelist.backend.entities.EpisodeRating;
import com.marvelist.backend.entities.Marathon;
import com.marvelist.backend.entities.MarathonItem;
import com.marvelist.backend.entities.Media;
import com.marvelist.backend.entities.User;
import com.marvelist.backend.entities.UserProgress;
import com.marvelist.backend.entities.WatchEvent;
import com.marvelist.backend.repositories.EpisodeRatingRepository;
import com.marvelist.backend.repositories.MarathonRepository;
import com.marvelist.backend.repositories.MediaRepository;
import com.marvelist.backend.repositories.UserProgressRepository;
import com.marvelist.backend.repositories.UserRepository;
import com.marvelist.backend.repositories.WatchEventRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

@Service
@RequiredArgsConstructor
public class MediaService {

    private final MediaRepository mediaRepository;
    private final UserRepository userRepository;
    private final UserProgressRepository progressRepository;
    private final EpisodeRatingRepository episodeRatingRepository;
    private final MarathonRepository marathonRepository;
    private final WatchEventRepository watchEventRepository;
    private final TopTenService topTenService;

    private static final int MAX_REWATCHES = 9999;

    public List<Media> getAllMedia() {
        return mediaRepository.findAllBySortOrderIsNotNullOrderBySortOrderAsc();
    }

    public Media getMediaById(Long id) {
        return findMedia(id);
    }

    // --- VISTI ---
    // Segnare come visto completa anche il progresso (tutti gli episodi / tutti i minuti),
    // toglierlo lo azzera: così cerchio "visto", minuti ed episodi restano sempre coerenti.
    @Transactional
    public ProgressResponse toggleSeenMedia(String userEmail, Long mediaId) {
        User user = findUser(userEmail);
        Media media = findMedia(mediaId);
        requireReleased(media);
        UserProgress progress = findOrCreateProgress(user, media);
        boolean wasSeen = user.getSeenMedia().contains(media);
        Set<Integer> before = Set.copyOf(progress.getWatchedEpisodes());

        boolean nowSeen = !user.getSeenMedia().remove(media);
        if (nowSeen) requireFullyOut(media);
        if (nowSeen) {
            user.getSeenMedia().add(media);
            if (media.getRuntime() != null) progress.setMinutesWatched(media.getRuntime());
            if (media.getEpisodes() != null) {
                progress.getWatchedEpisodes().clear();
                progress.getWatchedEpisodes().addAll(allEpisodes(media));
            }
        } else {
            progress.setMinutesWatched(0);
            progress.getWatchedEpisodes().clear();
        }
        progress.getPartialEpisodes().clear();

        pruneRewatches(user, media, progress);
        userRepository.save(user);
        progress.setUpdatedAt(Instant.now());
        progressRepository.save(progress);
        syncMarathons(user, media, wasSeen, before, progress);
        recordWatch(user, media, wasSeen, before, progress);
        topTenService.ratingChanged(user);
        return toResponse(user, media, progress);
    }

    public List<Long> getSeenMediaIdsByUser(String userEmail) {
        return findUser(userEmail).getSeenMedia().stream()
                .map(Media::getId)
                .toList();
    }

    // --- PREFERITI ---
    @Transactional
    public void toggleFavoriteMedia(String userEmail, Long mediaId) {
        User user = findUser(userEmail);
        Media media = findMedia(mediaId);
        if (!user.getFavoriteMedia().remove(media)) {
            user.getFavoriteMedia().add(media);
        }
        userRepository.save(user);
    }

    public List<Long> getFavoriteMediaIdsByUser(String userEmail) {
        return findUser(userEmail).getFavoriteMedia().stream()
                .map(Media::getId)
                .toList();
    }

    // --- GUARDA DOPO ---
    // Titolo rimandato: le maratone lo saltano e il completamento delle fasi non lo conta
    @Transactional
    public ProgressResponse toggleWatchLater(String userEmail, Long mediaId) {
        User user = findUser(userEmail);
        Media media = findMedia(mediaId);
        if (!user.getWatchLaterMedia().remove(media)) {
            user.getWatchLaterMedia().add(media);
        } else {
            user.getSeenBeforeMedia().remove(media);
        }
        userRepository.save(user);
        topTenService.ratingChanged(user);
        UserProgress progress = progressRepository.findByUserAndMedia(user, media)
                .orElseGet(() -> UserProgress.builder().user(user).media(media).build());
        return toResponse(user, media, progress);
    }

    @Transactional
    public ProgressResponse setWatchLater(String userEmail, Long mediaId, boolean seenBefore) {
        User user = findUser(userEmail);
        Media media = findMedia(mediaId);
        user.getWatchLaterMedia().add(media);
        if (seenBefore) user.getSeenBeforeMedia().add(media);
        else user.getSeenBeforeMedia().remove(media);
        userRepository.save(user);
        topTenService.ratingChanged(user);
        UserProgress progress = progressRepository.findByUserAndMedia(user, media)
                .orElseGet(() -> UserProgress.builder().user(user).media(media).build());
        return toResponse(user, media, progress);
    }

    public List<Long> getSeenBeforeMediaIdsByUser(String userEmail) {
        return findUser(userEmail).getSeenBeforeMedia().stream()
                .map(Media::getId)
                .toList();
    }

    public List<Long> getWatchLaterMediaIdsByUser(String userEmail) {
        return findUser(userEmail).getWatchLaterMedia().stream()
                .map(Media::getId)
                .toList();
    }

    // --- WATCHLIST (automatica) ---
    // Contiene i titoli iniziati ma non finiti: un film con dei minuti visti
    // o una serie con almeno un episodio visto, che non sono ancora segnati come visti.
    @Transactional(readOnly = true)
    public List<Long> getWatchlistMediaIdsByUser(String userEmail) {
        User user = findUser(userEmail);
        Set<Long> seenIds = user.getSeenMedia().stream().map(Media::getId).collect(Collectors.toSet());
        Set<Long> laterIds = user.getWatchLaterMedia().stream().map(Media::getId).collect(Collectors.toSet());
        // Prima i titoli aggiornati più di recente; quelli in "Guarda dopo" sempre in fondo, con lo stesso criterio.
        // I progressi salvati prima di questa data non hanno l'ora: vanno dopo, dal più recente creato
        return progressRepository.findAllByUser(user).stream()
                .filter(UserProgress::isStarted)
                .filter(p -> !seenIds.contains(p.getMedia().getId()))
                .sorted(Comparator.comparing((UserProgress p) -> laterIds.contains(p.getMedia().getId()))
                        .thenComparing(UserProgress::getUpdatedAt, Comparator.nullsLast(Comparator.reverseOrder()))
                        .thenComparing(UserProgress::getId, Comparator.reverseOrder()))
                .map(p -> p.getMedia().getId())
                .toList();
    }

    // --- PROGRESSI E VOTI ---
    @Transactional(readOnly = true)
    public ProgressResponse getProgress(String userEmail, Long mediaId) {
        User user = findUser(userEmail);
        Media media = findMedia(mediaId);
        UserProgress progress = progressRepository.findByUserAndMedia(user, media)
                .orElseGet(() -> UserProgress.builder().user(user).media(media).build());
        return toResponse(user, media, progress);
    }

    @Transactional(readOnly = true)
    public List<ProgressResponse> getAllProgress(String userEmail) {
        User user = findUser(userEmail);
        return progressRepository.findAllByUser(user).stream()
                .map(p -> toResponse(user, p.getMedia(), p))
                .toList();
    }

    @Transactional
    public ProgressResponse updateProgress(String userEmail, Long mediaId, ProgressRequest request) {
        User user = findUser(userEmail);
        Media media = findMedia(mediaId);
        requireReleased(media);
        UserProgress progress = findOrCreateProgress(user, media);
        boolean wasSeen = user.getSeenMedia().contains(media);
        Set<Integer> before = Set.copyOf(progress.getWatchedEpisodes());
        boolean completed;

        if ("FILM".equals(media.getType())) {
            int minutes = request.getMinutesWatched() == null ? 0 : Math.max(0, request.getMinutesWatched());
            if (media.getRuntime() != null) minutes = Math.min(minutes, media.getRuntime());
            progress.setMinutesWatched(minutes);
            completed = media.getRuntime() != null && minutes >= media.getRuntime();
        } else {
            Integer total = media.getEpisodes();
            LocalDate today = EpisodeSchedule.today();
            Set<Integer> episodes = request.getWatchedEpisodes() == null ? Set.of() : request.getWatchedEpisodes().stream()
                    .filter(ep -> ep != null && ep >= 1 && (total == null || ep <= total))
                    .filter(ep -> EpisodeSchedule.isEpisodeOut(media, ep, today))
                    .collect(Collectors.toSet());
            progress.getWatchedEpisodes().clear();
            progress.getWatchedEpisodes().addAll(episodes);
            progress.getPartialEpisodes().keySet().removeIf(episodes::contains);
            completed = total != null && episodes.size() >= total;
        }

        // Visto in automatico quando il progresso è completo, non più visto appena non lo è
        if (completed) user.getSeenMedia().add(media);
        else user.getSeenMedia().remove(media);

        pruneRewatches(user, media, progress);
        userRepository.save(user);
        progress.setUpdatedAt(Instant.now());
        progressRepository.save(progress);
        syncMarathons(user, media, wasSeen, before, progress);
        recordWatch(user, media, wasSeen, before, progress);
        topTenService.ratingChanged(user);
        return toResponse(user, media, progress);
    }

    // Presa visione di un'intera fase: tutto visto (film completi, tutti gli episodi) oppure tutto
    // non visto con progressi azzerati. Voti e preferiti non vengono toccati.
    @Transactional
    public List<ProgressResponse> setSeenBulk(String userEmail, List<Long> mediaIds, boolean seen) {
        User user = findUser(userEmail);
        // I titoli in arrivo restano fuori dalla presa visione della fase
        List<Media> mediaList = mediaRepository.findAllById(mediaIds == null ? List.of() : mediaIds).stream()
                .filter(m -> EpisodeSchedule.isFullyOut(m, EpisodeSchedule.today()))
                .toList();
        Map<Long, Boolean> wasSeen = new java.util.HashMap<>();
        Map<Long, Set<Integer>> before = new java.util.HashMap<>();
        List<UserProgress> progresses = mediaList.stream().map(media -> {
            UserProgress progress = findOrCreateProgress(user, media);
            wasSeen.put(media.getId(), user.getSeenMedia().contains(media));
            before.put(media.getId(), Set.copyOf(progress.getWatchedEpisodes()));
            progress.getWatchedEpisodes().clear();
            progress.getPartialEpisodes().clear();
            if (seen) {
                user.getSeenMedia().add(media);
                progress.setMinutesWatched(media.getRuntime() != null ? media.getRuntime() : 0);
                if (media.getEpisodes() != null) progress.getWatchedEpisodes().addAll(allEpisodes(media));
            } else {
                user.getSeenMedia().remove(media);
                progress.setMinutesWatched(0);
            }
            pruneRewatches(user, media, progress);
            return progress;
        }).toList();

        userRepository.save(user);
        Instant now = Instant.now();
        progresses.forEach(p -> p.setUpdatedAt(now));
        progressRepository.saveAll(progresses);
        progresses.forEach(p -> syncMarathons(user, p.getMedia(), wasSeen.get(p.getMedia().getId()), before.get(p.getMedia().getId()), p));
        topTenService.ratingChanged(user);
        return progresses.stream().map(p -> toResponse(user, p.getMedia(), p)).toList();
    }

    // Spunta di una maratona: segna (o toglie) un film intero o un singolo episodio anche nei progressi
    @Transactional
    public void markUnitWatched(String userEmail, Long mediaId, Integer episode, boolean watched) {
        User user = findUser(userEmail);
        Media media = findMedia(mediaId);
        UserProgress progress = findOrCreateProgress(user, media);
        boolean wasSeen = user.getSeenMedia().contains(media);
        Set<Integer> before = Set.copyOf(progress.getWatchedEpisodes());
        if (watched) {
            requireReleased(media);
            if (episode == null) requireFullyOut(media);
            requireEpisodeOut(media, episode);
        }

        if (episode == null) {
            if (watched) {
                user.getSeenMedia().add(media);
                if (media.getRuntime() != null) progress.setMinutesWatched(media.getRuntime());
            } else {
                user.getSeenMedia().remove(media);
                progress.setMinutesWatched(0);
            }
        } else {
            if (watched) progress.getWatchedEpisodes().add(episode);
            else progress.getWatchedEpisodes().remove(episode);
            progress.getPartialEpisodes().remove(episode);
            boolean complete = media.getEpisodes() != null && progress.getWatchedEpisodes().size() >= media.getEpisodes();
            if (complete) user.getSeenMedia().add(media);
            else user.getSeenMedia().remove(media);
        }

        pruneRewatches(user, media, progress);
        userRepository.save(user);
        progress.setUpdatedAt(Instant.now());
        progressRepository.save(progress);
        syncMarathons(user, media, wasSeen, before, progress);
        recordWatch(user, media, wasSeen, before, progress);
        topTenService.ratingChanged(user);
    }

    // --- RIVISTO ---
    // Una visione in più (delta = 1) o in meno (delta = -1) di un titolo già visto o di un suo episodio.
    // La serie intera si rivede rivedendo tutti i suoi episodi: così serie ed episodi restano coerenti.
    @Transactional
    public ProgressResponse changeRewatch(String userEmail, Long mediaId, Integer episode, int delta) {
        if (delta != 1 && delta != -1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Variazione non valida");
        }
        User user = findUser(userEmail);
        Media media = findMedia(mediaId);
        UserProgress progress = findOrCreateProgress(user, media);

        if (episode == null) {
            if (!user.getSeenMedia().contains(media)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Segna prima \"" + media.getTitle() + "\" come visto");
            }
            applyWholeRewatch(user, media, progress, delta);
        } else {
            if (!progress.getWatchedEpisodes().contains(episode)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Segna prima l'episodio " + episode + " come visto");
            }
            setEpisodeRewatches(progress, episode, progress.episodeRewatchCount(episode) + delta);
        }

        progressRepository.save(progress);
        if (delta > 0) {
            watchEventRepository.save(WatchEvent.builder().user(user).media(media).watchedAt(Instant.now()).build());
        }
        return toResponse(user, media, progress);
    }

    // "Rivista" un'intera fase: una visione in più o in meno a ogni titolo già visto.
    // Come la presa visione della fase, non conta tra i "più visti della settimana"
    @Transactional
    public List<ProgressResponse> changeRewatchBulk(String userEmail, List<Long> mediaIds, int delta) {
        if (delta != 1 && delta != -1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Variazione non valida");
        }
        User user = findUser(userEmail);
        List<UserProgress> progresses = mediaRepository.findAllById(mediaIds == null ? List.of() : mediaIds).stream()
                .filter(media -> user.getSeenMedia().contains(media))
                .map(media -> {
                    UserProgress progress = findOrCreateProgress(user, media);
                    applyWholeRewatch(user, media, progress, delta);
                    return progress;
                })
                .toList();
        progressRepository.saveAll(progresses);
        return progresses.stream().map(p -> toResponse(user, p.getMedia(), p)).toList();
    }

    private void applyWholeRewatch(User user, Media media, UserProgress progress, int delta) {
        if (countsAsWhole(media)) {
            progress.setRewatches(Math.max(0, Math.min(MAX_REWATCHES, progress.rewatchCount() + delta)));
        } else if (delta > 0 || seenCount(user, media, progress) > 1) {
            for (int ep = 1; ep <= media.getEpisodes(); ep++) {
                setEpisodeRewatches(progress, ep, progress.episodeRewatchCount(ep) + delta);
            }
        }
    }

    @Transactional
    public ProgressResponse updateEpisodeMinutes(String userEmail, Long mediaId, Integer episode, Integer minutes, Integer runtime) {
        User user = findUser(userEmail);
        Media media = findMedia(mediaId);
        requireReleased(media);
        if (!"SERIE_TV".equals(media.getType()) || episode == null || episode < 1
                || (media.getEpisodes() != null && episode > media.getEpisodes())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Episodio non valido");
        }
        if (runtime == null || runtime < 1 || runtime > 600) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Durata dell'episodio non valida");
        }
        requireEpisodeOut(media, episode);
        int watched = Math.max(0, Math.min(runtime, minutes == null ? 0 : minutes));

        UserProgress progress = findOrCreateProgress(user, media);
        boolean wasSeen = user.getSeenMedia().contains(media);
        Set<Integer> before = Set.copyOf(progress.getWatchedEpisodes());

        progress.getPartialEpisodes().remove(episode);
        if (watched >= runtime) {
            progress.getWatchedEpisodes().add(episode);
        } else {
            progress.getWatchedEpisodes().remove(episode);
            if (watched > 0) progress.getPartialEpisodes().put(episode, new EpisodePartial(watched, runtime));
        }
        boolean complete = media.getEpisodes() != null && progress.getWatchedEpisodes().size() >= media.getEpisodes();
        if (complete) user.getSeenMedia().add(media);
        else user.getSeenMedia().remove(media);

        pruneRewatches(user, media, progress);
        userRepository.save(user);
        progress.setUpdatedAt(Instant.now());
        progressRepository.save(progress);
        syncMarathons(user, media, wasSeen, before, progress);
        recordWatch(user, media, wasSeen, before, progress);
        topTenService.ratingChanged(user);
        return toResponse(user, media, progress);
    }

    @Transactional
    public ProgressResponse updateRating(String userEmail, Long mediaId, Double rating) {
        requireValidRating(rating);
        User user = findUser(userEmail);
        Media media = findMedia(mediaId);
        UserProgress progress = findOrCreateProgress(user, media);
        progress.setRating(rating);
        progressRepository.save(progress);
        topTenService.ratingChanged(user);
        return toResponse(user, media, progress);
    }

    @Transactional(readOnly = true)
    public Map<Integer, Double> getEpisodeRatings(String userEmail, Long mediaId) {
        User user = findUser(userEmail);
        Media media = findMedia(mediaId);
        return episodeRatingRepository.findAllByUserAndMedia(user, media).stream()
                .collect(Collectors.toMap(EpisodeRating::getEpisodeNumber, EpisodeRating::getRating, (a, b) -> b, TreeMap::new));
    }

    @Transactional
    public Map<Integer, Double> rateEpisode(String userEmail, Long mediaId, Integer episode, Double rating) {
        requireValidRating(rating);
        User user = findUser(userEmail);
        Media media = findMedia(mediaId);
        requireReleased(media);
        if (!"SERIE_TV".equals(media.getType()) || episode == null || episode < 1
                || (media.getEpisodes() != null && episode > media.getEpisodes())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Episodio non valido");
        }
        requireEpisodeOut(media, episode);

        var existing = episodeRatingRepository.findByUserAndMediaAndEpisodeNumber(user, media, episode);
        if (rating == null) {
            existing.ifPresent(episodeRatingRepository::delete);
        } else {
            EpisodeRating vote = existing.orElseGet(() -> EpisodeRating.builder().user(user).media(media).episodeNumber(episode).build());
            vote.setRating(rating);
            episodeRatingRepository.save(vote);
        }
        episodeRatingRepository.flush();
        return getEpisodeRatings(userEmail, mediaId);
    }

    // Salva i dati trovati su TMDB (durata ed episodi solo se mancano: quelli del JSON hanno la precedenza)
    @Transactional
    public void updateTmdbData(Long id, Long tmdbId, String posterPath, Integer runtime, Integer episodes) {
        Media media = findMedia(id);
        media.setTmdbId(tmdbId);
        media.setPosterPath(posterPath);
        if (runtime != null && runtime > 0 && media.getRuntime() == null) media.setRuntime(runtime);
        if (episodes != null && episodes > 0 && media.getEpisodes() == null) media.setEpisodes(episodes);
        mediaRepository.save(media);
    }

    private ProgressResponse toResponse(User user, Media media, UserProgress progress) {
        boolean seen = user.getSeenMedia().contains(media);
        return ProgressResponse.builder()
                .mediaId(media.getId())
                .seen(seen)
                .favorite(user.getFavoriteMedia().contains(media))
                .inWatchlist(!seen && progress.isStarted())
                .watchLater(user.getWatchLaterMedia().contains(media))
                .seenBefore(user.getSeenBeforeMedia().contains(media))
                .rating(progress.getRating())
                .minutesWatched(progress.getMinutesWatched() == null ? 0 : progress.getMinutesWatched())
                .watchedEpisodes(progress.getWatchedEpisodes().stream().sorted().toList())
                .partialEpisodes(new TreeMap<>(progress.getPartialEpisodes()))
                .seenCount(seenCount(user, media, progress))
                .episodeRewatches(new TreeMap<>(progress.getEpisodeRewatches()))
                .build();
    }

    // Volte in cui il titolo è stato visto per intero: per una serie, quante volte è stato visto il suo episodio meno rivisto
    private int seenCount(User user, Media media, UserProgress progress) {
        if (!user.getSeenMedia().contains(media)) return 0;
        if (countsAsWhole(media)) return 1 + progress.rewatchCount();
        return 1 + IntStream.rangeClosed(1, media.getEpisodes()).map(progress::episodeRewatchCount).min().orElse(0);
    }

    // Film, o serie di cui non si conosce il numero di episodi: le visioni si contano sul titolo intero
    private static boolean countsAsWhole(Media media) {
        return !"SERIE_TV".equals(media.getType()) || media.getEpisodes() == null || media.getEpisodes() < 1;
    }

    // Le visioni in più restano solo su ciò che è ancora segnato come visto
    private static void pruneRewatches(User user, Media media, UserProgress progress) {
        if (!user.getSeenMedia().contains(media)) progress.setRewatches(0);
        progress.getEpisodeRewatches().keySet().retainAll(progress.getWatchedEpisodes());
    }

    private static void setEpisodeRewatches(UserProgress progress, int episode, int value) {
        int rewatches = Math.max(0, Math.min(MAX_REWATCHES, value));
        if (rewatches == 0) progress.getEpisodeRewatches().remove(episode);
        else progress.getEpisodeRewatches().put(episode, rewatches);
    }

    // Per la "Top 10 visti della settimana": film appena segnato come visto o nuovi episodi visti.
    // La presa visione di un'intera fase non conta: è un recupero dell'arretrato, non una visione di questi giorni
    private void recordWatch(User user, Media media, boolean wasSeen, Set<Integer> before, UserProgress progress) {
        boolean newlySeen = !wasSeen && user.getSeenMedia().contains(media);
        boolean newEpisodes = progress.getWatchedEpisodes().stream().anyMatch(ep -> !before.contains(ep));
        if (newlySeen || newEpisodes) {
            watchEventRepository.save(WatchEvent.builder().user(user).media(media).watchedAt(Instant.now()).build());
        }
    }

    private void syncMarathons(User user, Media media, boolean wasSeen, Set<Integer> before, UserProgress progress) {
        boolean film = "FILM".equals(media.getType());
        boolean isSeen = user.getSeenMedia().contains(media);
        Set<Integer> after = Set.copyOf(progress.getWatchedEpisodes());
        if (film ? wasSeen == isSeen : before.equals(after)) return;
        LocalDate today = LocalDate.now();
        for (Marathon marathon : marathonRepository.findAllByUserOrderByStartDateAscIdAsc(user)) {
            boolean changed = false;
            for (MarathonItem item : marathon.getItems()) {
                if (!item.getMedia().getId().equals(media.getId())) continue;
                changed = true;
                if (film) {
                    item.setDone(isSeen);
                    item.setDoneDate(isSeen ? today : null);
                    continue;
                }
                after.stream().filter(ep -> !before.contains(ep)).forEach(ep -> {
                    item.getDoneEpisodes().add(ep);
                    item.getEpisodeDoneDates().put(ep, today);
                });
                before.stream().filter(ep -> !after.contains(ep)).forEach(ep -> {
                    item.getDoneEpisodes().remove(ep);
                    item.getEpisodeDoneDates().remove(ep);
                });
            }
            if (changed) marathonRepository.save(marathon);
        }
    }

    private UserProgress findOrCreateProgress(User user, Media media) {
        return progressRepository.findByUserAndMedia(user, media)
                .orElseGet(() -> UserProgress.builder().user(user).media(media).build());
    }

    private Set<Integer> allEpisodes(Media media) {
        return IntStream.rangeClosed(1, media.getEpisodes()).boxed().collect(Collectors.toSet());
    }

    private static void requireValidRating(Double rating) {
        if (rating != null && (rating < 0.5 || rating > 10 || rating * 2 != Math.floor(rating * 2))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Il voto deve andare da 0.5 a 10, a passi di 0.5");
        }
    }

    private static void requireReleased(Media media) {
        if (!EpisodeSchedule.isOut(media, EpisodeSchedule.today())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "\"" + media.getTitle() + "\" non è ancora uscito");
        }
    }

    private static void requireFullyOut(Media media) {
        if ("SERIE_TV".equals(media.getType()) && !EpisodeSchedule.isFullyOut(media, EpisodeSchedule.today())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Non tutti gli episodi di \"" + media.getTitle() + "\" sono già usciti: segna quelli che hai visto uno per uno");
        }
    }

    private static void requireEpisodeOut(Media media, Integer episode) {
        if (episode != null && !EpisodeSchedule.isEpisodeOut(media, episode, EpisodeSchedule.today())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "L'episodio " + episode + " non è ancora uscito");
        }
    }

    private User findUser(String userEmail) {
        return userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new RuntimeException("Utente non trovato"));
    }

    private Media findMedia(Long mediaId) {
        return mediaRepository.findById(mediaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Media non trovato"));
    }
}
