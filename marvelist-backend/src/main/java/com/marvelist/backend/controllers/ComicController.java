package com.marvelist.backend.controllers;

import com.marvelist.backend.services.ComicService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/comics")
@RequiredArgsConstructor
public class ComicController {

    private final ComicService comicService;

    public record BadgeRequest(String character) {}

    @GetMapping("/progress")
    public ResponseEntity<ComicService.ComicState> getProgress(Authentication authentication) {
        return ResponseEntity.ok(comicService.get(authentication.getName()));
    }

    @PutMapping("/progress/{comicKey}")
    public ResponseEntity<ComicService.ComicState> updateProgress(@PathVariable String comicKey, @RequestBody ComicService.ComicUpdate request,
                                                                  Authentication authentication) {
        return ResponseEntity.ok(comicService.update(authentication.getName(), comicKey, request));
    }

    @PutMapping("/badge")
    public ResponseEntity<ComicService.ComicState> setBadge(@RequestBody BadgeRequest request, Authentication authentication) {
        return ResponseEntity.ok(comicService.setBadge(authentication.getName(), request.character()));
    }
}
