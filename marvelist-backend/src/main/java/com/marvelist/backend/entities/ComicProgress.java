package com.marvelist.backend.entities;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "comic_progress", uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "comic_key"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ComicProgress {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "comic_key", nullable = false, length = 80)
    private String comicKey;

    @Column(nullable = false)
    private Integer percent;

    @Column(name = "read_later", nullable = false)
    private boolean readLater;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
