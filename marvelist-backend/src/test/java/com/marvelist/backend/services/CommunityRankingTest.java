package com.marvelist.backend.services;

import com.marvelist.backend.services.CommunityService.TopRated;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.stream.LongStream;

import static org.junit.jupiter.api.Assertions.assertEquals;

class CommunityRankingTest {

    @Test
    void aParitaDiVotoPassaSopraChiHaPiuVoti() {
        var ranking = CommunityService.sortTopRated(List.of(
                new TopRated(1L, 8.3, 20, "FILM"),
                new TopRated(2L, 9.0, 5, "FILM"),
                new TopRated(3L, 8.3, 50, "FILM")));

        assertEquals(List.of(2L, 3L, 1L), ranking.stream().map(TopRated::mediaId).toList());
    }

    @Test
    void restanoSoloIPrimiDieci() {
        var many = LongStream.rangeClosed(1, 15).mapToObj(i -> new TopRated(i, 5 + i * 0.1, 5, "FILM")).toList();
        var ranking = CommunityService.sortTopRated(many);

        assertEquals(10, ranking.size());
        assertEquals(15L, ranking.get(0).mediaId());
    }

    @Test
    void top100AParitaDiVotoEVotantiDecideIlVotoTmdb() {
        Map<Long, Double> tmdb = Map.of(1L, 6.9, 2L, 7.8, 3L, 7.1);
        var ranking = CommunityService.sortTop100(List.of(
                new TopRated(1L, 8.0, 3, "FILM"),
                new TopRated(2L, 8.0, 3, "FILM"),
                new TopRated(3L, 8.0, 4, "FILM"),
                new TopRated(4L, 9.0, 1, "FILM")), t -> tmdb.get(t.mediaId()));

        assertEquals(List.of(4L, 3L, 2L, 1L), ranking.stream().map(TopRated::mediaId).toList());
    }

    @Test
    void top100ChiedeIlVotoTmdbSoloPerGliExAequo() {
        var asked = new java.util.ArrayList<Long>();
        CommunityService.sortTop100(List.of(
                new TopRated(1L, 8.0, 3, "FILM"),
                new TopRated(2L, 8.0, 3, "FILM"),
                new TopRated(3L, 7.0, 3, "FILM")), t -> { asked.add(t.mediaId()); return 7.0; });

        assertEquals(List.of(1L, 2L), asked.stream().sorted().toList());
    }

    @Test
    void top100RestanoICento() {
        var many = LongStream.rangeClosed(1, 130).mapToObj(i -> new TopRated(i, 1 + i * 0.05, 1, "FILM")).toList();
        assertEquals(100, CommunityService.sortTop100(many, t -> 0.0).size());
    }
}
