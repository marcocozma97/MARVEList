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

    private static CommunityService.RawVotes votes(long id, double average, long count) {
        return new CommunityService.RawVotes(id, average, count, "FILM");
    }

    private static List<Long> ids(List<CommunityService.Top100Entry> ranking) {
        return ranking.stream().map(CommunityService.Top100Entry::mediaId).toList();
    }

    private static List<CommunityService.Top100Entry> rank(List<CommunityService.RawVotes> titles) {
        return CommunityService.sortTop100(titles, 50, 9, t -> 0.0);
    }

    @Test
    void top100UnOttoSetteConPocoMenoDiCentoVotiSuperaUnCinqueOtto() {
        var ranking = rank(List.of(votes(1L, 5.8, 109), votes(2L, 8.7, 87), votes(3L, 7, 60)));
        assertEquals(List.of(2L, 3L, 1L), ids(ranking));
    }

    @Test
    void top100FinoANoveVotiSiVaDopoTuttiGliAltri() {
        var ranking = rank(List.of(votes(1L, 10, 1), votes(2L, 10, 9), votes(3L, 4, 300), votes(4L, 9.9, 10)));
        assertEquals(List.of(4L, 3L, 2L, 1L), ids(ranking));
    }

    @Test
    void top100MostraIlVotoRealeNonLoScore() {
        var ranking = rank(List.of(votes(1L, 8.66, 87), votes(2L, 5.8, 109)));
        assertEquals(8.7, ranking.get(0).average());
        assertEquals(87, ranking.get(0).count());
    }

    @Test
    void top100IlPesoSaleConIVotanti() {
        assertEquals(50, CommunityService.weightVotes(List.of(votes(1L, 8, 40), votes(2L, 8, 45), votes(3L, 8, 5)), 50, 9));
        assertEquals(1000, CommunityService.weightVotes(List.of(votes(1L, 8, 500), votes(2L, 8, 1000), votes(3L, 8, 4000)), 50, 9));
    }

    @Test
    void top100AParitaDiScorePassaChiHaPiuVotantiPoiTmdb() {
        Map<Long, Double> tmdb = Map.of(1L, 6.9, 2L, 7.8);
        var asked = new java.util.ArrayList<Long>();
        var ranking = CommunityService.sortTop100(List.of(votes(1L, 8, 40), votes(2L, 8, 40), votes(3L, 6, 40)), 50, 9,
                t -> { asked.add(t.mediaId()); return tmdb.get(t.mediaId()); });
        assertEquals(List.of(2L, 1L, 3L), ids(ranking));
        assertEquals(List.of(1L, 2L), asked.stream().sorted().toList());
    }

    @Test
    void top100PochiVotiSottoLaMediaNonSalgonoSopraTitoliVotatiDaTanti() {
        var ranking = rank(List.of(votes(1L, 7.5, 172), votes(2L, 6.1, 15),
                votes(3L, 8.6, 300), votes(4L, 8.6, 300), votes(5L, 8.6, 300)));
        assertEquals(List.of(3L, 4L, 5L, 1L, 2L), ids(ranking));
    }

    @Test
    void top100RestanoICento() {
        var many = LongStream.rangeClosed(1, 130).mapToObj(i -> votes(i, 1 + i * 0.05, 40)).toList();
        assertEquals(100, rank(many).size());
    }
}
