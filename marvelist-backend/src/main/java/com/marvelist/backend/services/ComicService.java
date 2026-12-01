package com.marvelist.backend.services;

import com.marvelist.backend.entities.ComicProgress;
import com.marvelist.backend.entities.User;
import com.marvelist.backend.repositories.ComicProgressRepository;
import com.marvelist.backend.repositories.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class ComicService {

    private static final Pattern KEY = Pattern.compile("[a-z0-9-]{1,80}");

    public record ComicEntry(String comicKey, int percent, boolean readLater) {}

    public record ComicState(List<ComicEntry> items, String badge) {}

    public record ComicUpdate(Integer percent, Boolean readLater) {}

    private final ComicProgressRepository comicProgressRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public ComicState get(String email) {
        User user = findUser(email);
        return state(user);
    }

    @Transactional
    public ComicState update(String email, String comicKey, ComicUpdate request) {
        if (comicKey == null || !KEY.matcher(comicKey).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fumetto non valido");
        }
        User user = findUser(email);
        ComicProgress progress = comicProgressRepository.findByUserAndComicKey(user, comicKey)
                .orElseGet(() -> ComicProgress.builder().user(user).comicKey(comicKey).percent(0).readLater(false).build());
        if (request.percent() != null) progress.setPercent(Math.max(0, Math.min(100, request.percent())));
        if (request.readLater() != null) progress.setReadLater(request.readLater());
        if (progress.getPercent() == 0 && !progress.isReadLater()) {
            if (progress.getId() != null) comicProgressRepository.delete(progress);
        } else {
            progress.setUpdatedAt(Instant.now());
            comicProgressRepository.save(progress);
        }
        return state(user);
    }

    @Transactional
    public ComicState setBadge(String email, String character) {
        if (character != null && !KEY.matcher(character).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Personaggio non valido");
        }
        User user = findUser(email);
        user.setComicBadge(character);
        userRepository.save(user);
        return state(user);
    }

    private ComicState state(User user) {
        List<ComicEntry> items = comicProgressRepository.findAllByUser(user).stream()
                .map(p -> new ComicEntry(p.getComicKey(), p.getPercent(), p.isReadLater()))
                .toList();
        return new ComicState(items, user.getComicBadge());
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Utente non trovato"));
    }
}
