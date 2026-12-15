package com.marvelist.backend.dto;

import com.marvelist.backend.entities.EpisodePartial;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class ProgressResponse {
    private Long mediaId;
    private boolean seen;
    private boolean favorite;
    private boolean inWatchlist;
    private boolean watchLater; // "Guarda dopo": rimandato, saltato nelle maratone
    private boolean seenBefore;
    private Double rating;
    private Integer minutesWatched;
    private List<Integer> watchedEpisodes;
    private Map<Integer, EpisodePartial> partialEpisodes;
    private int seenCount; // volte in cui è stato visto per intero (0 se non visto)
    private Map<Integer, Integer> episodeRewatches; // volte in più per episodio (solo quelli rivisti)
}
