package com.marvelist.backend.controllers;

import com.marvelist.backend.auth.AuthenticationResponse;
import com.marvelist.backend.auth.AuthenticationService;
import com.marvelist.backend.auth.PasswordRequests;
import com.marvelist.backend.dto.UserProfileRequest;
import jakarta.validation.Valid;
import com.marvelist.backend.dto.UserProfileResponse;
import com.marvelist.backend.services.AccountDataService;
import com.marvelist.backend.services.TopTenService;
import com.marvelist.backend.services.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final AuthenticationService authenticationService;
    private final TopTenService topTenService;
    private final AccountDataService accountDataService;

    // Profilo dell'utente loggato (nickname e avatar)
    @GetMapping("/me")
    public ResponseEntity<UserProfileResponse> getMe(Authentication authentication) {
        return ResponseEntity.ok(userService.getProfile(authentication.getName()));
    }

    // Accetta la versione attuale dell'informativa sulla privacy
    @PostMapping("/me/privacy")
    public ResponseEntity<UserProfileResponse> acceptPrivacy(Authentication authentication) {
        return ResponseEntity.ok(userService.acceptPrivacy(authentication.getName()));
    }

    // Contatore degli utenti: solo per l'account ufficiale di MARVEList
    @GetMapping("/me/stats")
    public ResponseEntity<UserService.UserStats> getStats(Authentication authentication) {
        return ResponseEntity.ok(userService.getStats(authentication.getName()));
    }

    // Cambio password da loggati: risponde con un nuovo token, le altre sessioni vengono chiuse
    @PutMapping("/me/password")
    public ResponseEntity<AuthenticationResponse> changePassword(
            @Valid @RequestBody PasswordRequests.Change request, Authentication authentication) {
        return ResponseEntity.ok(authenticationService.changePassword(
                authentication.getName(), request.currentPassword(), request.newPassword()));
    }

    @GetMapping("/me/pending-users")
    public ResponseEntity<java.util.List<UserService.PendingUser>> getPendingUsers(Authentication authentication) {
        return ResponseEntity.ok(userService.getPendingUsers(authentication.getName()));
    }

    @PostMapping("/me/pending-users/{id}/activate")
    public ResponseEntity<Void> activatePendingUser(@PathVariable Long id, Authentication authentication) {
        userService.activatePendingUser(authentication.getName(), id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/me/pending-users/{id}")
    public ResponseEntity<Void> deletePendingUser(@PathVariable Long id, Authentication authentication) {
        accountDataService.deletePendingUser(authentication.getName(), id);
        return ResponseEntity.noContent().build();
    }

    public record PendingIdsRequest(java.util.List<Long> ids) {}

    public record PendingBulkResponse(int count) {}

    @PostMapping("/me/pending-users/activate")
    public ResponseEntity<PendingBulkResponse> activatePendingUsers(@RequestBody PendingIdsRequest request, Authentication authentication) {
        return ResponseEntity.ok(new PendingBulkResponse(userService.activatePendingUsers(authentication.getName(), request.ids())));
    }

    @PostMapping("/me/pending-users/delete")
    public ResponseEntity<PendingBulkResponse> deletePendingUsers(@RequestBody PendingIdsRequest request, Authentication authentication) {
        return ResponseEntity.ok(new PendingBulkResponse(accountDataService.deletePendingUsers(authentication.getName(), request.ids())));
    }

    @GetMapping("/me/top-ten")
    public ResponseEntity<TopTenService.TopTens> getTopTen(Authentication authentication) {
        return ResponseEntity.ok(topTenService.get(authentication.getName()));
    }

    @PutMapping("/me/top-ten")
    public ResponseEntity<TopTenService.TopTens> confirmTopTen(@RequestBody TopTenService.TopTenRequest request, Authentication authentication) {
        return ResponseEntity.ok(topTenService.confirm(authentication.getName(), request.order()));
    }

    @GetMapping("/nickname-available")
    public ResponseEntity<java.util.Map<String, Boolean>> nicknameAvailable(@RequestParam String name, Authentication authentication) {
        return ResponseEntity.ok(java.util.Map.of("available", userService.isNicknameAvailable(authentication.getName(), name)));
    }

    @PutMapping("/me")
    public ResponseEntity<UserProfileResponse> updateMe(@RequestBody UserProfileRequest request, Authentication authentication) {
        return ResponseEntity.ok(userService.updateProfile(authentication.getName(), request));
    }
}
