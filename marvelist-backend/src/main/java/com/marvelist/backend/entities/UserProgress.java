package com.marvelist.backend.entities;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

// Progresso personale di un utente su un titolo: minuti visti (film), episodi visti (serie) e voto
@Entity
@Table(name = "user_progress", uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "media_id"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserProgress {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "media_id", nullable = false)
    private Media media;

    private Double rating; // Da 0.5 a 10 (mezzi voti inclusi), null se non votato

    @Builder.Default
    private Integer minutesWatched = 0;

    @Builder.Default
    @ElementCollection
    @CollectionTable(name = "user_progress_episodes", joinColumns = @JoinColumn(name = "progress_id"))
    @Column(name = "episode_number")
    private Set<Integer> watchedEpisodes = new HashSet<>();

    @Builder.Default
    @ElementCollection
    @CollectionTable(name = "user_progress_partial_episodes", joinColumns = @JoinColumn(name = "progress_id"))
    @MapKeyColumn(name = "episode_number")
    private Map<Integer, EpisodePartial> partialEpisodes = new HashMap<>();

    // Volte in più in cui un film (o una serie senza numero di episodi) è stato rivisto: visto 3 volte = 2
    @Builder.Default
    private Integer rewatches = 0;

    // Volte in più in cui ogni episodio è stato rivisto; la serie intera conta quanto il suo episodio meno rivisto
    @Builder.Default
    @ElementCollection
    @CollectionTable(name = "user_progress_episode_rewatches", joinColumns = @JoinColumn(name = "progress_id"))
    @MapKeyColumn(name = "episode_number")
    @Column(name = "rewatches")
    private Map<Integer, Integer> episodeRewatches = new HashMap<>();

    // Ultimo aggiornamento dei progressi (episodi, minuti, visto): ordina "Continua a guardare"
    private Instant updatedAt;

    // Un film iniziato o una serie con almeno un episodio visto
    public boolean isStarted() {
        return (minutesWatched != null && minutesWatched > 0) || !watchedEpisodes.isEmpty() || !partialEpisodes.isEmpty();
    }

    public int rewatchCount() {
        return rewatches == null ? 0 : rewatches;
    }

    public int episodeRewatchCount(int episode) {
        return episodeRewatches.getOrDefault(episode, 0);
    }
}
