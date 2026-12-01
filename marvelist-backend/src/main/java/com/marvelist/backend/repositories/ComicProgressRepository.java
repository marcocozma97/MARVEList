package com.marvelist.backend.repositories;

import com.marvelist.backend.entities.ComicProgress;
import com.marvelist.backend.entities.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ComicProgressRepository extends JpaRepository<ComicProgress, Long> {
    List<ComicProgress> findAllByUser(User user);

    Optional<ComicProgress> findByUserAndComicKey(User user, String comicKey);
}
