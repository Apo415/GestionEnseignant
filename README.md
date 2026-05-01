# Gestion des Heures des Enseignants du Supérieur

Application web full-stack JavaScript pour la gestion des heures d'enseignement, du calcul des heures équivalentes, des heures complémentaires et des exports administratifs (PDF/Excel).

## Stack technique

### Backend

- Node.js `>= 18.0.0`
- Express `4.19.2`
- MySQL2 `3.9.7`
- JSON Web Token (`jsonwebtoken`) `9.0.2`
- Bcrypt `5.1.1`
- Helmet `7.1.0`
- CORS `2.8.5`
- Morgan `1.10.0`
- Express Rate Limit `8.3.2`
- Express Validator `7.1.0`
- ExcelJS `4.4.0`
- PDFKit `0.15.0`
- Nodemailer `8.0.5`
- Jest `30.3.0` (tests)
- Supertest `7.2.2` (tests API)

### Frontend

- React `18.3.1`
- React DOM `18.3.1`
- React Router DOM `6.22.3`
- Axios `1.14.0`
- Recharts `3.8.1`
- Lucide React `1.7.0`
- Vite `5.1.6`
- TailwindCSS `3.4.19`
- PostCSS `8.5.8`
- Autoprefixer `10.4.27`

## Prérequis

- Node.js `>= 18.0.0`
- MySQL `8.0+`
- npm ou yarn

## Installation rapide

### 1. Cloner le projet

```bash
git clone <URL_DU_REPO>
cd GestionHeures
```

### 2. Base de données

Exécuter les scripts SQL (MySQL Workbench ou terminal):

```sql
-- Commandes exactes à exécuter
mysql -u root -p < backend/database/schema.sql
mysql -u root -p gestion_heures < backend/database/seed.sql
```

Alternative (script Node intégré côté backend):

```bash
cd backend
npm run db:reset
```

### 3. Backend

```bash
cd backend
npm install
cp .env.example .env
# Remplir les variables dans .env
npm run dev
```

API disponible par défaut sur: `http://localhost:5000/api/v1`

### 4. Frontend

```bash
cd frontend
npm install
npm run dev
```

Application disponible sur: `http://localhost:5173` (ou port suivant disponible)

## Comptes de test

Comptes livrés par le `seed.sql` actuel:

| Login | Mot de passe | Rôle |
|---|---|---|
| admin | password123 | Administrateur |
| rh.konan | password123 | Service RH |
| ens.yao | password123 | Enseignant |
| ens.toure | password123 | Enseignant |

## Structure du projet

```text
GestionHeures/
├── backend/
│   ├── config/
│   │   ├── cors.js                  # Configuration CORS centralisée
│   │   ├── db.js                    # Connexion MySQL (pool + helpers)
│   │   └── resetDb.js               # Reset DB (schema + seed)
│   ├── controllers/                 # Logique métier par ressource
│   │   ├── auth.controller.js
│   │   ├── enseignants.controller.js
│   │   ├── matieres.controller.js
│   │   ├── heures.controller.js
│   │   ├── annees.controller.js
│   │   ├── departements.controller.js
│   │   ├── stats.controller.js
│   │   ├── exports.controller.js
│   │   ├── parametres.controller.js
│   │   └── utilisateurs.controller.js
│   ├── routes/                      # Définition des endpoints REST
│   ├── middlewares/                 # Auth, rôles, logs...
│   ├── utils/
│   │   ├── calculs.js               # Fonctions de calcul métier
│   │   ├── errorHandler.js          # Gestion globale des erreurs
│   │   └── emailNotification.js
│   ├── database/
│   │   ├── schema.sql               # Schéma SQL complet
│   │   └── seed.sql                 # Données de démo/tests
│   ├── scripts/
│   │   └── checkHealth.js           # Diagnostic backend/BDD
│   ├── tests/
│   │   ├── auth.test.js
│   │   ├── heures.test.js
│   │   └── calculs.test.js
│   ├── .env.example
│   ├── package.json
│   └── server.js                    # Point d'entrée Express
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── services/
│   │   └── utils/
│   │       └── errorHelper.js
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
├── CHECKLIST_LIVRAISON.md
└── README.md
```

## API — Endpoints principaux

Base URL: `/api/v1`

| Méthode | URL | Rôle requis |
|---|---|---|
| POST | `/auth/login` | Public |
| GET | `/auth/me` | Authentifié |
| PUT | `/auth/change-password` | Authentifié |
| GET | `/enseignants` | Admin, RH |
| GET | `/enseignants/:id` | Admin, RH, Enseignant (self) |
| POST | `/enseignants` | Admin |
| PUT | `/enseignants/:id` | Admin |
| DELETE | `/enseignants/:id` | Admin |
| GET | `/enseignants/:id/heures-resume` | Admin, RH, Enseignant (self) |
| GET | `/matieres` | Admin, RH, Enseignant |
| GET | `/matieres/:id` | Admin, RH, Enseignant |
| POST | `/matieres` | Admin, RH |
| PUT | `/matieres/:id` | Admin, RH |
| DELETE | `/matieres/:id` | Admin |
| POST | `/matieres/:id/enseignants` | Admin, RH |
| DELETE | `/matieres/:id/enseignants/:enseignantId` | Admin, RH |
| GET | `/heures` | Admin, RH, Enseignant (restreint) |
| GET | `/heures/:id` | Admin, RH, Enseignant (self) |
| POST | `/heures` | Admin, RH |
| PUT | `/heures/:id` | Admin, RH |
| DELETE | `/heures/:id` | Admin |
| GET | `/heures/stats/enseignants` | Admin, RH, Enseignant |
| GET | `/heures/stats/departements` | Admin, RH |
| GET | `/heures/stats/mois` | Admin, RH, Enseignant |
| GET | `/annees` | Authentifié |
| GET | `/annees/active` | Authentifié |
| GET | `/annees/:id` | Authentifié |
| POST | `/annees` | Admin |
| PATCH | `/annees/:id/set-active` | Admin |
| GET | `/annees/:anneeId/parametres` | Admin, RH |
| PUT | `/annees/:anneeId/parametres` | Admin |
| GET | `/departements` | Authentifié |
| GET | `/departements/:id` | Authentifié |
| POST | `/departements` | Admin |
| PUT | `/departements/:id` | Admin |
| DELETE | `/departements/:id` | Admin |
| GET | `/stats/dashboard` | Admin, RH |
| GET | `/stats/etat-paiement` | Admin, RH |
| GET | `/exports/fiche/:enseignantId` | Admin, RH, Enseignant (self) |
| GET | `/exports/etat-global` | Admin, RH |
| GET | `/exports/comptabilite` | Admin, RH |
| GET | `/utilisateurs` | Admin |
| GET | `/utilisateurs/logs` | Admin |
| GET | `/utilisateurs/:id` | Admin |
| POST | `/utilisateurs` | Admin |
| PUT | `/utilisateurs/:id` | Admin |
| POST | `/utilisateurs/:id/reset-password` | Admin |
| DELETE | `/utilisateurs/:id` | Admin |
| GET | `/health` | Public |

## Fonctionnalités implémentées

- [x] Authentification JWT (login, session, profil connecté)
- [x] Contrôle d'accès par rôles (Admin / RH / Enseignant)
- [x] Gestion des enseignants (CRUD)
- [x] Gestion des matières + affectation enseignant-matière
- [x] Gestion des départements (CRUD)
- [x] Gestion des années académiques + activation
- [x] Paramétrage des coefficients d'équivalence CM/TD/TP
- [x] Saisie et modification des heures effectuées
- [x] Calcul des heures équivalentes et complémentaires
- [x] Dashboard statistiques (global et agrégats)
- [x] Exports PDF (fiche individuelle, comptabilité)
- [x] Export Excel état global
- [x] Gestion des utilisateurs admin (CRUD + reset mot de passe)
- [x] Gestion d'erreurs centralisée backend
- [x] CORS centralisé et configurable via `.env`
- [x] Tests backend (auth, heures, calculs)
- [x] Script de vérification santé (`node backend/scripts/checkHealth.js`)

## Scripts utiles

### Backend

```bash
npm run dev       # Lancer API en développement (nodemon)
npm start         # Lancer API en mode production
npm test          # Lancer les tests Jest
npm run db:reset  # Recréer la base + seed
npm run lint      # Lint backend
```

### Frontend

```bash
npm run dev       # Lancer app React via Vite
npm run build     # Build production
npm run preview   # Prévisualiser le build
```

## Vérification finale

```bash
cd backend
node scripts/checkHealth.js
```

Sortie attendue: `Resume: 5/5 checks OK` puis `Sante backend: OK`.
