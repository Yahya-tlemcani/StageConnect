# StageConnect

StageConnect est une application web de **gestion des offres de stage et des candidatures**. L’étudiant postule à une offre avec son CV, le recruteur traite le dossier et l’administrateur gère les comptes et les entreprises. L’historique permet de retrouver les changements de statut, et les notifications renvoient vers les offres ou les candidatures concernées.

Projet JEE réalisé par **El Houti Tlémçani Yahya** et encadré par **Pr. Amane**.

## Fonctionnalités

| Profil | Parcours disponibles dans l’interface |
| --- | --- |
| **Étudiant** | S’inscrire, rechercher des offres publiées, déposer un CV PDF avec une lettre facultative, suivre ou retirer une candidature en cours. |
| **Recruteur** | Créer, modifier, publier et clôturer les offres de son entreprise. Examiner les candidatures reçues, télécharger les CV et mettre à jour les statuts. |
| **Administrateur** | Consulter les offres et les candidatures de la plateforme, ajouter ou modifier les entreprises, créer les utilisateurs et activer ou désactiver les comptes. |

Les trois profils disposent d’un tableau de bord adapté à leur périmètre. Les offres peuvent être filtrées par mot-clé, ville et type, avec des filtres supplémentaires selon le rôle. Les tableaux de bord présentent des compteurs, une répartition des candidatures par statut et une évolution sur les six derniers mois.

### Cycle d’une candidature

```text
Déposée → En cours d’étude → Entretien → Acceptée
```

Le recruteur peut refuser un dossier à chacune des trois étapes en cours, avec un motif obligatoire. L’étudiant peut retirer sa candidature tant qu’elle n’a pas atteint un état final. Un étudiant ne peut déposer qu’une candidature par offre. Le CV doit être un PDF de **5 Mo maximum**.

## Architecture

```mermaid
flowchart LR
    A["Angular · formulaires et navigation"] -->|"API REST · JSON, JWT et dépôt multipart"| B["Spring Boot · contrôles et règles métier"]
    B -->|"Spring Data JPA · JDBC"| C[("MySQL · données métier")]
    B --> D["Stockage serveur des CV PDF"]
```

| Couche | Technologies |
| --- | --- |
| Interface | Angular 22, TypeScript, RxJS, formulaires réactifs et Angular Router |
| Serveur | Java 21, Spring Boot 4.2, Spring MVC, Spring Security et JWT |
| Persistance | Spring Data JPA, Hibernate et MySQL Connector/J |
| Documentation de l’API | OpenAPI et Swagger UI |
| Tests de l’interface | Angular TestBed et Vitest |

```text
StageConnect/
├── backend/       API Spring, services métier et persistance
├── frontend/      Interface Angular et tests de navigation
└── docs/rapport/  Rapport de projet en LaTeX et PDF
```

## Démarrage local sous Windows

### 1. Préparer l’environnement

- **JDK 21** pour le backend. Le projet inclut le Maven Wrapper.
- **Node.js 26 et npm** pour le frontend. Le projet indique npm `11.20.0`.
- **MySQL** ou **MariaDB via XAMPP**, accessible par défaut sur le port `3306`.

Depuis un client SQL, crée la base `stageconnect` ou utilise une base existante dont ton compte applicatif a les droits de lecture et d’écriture, ainsi que les droits nécessaires à la création et à la mise à jour des tables en développement.

```sql
CREATE DATABASE IF NOT EXISTS stageconnect CHARACTER SET utf8mb4;
```

### 2. Configurer et lancer Spring

Dans `backend/`, crée un fichier `secrets.properties` avec tes propres valeurs. Ce fichier est ignoré par Git.

```properties
spring.datasource.username=VOTRE_UTILISATEUR
spring.datasource.password=VOTRE_MOT_DE_PASSE
app.jwt.secret=VOTRE_CLE_ALEATOIRE_D_AU_MOINS_32_OCTETS
```

La connexion par défaut est `jdbc:mysql://localhost:3306/stageconnect`. Si ton serveur utilise une autre adresse, ajoute la propriété `spring.datasource.url` dans le fichier de configuration local. Les CV sont enregistrés dans `stageconnect-data/cvs` sous le répertoire personnel du compte qui lance Java. La propriété `app.storage.cv-dir` permet de choisir un autre emplacement accessible en écriture.

Exécute ces commandes dans un premier terminal PowerShell ouvert à la racine du projet.

```powershell
Set-Location backend
.\mvnw.cmd spring-boot:run
```

Dans Eclipse, tu peux aussi lancer la classe `BackendApplication` avec `backend/` comme répertoire de travail, afin que Spring trouve `secrets.properties`.

### 3. Lancer Angular

Ouvre un second terminal PowerShell à la racine du projet, puis lance Angular.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd start
```

| Service | Adresse locale |
| --- | --- |
| Interface StageConnect | [http://localhost:4200](http://localhost:4200) |
| Préfixe de l’API REST | `http://localhost:8181/api` |
| Swagger UI | [http://localhost:8181/swagger-ui/index.html](http://localhost:8181/swagger-ui/index.html) |
| Description OpenAPI | [http://localhost:8181/v3/api-docs](http://localhost:8181/v3/api-docs) |

Lance les commandes Angular dans `frontend/`, où se trouve [`angular.json`](frontend/angular.json). Si tu modifies les ports, adapte aussi [l’adresse de l’API](frontend/src/app/core/api.config.ts) et l’origine autorisée par Spring. Par défaut, ouvre l’interface avec `localhost:4200`, qui correspond à l’origine configurée côté serveur.

## Scénario de démonstration

Au premier démarrage sur une base sans utilisateurs, le serveur crée des données de démonstration. Les boutons de la page de connexion permettent de préremplir un compte de chaque rôle.

1. **Administration.** Crée une entreprise de test, puis crée un recruteur rattaché à cette entreprise.
2. **Recrutement.** Connecte-toi avec ce compte, crée un brouillon avec une date limite future, modifie un champ puis publie l’offre.
3. **Étudiant.** Ouvre l’offre publiée et dépose une candidature avec un CV PDF fictif. Retrouve le dossier dans **Mes candidatures**.
4. **Recrutement.** Ouvre la notification, télécharge le CV et passe le dossier **En cours d’étude**.
5. **Étudiant.** Ouvre la notification de retour et vérifie le nouveau statut dans la fiche et l’historique.

## Principales ressources REST

| Ressource | Exemples d’utilisation |
| --- | --- |
| `/api/auth` | Connexion, inscription étudiante et profil de la session courante. |
| `/api/offers` | Catalogue paginé, consultation d’une offre et opérations de gestion. |
| `/api/applications` | Dépôt multipart, liste des dossiers, statut, historique et téléchargement du CV. |
| `/api/companies` et `/api/users` | Gestion des entreprises et des comptes. |
| `/api/notifications` | Liste personnelle, compteur des non-lues et marquage individuel ou global. |
| `/api/dashboard` | Indicateurs et séries selon le profil connecté. |

Dans Swagger, appelle `POST /api/auth/login` avec un compte de test, puis ajoute le JWT retourné dans **Authorize** avant d’appeler une ressource protégée. Le dépôt d’une candidature attend `offerId` et `cv`, avec `coverLetter` en option.

## Compilation et tests

Exécute ces commandes depuis `frontend/`.

```powershell
npm.cmd run build
npm.cmd test -- --watch=false
```

Les fichiers compilés pour le navigateur sont générés dans `frontend/dist/frontend/browser/`. La suite Angular couvre les routes, les formulaires, les transitions de candidature, les notifications et les tableaux de bord avec des réponses HTTP simulées. Le scénario de démonstration sert à vérifier les échanges avec Spring et la base locale.

## Rapport de projet

Le rapport présente les besoins, le modèle de données, les parcours par rôle et les vérifications. Il comprend des diagrammes d’architecture, de cycle de vie et de séquence.

- [Rapport PDF](docs/rapport/StageConnect.pdf)
- [Source LaTeX](docs/rapport/StageConnect.tex)
