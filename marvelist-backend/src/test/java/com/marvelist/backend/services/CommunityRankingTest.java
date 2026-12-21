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

    private static CommunityService.Top100Entry votes(long id, double average, long count) {
        return new CommunityService.Top100Entry(id, average, count, "FILM");
    }

    private static List<Long> ids(List<CommunityService.Top100Entry> ranking) {
        return ranking.stream().map(CommunityService.Top100Entry::mediaId).toList();
    }

    @Test
    void top100PrimaChiHaAlmenoCentoVotiPoiLeDecineSuccessive() {
        var ranking = CommunityService.sortTop100(List.of(votes(1L, 10, 1), votes(2L, 4, 300), votes(3L, 9.9, 95),
                votes(4L, 9.5, 92), votes(5L, 10, 4), votes(6L, 9.9, 35), votes(7L, 8, 8)), t -> 0.0);
        assertEquals(List.of(2L, 3L, 4L, 6L, 5L, 1L, 7L), ids(ranking));
    }

    @Test
    void top100NellaStessaFasciaAParitaDiVotoPassaChiHaPiuVotanti() {
        var ranking = CommunityService.sortTop100(List.of(votes(1L, 9, 91), votes(2L, 9, 98), votes(3L, 8, 99)), t -> 0.0);
        assertEquals(List.of(2L, 1L, 3L), ids(ranking));
    }

    @Test
    void top100AParitaDiVotoEVotantiDecideIlVotoTmdb() {
        Map<Long, Double> tmdb = Map.of(1L, 6.9, 2L, 7.8);
        var asked = new java.util.ArrayList<Long>();
        var ranking = CommunityService.sortTop100(List.of(votes(1L, 8, 10), votes(2L, 8, 10), votes(3L, 6, 10)),
                t -> { asked.add(t.mediaId()); return tmdb.get(t.mediaId()); });
        assertEquals(List.of(2L, 1L, 3L), ids(ranking));
        assertEquals(List.of(1L, 2L), asked.stream().sorted().toList());
    }

    @Test
    void top100RestanoICento() {
        var many = LongStream.rangeClosed(1, 130).mapToObj(i -> votes(i, 1 + i * 0.05, 6)).toList();
        assertEquals(100, CommunityService.sortTop100(many, t -> 0.0).size());
    }
}
