package ma.stageconnect.backend.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import ma.stageconnect.backend.exception.BusinessRuleException;
import ma.stageconnect.backend.exception.ResourceNotFoundException;

@Service
public class FileStorageService {

    private static final long MAX_SIZE = 5L * 1024 * 1024;
    private final Path root;

    public FileStorageService(@Value("${app.storage.cv-dir:}") String configuredDir) throws IOException {
        Path dir = (configuredDir == null || configuredDir.isBlank())
                ? Paths.get(System.getProperty("user.home"), "stageconnect-data", "cvs")
                : Paths.get(configuredDir);
        this.root = dir.toAbsolutePath().normalize();
        Files.createDirectories(root);
    }

    // Retourne le nom généré (jamais le nom envoyé par l'utilisateur : pas de risque de path traversal)
    public String storePdf(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessRuleException("Le CV est obligatoire.");
        }
        if (file.getSize() > MAX_SIZE) {
            throw new BusinessRuleException("Le CV ne doit pas dépasser 5 Mo.");
        }
        try {
            byte[] content = file.getBytes();
            // On vérifie le contenu réel (signature %PDF-), pas seulement l'extension ou le type déclaré
            if (!isPdf(content)) {
                throw new BusinessRuleException("Le CV doit être un fichier PDF valide.");
            }
            String name = UUID.randomUUID() + ".pdf";
            Files.write(root.resolve(name), content);
            return name;
        } catch (IOException e) {
            throw new IllegalStateException("Impossible d'enregistrer le fichier.", e);
        }
    }

    public byte[] load(String name) {
        Path path = root.resolve(name).normalize();
        if (!path.startsWith(root) || !Files.exists(path)) {
            throw new ResourceNotFoundException("Fichier introuvable sur le serveur.");
        }
        try {
            return Files.readAllBytes(path);
        } catch (IOException e) {
            throw new IllegalStateException("Impossible de lire le fichier.", e);
        }
    }

    public void delete(String name) {
        try {
            Files.deleteIfExists(root.resolve(name).normalize());
        } catch (IOException ignored) {
            // nettoyage au mieux : un fichier orphelin n'est pas bloquant
        }
    }

    private boolean isPdf(byte[] c) {
        return c.length > 5 && c[0] == '%' && c[1] == 'P' && c[2] == 'D' && c[3] == 'F' && c[4] == '-';
    }
}