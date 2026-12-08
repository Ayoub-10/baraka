# Baraka — la solidarité, tracée

Plateforme web de coordination de la solidarité en Algérie : les **bénéficiaires** déclarent leurs besoins, les **donateurs** publient leurs dons, les **associations** valident, organisent la collecte et la distribution, et **chaque étape est tracée** de la publication à la remise.

Projet étudiant 2026-2027 — groupe Nebbak, Chami, Dahmani, Moualdi, Bouabdallah, Khelfaoui — tuteur : Yahiatene Youcef.

---

## Sommaire

1. [Architecture](#architecture)
2. [Fonctionnalités et règles de gestion](#fonctionnalités-et-règles-de-gestion)
3. [Prérequis](#prérequis)
4. [Lancement avec Docker](#lancement-avec-docker-recommandé)
5. [Lancement sans Docker](#lancement-sans-docker)
6. [Variables d'environnement](#variables-denvironnement)
7. [Tests](#tests)
8. [Documentation de l'API](#documentation-de-lapi)
9. [Comptes de démonstration](#comptes-de-démonstration)
10. [Organisation du code](#organisation-du-code)
11. [Gestion du code (Git)](#gestion-du-code-git)
12. [Points à valider par l'équipe](#points-à-valider-par-léquipe)

---

## Architecture

**Monolithe modulaire** (cahier des charges technique §2) : un backend unique Django découpé en modules, et un frontend React séparé qui le consulte via une API REST.

```
Navigateur (React + Tailwind)  ──HTTP/JSON──▶  API Django REST Framework  ──▶  PostgreSQL 16
        │  JWT (accès 30 min + rafraîchissement)        │
        └──────────── nginx (/api relayé) ──────────────┘
```

| Couche | Technologies |
|---|---|
| Backend | Python 3.12, Django 5.2 LTS, Django REST Framework 3.16, Simple JWT, django-filter, drf-spectacular |
| Base de données | PostgreSQL 16 (SQLite possible en développement rapide) |
| Frontend | React 19, React Router, Tailwind CSS 4, lucide-react, Vite — **issu de la maquette Figma Make** |
| Outillage | Docker Compose, pytest + pytest-django, GitHub Actions, Gunicorn, nginx |

Modules backend : `accounts`, `needs`, `donations`, `operations` (mise en relation + collecte/distribution), `tracking`, `notifications`, plus `dashboard` (indicateurs).

> **Note de version** : la maquette Figma Make utilise React 19 et Node 22. Nous avons conservé ces versions pour reprendre la maquette à l'identique ; le cahier des charges technique mentionne React 18 / Node 20 — à mettre à jour dans le document.

---

## Fonctionnalités et règles de gestion

| Réf. | Fonction | Où |
|---|---|---|
| FP1 | Inscription, connexion JWT, rôles (Donateur, Bénéficiaire, Association, Bénévole, Administrateur) | `accounts/`, pages Connexion / Inscription |
| FP2 | Déclaration d'un besoin (catégorie, description, quantité, localisation, urgence) | `needs/`, page *Déclarer un besoin* |
| FP3 | Publication d'un don (+ photo, disponibilité, date limite) | `donations/`, page *Publier un don* |
| FP4 | Consultation, recherche et filtres (catégorie, wilaya, urgence, statut), pagination | listes Besoins / Dons |
| FP5 | Mise en relation don ↔ besoin : proposition, acceptation, refus | `operations/services.py`, page *Mises en relation* |
| FP6 | Collectes et distributions : responsable, date, lieu, statut, bénévoles | `operations/`, pages *Suivi* |
| FP7 | Historique horodaté de chaque objet | `tracking/`, bloc *Traçabilité* sur chaque fiche |
| FP8 | Notifications dans la plateforme (+ e-mail optionnel) | `notifications/`, cloche et centre de notifications |
| FP9 | Validation des associations, modération, gestion des comptes | page *Administration* + admin Django |
| FP10 | Tableau de bord (besoins, dons, opérations par statut…) + export CSV | `dashboard/`, page *Administration* |

| Règle | Mise en œuvre |
|---|---|
| RG1 | Un besoin naît « déclaré » et n'est visible publiquement qu'après validation par une association validée ou l'admin |
| RG2 | 5 catégories ; un don et un besoin ne peuvent être reliés que s'ils sont de la même catégorie |
| RG3 | Date limite obligatoire pour la nourriture : sérialiseur **et** contrainte en base |
| RG4 | Seule une association validée par l'admin peut valider des besoins ou organiser une opération |
| RG5 | `StatusHistory` en ajout seul : ni modification ni suppression (ORM, API, admin Django en lecture seule) |
| RG6 | Coordonnées masquées dans les listes et pour les personnes non concernées ; révélées après acceptation d'une mise en relation |
| RG7 | Cycle de vie contrôlé : don *publié → réservé → collecté → distribué* ; besoin *déclaré → validé → partiellement couvert → couvert → clôturé* |
| FC8 | Quantités verrouillées en transaction (`select_for_update`) : aucune sur-affectation, contraintes `CHECK` en base |

**Parcours complet** : le bénéficiaire déclare → une association valide → un donateur propose son don → le bénéficiaire (ou l'association) accepte → l'association planifie une **collecte**, des bénévoles s'inscrivent → collecte terminée → **distribution** planifiée puis terminée → le besoin se clôture automatiquement. Chaque étape notifie les personnes concernées et s'inscrit dans l'historique.

**Interface** : français, anglais et arabe (écriture de droite à gauche), adaptée au mobile, libellés de formulaires explicites.

---

## Prérequis

- **Avec Docker** : Docker et Docker Compose.
- **Sans Docker** : Python 3.12, Node.js ≥ 22.22, PostgreSQL 16 (ou SQLite pour un essai rapide).

---

## Lancement avec Docker (recommandé)

```bash
cp .env.example .env          # puis modifier DJANGO_SECRET_KEY et POSTGRES_PASSWORD
docker compose up --build
```

- Application : <http://localhost:8080>
- API : <http://localhost:8080/api/> — documentation : <http://localhost:8080/api/docs/>
- Administration Django : <http://localhost:8080/admin/>

Avec `SEED_DEMO=1`, des comptes et des données de démonstration sont créés au premier démarrage.

---

## Lancement sans Docker

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows : .venv\Scripts\activate
pip install -r requirements.txt

# Essai rapide avec SQLite :
export DB_ENGINE=sqlite DJANGO_DEBUG=1
# ou PostgreSQL : définir POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_HOST

python manage.py migrate
python manage.py seed_demo            # comptes et données de démonstration
python manage.py createsuperuser      # facultatif
python manage.py runserver            # http://localhost:8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev                           # http://localhost:5173 (le proxy Vite relaie /api vers :8000)
```
# Login :
email : donateur@baraka.dz
password : Baraka2026!

---

## Variables d'environnement

Toutes les variables sont décrites dans [`.env.example`](.env.example). Les secrets ne sont **jamais** versionnés (`.env` est ignoré par Git).

| Variable | Rôle | Défaut |
|---|---|---|
| `DJANGO_SECRET_KEY` | Clé secrète Django | — (obligatoire en production) |
| `DJANGO_DEBUG` | Mode debug | `0` |
| `DJANGO_ALLOWED_HOSTS` | Domaines autorisés | `localhost,127.0.0.1` |
| `DJANGO_SECURE_SSL_REDIRECT` | Redirection HTTPS + cookies sécurisés + HSTS | `1` hors debug |
| `DB_ENGINE` | `postgres` ou `sqlite` | `postgres` |
| `POSTGRES_*` | Connexion PostgreSQL | — |
| `JWT_ACCESS_MINUTES` / `JWT_REFRESH_DAYS` | Durée des jetons | `30` / `7` |
| `CORS_ALLOWED_ORIGINS` | Origines du frontend | `http://localhost:5173` |
| `EMAIL_NOTIFICATIONS_ENABLED` | Envoi d'e-mails en plus des notifications | `0` |
| `SEED_DEMO` | Données de démo au démarrage Docker | `0` |
| `VITE_API_URL` (frontend) | URL de l'API vue par le navigateur | `/api` |

---

## Tests

```bash
cd backend
pytest                                 # SQLite en mémoire
TEST_DB=postgres pytest                # contre PostgreSQL (variables POSTGRES_* requises)
python manage.py makemigrations --check --dry-run   # vérifie que les migrations sont à jour
```

Les tests couvrent en priorité l'authentification, les permissions par rôle et la traçabilité, ainsi que chacune des règles RG1 à RG7 (`backend/tests/`). La CI GitHub Actions (`.github/workflows/ci.yml`) lance les tests sur PostgreSQL et le build du frontend à chaque push / pull request sur `main` et `develop`.

---

## Documentation de l'API

Générée automatiquement (OpenAPI 3) par drf-spectacular :

- Swagger UI : `/api/docs/` — ReDoc : `/api/redoc/` — schéma brut : `/api/schema/` (importable dans Postman)

Principaux endpoints :

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register/` | Inscription (renvoie les jetons) |
| POST | `/api/auth/token/` · `/api/auth/token/refresh/` | Connexion · rafraîchissement |
| GET/PATCH | `/api/auth/me/` | Profil ; `POST /api/auth/me/password/` |
| GET/POST | `/api/needs/` | Besoins (filtres `category`, `wilaya`, `urgency`, `status`, `mine`, `open`, `search`) |
| POST | `/api/needs/{id}/validate/` · `reject/` · `close/` · `moderate/` | Cycle de vie du besoin |
| GET/POST | `/api/donations/` | Dons (filtres `category`, `wilaya`, `status`, `mine`, `available`) |
| POST | `/api/donations/{id}/cancel/` · `moderate/` | Annulation, modération |
| GET/POST | `/api/matches/` | Mises en relation (`?box=incoming|outgoing`) |
| POST | `/api/matches/{id}/accept/` · `refuse/` · `cancel/` | Décision |
| GET/POST | `/api/operations/` | Collectes et distributions |
| POST | `/api/operations/{id}/start/` · `complete/` · `cancel/` · `join/` · `leave/` | Cycle de vie, bénévoles |
| GET | `/api/{needs,donations,matches,operations}/{id}/history/` | Historique d'un objet |
| GET | `/api/notifications/` · `unread-count/` ; POST `read-all/`, `{id}/read/` | Notifications |
| GET | `/api/me/summary/` · `/api/stats/public/` · `/api/admin/stats/` | Tableaux de bord |
| GET/PATCH | `/api/auth/admin/users/` · `/api/auth/admin/associations/{id}/validate/` | Administration |
| GET | `/api/history/` | Journal global (admin, lecture seule) |

---

## Comptes de démonstration

Créés par `python manage.py seed_demo` (mot de passe commun : **`Baraka2026!`**) :

| E-mail | Rôle |
|---|---|
| `admin@baraka.dz` | Administrateur (accès aussi à `/admin/`) |
| `asso@baraka.dz` | Association validée « El Baraka Boumerdès » |
| `amel@baraka.dz` | Association **non** validée (montre RG4) |
| `donateur@baraka.dz` | Donateur |
| `beneficiaire@baraka.dz`, `famille@baraka.dz` | Bénéficiaires |
| `benevole@baraka.dz` | Bénévole |

> À ne jamais utiliser en production : la commande refuse de s'exécuter hors `DEBUG` sans `--force`.

---

## Organisation du code

```
baraka/
├── backend/
│   ├── config/            réglages, URLs, WSGI
│   ├── common/            catégories, wilayas, permissions par rôle, règles RG6
│   ├── accounts/          utilisateur (e-mail), rôles, fiche association
│   ├── needs/             besoins
│   ├── donations/         dons
│   ├── operations/        mise en relation (Match) + collectes/distributions ; services.py = règles métier
│   ├── tracking/          historique en ajout seul (RG5) + transitions autorisées (RG7)
│   ├── notifications/     notifications plateforme + e-mail optionnel
│   ├── dashboard/         indicateurs, jetons, commande seed_demo
│   └── tests/             pytest-django
├── frontend/
│   └── src/
│       ├── components/    AppShell (barre latérale), cartes, formulaires, historique…
│       ├── pages/         une page par écran de la maquette
│       ├── i18n/          fr.ts (référence), en.ts, ar.ts
│       └── lib/           client API (JWT), authentification, types
├── docker-compose.yml
└── .github/workflows/ci.yml
```

---

## Gestion du code (Git)

- `main` : version stable et démontrable, jamais modifiée directement.
- `develop` : intégration des fonctionnalités terminées.
- `feature/<nom>` : une branche par fonctionnalité (ex. `feature/declaration-besoin`), créée depuis `develop` et fusionnée par pull request relue par un autre membre.
- Messages de commit courts et explicites ; Python formaté avec **black** (`black .` dans `backend/`), PEP 8 vérifié par **flake8**.

Après une modification de modèle : `python manage.py makemigrations` puis commiter le fichier de migration.

---

## Points à valider par l'équipe

- **Cadre légal (FC3)** : la loi algérienne n° 18-07 du 10 juin 2018 relative à la protection des personnes physiques dans le traitement des données à caractère personnel est la référence probable — à confirmer et citer précisément dans le cahier des charges.
- **Wilayas** : la liste comprend les 69 wilayas (loi n° 26-06 du 4 avril 2026) ; elle est centralisée dans `backend/common/choices.py` et `frontend/src/lib/wilayas.ts`.
- **Jetons Baraka** : présents dans la maquette Figma mais pas dans la liste FP1–FP10. Ils sont implémentés comme reconnaissance symbolique, calculée à partir des actions tracées (aucune valeur monétaire, aucun paiement — conformément au périmètre). À valider avec le tuteur, ou à retirer.
- **Hébergement Vercel** : Vercel peut héberger le frontend (`frontend/`, commande `npm run build`, dossier `dist`, variable `VITE_API_URL` pointant vers l'API). Le backend Django + PostgreSQL doit être hébergé ailleurs (Render, Railway, VPS…), Vercel n'étant pas adapté à un serveur Django avec base de données.
