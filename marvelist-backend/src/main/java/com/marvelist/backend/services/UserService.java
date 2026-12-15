package com.marvelist.backend.services;

import com.marvelist.backend.auth.AuthenticationService;
import com.marvelist.backend.auth.PrivacyPolicy;
import com.marvelist.backend.dto.UserProfileRequest;
import com.marvelist.backend.dto.UserProfileResponse;
import com.marvelist.backend.entities.NicknameClaim;
import com.marvelist.backend.entities.User;
import com.marvelist.backend.repositories.FollowRepository;
import com.marvelist.backend.repositories.NicknameClaimRepository;
import com.marvelist.backend.repositories.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class UserService {

    public static final Duration NICKNAME_COOLDOWN = Duration.ofDays(30);
    // Account ufficiale di MARVEList: ha l'avatar esclusivo e i suoi commenti restano in cima
    public static final String OFFICIAL_EMAIL = "marvelist.app@gmail.com";
    static final String WATCHER_AVATAR = "watcher";
    private static final DateTimeFormatter IT_DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy").withZone(ZoneId.of("Europe/Rome"));

    private final UserRepository userRepository;
    private final FollowRepository followRepository;
    private final NicknameClaimRepository claimRepository;

    // Accettazione dell'informativa sulla privacy dalla finestra mostrata dopo l'accesso
    @Transactional
    public UserProfileResponse acceptPrivacy(String email) {
        User user = findUser(email);
        user.setPrivacyAcceptedVersion(PrivacyPolicy.CURRENT_VERSION);
        user.setPrivacyAcceptedAt(Instant.now());
        return toResponse(userRepository.save(user));
    }

    public UserProfileResponse getProfile(String email) {
        return toResponse(findUser(email));
    }

    public static boolean isOfficial(User user) {
        return OFFICIAL_EMAIL.equalsIgnoreCase(user.getEmail());
    }

    public record UserStats(long active, long pending, long watching) {}

    public record PendingUser(Long id, String name, String surname, String email, boolean knownDomain, LocalDateTime lastMailAt) {}

    @Value("${application.verification.expiration-hours}")
    private long verificationExpirationHours;

    @Transactional(readOnly = true)
    public List<PendingUser> getPendingUsers(String email) {
        requireOfficial(email);
        return userRepository.findByEnabledOrderByIdDesc(false).stream()
                .map(u -> new PendingUser(
                        u.getId(),
                        u.getName(),
                        u.getSurname(),
                        u.getEmail(),
                        AuthenticationService.TRUSTED_DOMAINS.contains(u.getEmail().substring(u.getEmail().indexOf('@') + 1).toLowerCase(Locale.ROOT)),
                        u.getVerificationTokenExpiresAt() != null ? u.getVerificationTokenExpiresAt().minusHours(verificationExpirationHours) : null))
                .toList();
    }

    @Transactional
    public void activatePendingUser(String email, Long id) {
        requireOfficial(email);
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Utente non trovato"));
        if (!Boolean.FALSE.equals(user.getEnabled())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "L'account è già attivo");
        }
        user.setEnabled(true);
        userRepository.save(user);
    }

    // Attiva in un colpo tutte le richieste scelte: quelle già attive vengono saltate
    @Transactional
    public int activatePendingUsers(String email, List<Long> ids) {
        requireOfficial(email);
        if (ids == null || ids.isEmpty()) return 0;
        List<User> users = userRepository.findAllById(ids).stream()
                .filter(u -> Boolean.FALSE.equals(u.getEnabled()))
                .toList();
        users.forEach(u -> u.setEnabled(true));
        userRepository.saveAll(users);
        return users.size();
    }

    private void requireOfficial(String email) {
        if (!isOfficial(findUser(email))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Riservato all'account di MARVEList");
        }
    }

    // Numeri sugli iscritti, visibili solo all'account ufficiale
    @Transactional(readOnly = true)
    public UserStats getStats(String email) {
        if (!isOfficial(findUser(email))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Riservato all'account di MARVEList");
        }
        return new UserStats(userRepository.countActive(), userRepository.countByEnabled(false),
                userRepository.countActiveWithSeenMedia());
    }

    public static String nicknameKey(String nickname) {
        return nickname.strip().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    @Transactional(readOnly = true)
    public boolean isNicknameAvailable(String email, String nickname) {
        if (nickname == null || nickname.isBlank()) return false;
        User user = findUser(email);
        return claimRepository.findByNicknameKey(nicknameKey(nickname))
                .map(claim -> claim.getUser().getId().equals(user.getId()))
                .orElse(true);
    }

    @Transactional
    public UserProfileResponse updateProfile(String email, UserProfileRequest request) {
        User user = findUser(email);

        if (request.getNickname() != null) {
            String nickname = request.getNickname().strip().replaceAll("\\s+", " ");
            if (nickname.length() < 2 || nickname.length() > 30) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Il nickname deve avere tra 2 e 30 caratteri");
            }
            Instant now = Instant.now();
            Instant changedAt = user.getNicknameChangedAt();
            if (changedAt == null || !nickname.equals(user.displayName())) {
                if (changedAt != null && now.isBefore(changedAt.plus(NICKNAME_COOLDOWN))) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "Potrai cambiare di nuovo il nickname dal " + IT_DATE.format(changedAt.plus(NICKNAME_COOLDOWN)));
                }
                String key = nicknameKey(nickname);
                var claim = claimRepository.findByNicknameKey(key);
                if (claim.isPresent() && !claim.get().getUser().getId().equals(user.getId())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Il nickname \"" + nickname + "\" è già di un altro utente: scegline un altro");
                }
                if (claim.isEmpty()) {
                    claimRepository.save(NicknameClaim.builder().nicknameKey(key).user(user).claimedAt(now).build());
                }
                user.setNickname(nickname);
                user.setNicknameChangedAt(now);
                user.setNicknameReminderSent(false);
            }
        }

        if (request.getAvatar() != null) {
            // Solo ID semplici degli avatar predefiniti (es. "shield"), niente URL esterni
            if (!request.getAvatar().matches("^[a-z0-9-]{1,30}$")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Avatar non valido");
            }
            if (WATCHER_AVATAR.equals(request.getAvatar()) && !isOfficial(user)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Avatar non disponibile");
            }
            user.setAvatarUrl(request.getAvatar());
        }

        return toResponse(userRepository.save(user));
    }

    private UserProfileResponse toResponse(User user) {
        return UserProfileResponse.builder()
                .id(user.getId())
                .name(user.getName())
                .surname(user.getSurname())
                .email(user.getEmail())
                .nickname(user.getNickname() != null && !user.getNickname().isBlank() ? user.getNickname() : user.getName())
                .avatar(user.getAvatarUrl())
                .followers(followRepository.countByFollowed(user))
                .following(followRepository.countByFollower(user))
                .nicknameChosen(user.getNicknameChangedAt() != null)
                .nicknameChangeableFrom(nextNicknameChange(user))
                .official(isOfficial(user))
                .privacyAccepted(PrivacyPolicy.CURRENT_VERSION.equals(user.getPrivacyAcceptedVersion()))
                .build();
    }

    private static Instant nextNicknameChange(User user) {
        if (user.getNicknameChangedAt() == null) return null;
        Instant next = user.getNicknameChangedAt().plus(NICKNAME_COOLDOWN);
        return Instant.now().isBefore(next) ? next : null;
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Utente non trovato"));
    }
}
