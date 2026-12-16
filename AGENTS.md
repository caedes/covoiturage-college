# AGENTS.md

Consignes pour les agents de code (Claude Code, Codex, Cursor…) travaillant sur ce dépôt.

## Le projet

Covoiturage collège — application d'entraide entre parents pour organiser les trajets
domicile ↔ collège. Le dépôt contient le socle technique, la porte d'authentification et
le planning de la semaine. Les parents peuvent désormais prendre, reprendre et annuler un
trajet. Ils règlent aussi la présence, les trajets et la permanence de leurs propres
enfants. Un compte enfant ouvre un écran dédié, en lecture seule, qui dit qui l'emmène.

## Commandes

Le tableau complet est dans le [README](./README.md#commandes). Celles qui comptent
avant de pousser :

```bash
npm run lint         # Biome, lint et formatage
npm run build        # typecheck puis build de production
npm test             # suite de tests, une passe
npm run test:rules   # règles Firestore contre l'émulateur (Java requis)
npm run test:e2e     # tests de non-régression Playwright (Java requis)
```

## Worktrees

Un worktree créé par Orca est prêt à l'emploi : Orca y copie les fichiers listés dans
`.worktreeinclude` (`.env.local`, `data/import.json`, `node_modules`) et lie par lien
symbolique les dossiers de `worktree.sharedDirectories` dans `orca.yaml` (`.netlify`,
`.superpowers`). Une entrée doit être ignorée par git et écrite en chemin littéral, sans
motif. Worktrunk lit le même `.worktreeinclude` avec `wt step copy-ignored`.

## Architecture

- **Socle** — React 19 sur Vite 8, TypeScript en mode strict.
- **Routage** — `react-router` v8, table de routes déclarative dans `src/routes/routes.tsx`.
- **UI** — Tailwind v4 et shadcn, thème « Trajets collège » dans `src/index.css` (clair
  uniquement, jetons `success`, `warning`, `child-1` à `child-3`, police `font-heading`).
  Les composants shadcn se génèrent avec `npx shadcn@latest add <nom>` dans
  `src/components/atoms/ui/` ; ils sont exclus de la couverture et ne se modifient pas à
  la main sans raison. Vérifier après génération que `cn` est importé de `@/lib/utils` :
  la CLI l'a déjà résolu vers un paquet npm homonyme.
  La navigation est une barre fixée en bas (`organisms/BottomNav`) : « Aujourd'hui », un
  simple lien vers `/` sans état actif, et le menu du compte. Les éléments fixés en bas (la
  barre, le bandeau du récapitulatif, la marge basse de `main`, l'alerte d'échec) s'alignent
  sur `--bottom-nav-height` et `--recap-band-height` (hauteur réservée au bandeau) et sur les
  zones sûres (`viewport-fit=cover`) ; la règle `scroll-padding` de `html` empêche le focus
  clavier de passer sous la barre et le bandeau. « Aujourd'hui »
  remet le planning sur le jour courant parce que `PlanningPage` réagit à chaque nouvelle
  clé de navigation (`location.key`).
- **Atomic Design** — `src/components/` est rangé en `atoms`, `molecules`, `organisms`,
  `templates`, `pages`. Un fichier importe son niveau ou un niveau inférieur, jamais un
  niveau supérieur ; sous les pages, aucun import de valeur depuis `src/auth/` ou
  `src/planning/` — les composants ne reçoivent que des props. Aucun composant n'importe
  Firebase. `src/components/architecture.test.ts` vérifie ces trois règles.
- **Authentification** — connexion Google via Firebase Auth, par redirection
  (`signInWithRedirect`, résultat lu une fois par `completeSignIn`). `authDomain` est le
  domaine de l'application en production : `/__/auth` et `/__/firebase` sont relayés vers
  `firebaseapp.com` par `public/_redirects`. Le serveur de développement tourne sur les
  émulateurs (mode `development`, http, port 5173) : l'émulateur Auth sert sa propre page
  de connexion Google, sans relais. Le domaine ne connaît que les ports
  déclarés dans `src/auth/ports.ts` (`AuthPort`, `MemberRepository`) ; les adaptateurs
  Firebase vivent dans `src/firebase/`. Une fonctionnalité qui a besoin de l'identité
  passe par un port, jamais par le SDK Firebase directement.
- **Autorisation** — l'accès est réservé aux membres inscrits : la fiche
  `members/{email}` fait foi. Membres lisent `timetables`, `carpools` et `childDays`.
  `carpools` s'écrit par son seul conducteur (création, reprise en nommant le
  conducteur remplacé, annulation) sur un jour non verrouillé (D 22:00 UTC) et à
  14 jours au plus. `childDays` s'écrit par un parent de l'enfant (`childId` dans ses
  `childIds`), à son nom (`updatedByUid`), dans les mêmes bornes, et ne se supprime
  jamais ; il porte aussi les horaires modifiés du jour, choisis parmi les sonneries
  (`bellTimes`) de l'emploi du temps. Aucune autre écriture cliente : `timetables` et
  `members` par `scripts/import.ts` (SDK Admin) uniquement. Les autres collections
  naissent fermées.
- **Import** — `members` et `timetables` ne s'écrivent que par `scripts/import.ts` (SDK
  Admin, clé de compte de service hors du dépôt). La logique vit en fonctions pures dans
  `scripts/import/`, testées ; le point d'entrée lit, appelle `planImport` et applique.
  Les données réelles (`data/*.json`) sont ignorées par Git : aucun exemple du dépôt ne
  doit contenir de vrai prénom, de vraie adresse ni de vrai horaire. Le fichier porte
  `sonneries: { entrees, sorties }` ; en ajouter à l'emploi du temps en vigueur impose
  d'importer une nouvelle version avec un `valableDu` postérieur.
- **Planning** — `src/planning/` calcule la semaine en fonctions pures, sans React ni
  Firebase : `buildWeek` assemble les jours, les trajets Aller et Retour, les offres de
  permanence, les statuts et le récapitulatif. Le domaine ne manipule que des chaînes
  `AAAA-MM-JJ` et `HH:MM` ; `parisToday` et `parisTime` (`src/planning/dates.ts`) sont les seules lectures de
  l'horloge du projet, partagée avec le script d'import. Le calendrier des vacances
  (`holidays.ts`) se met à jour chaque année avec l'import.
  `PlanningPage` et `ChildPage` (`src/components/pages/`) sont les seuls composants qui
  lisent le port `PlanningRepository` (`src/planning/ports.ts`) ; `buildWeek` est appelé par
  `PlanningPage` et par `src/planning/childView.ts` ; le port et
  l'horloge sont injectés par `PlanningProvider`, comme les ports d'authentification.
  Les tests passent par `renderRoute(path, { planning, now })` et les faux de
  `src/test/fakePlanning.ts`.
  `HomePage` aiguille `/` selon le rôle : un parent voit `PlanningPage`, un compte enfant
  voit `ChildPage` (écran en lecture seule, `docs/superpowers/specs/2026-12-16-ecran-enfants-design.md`).
  `ChildPage` lit `PlanningRepository` sur `[aujourd'hui, aujourd'hui + 15 jours]`.
  `src/planning/childView.ts` choisit le jour affiché avec `buildWeek` : le prochain jour
  utile, avec bascule une heure après le trajet retour de l'enfant. Les textes sont dans
  `src/lib/childLabels.ts`.
- **Environnement** — les variables sont validées par Zod dans `src/env.ts` ; toute
  nouvelle variable passe par ce schéma plutôt que par un accès direct à `import.meta.env`. Seule
  exception : `src/firebase/app.ts` lit `import.meta.env.MODE`, que Vite remplace par une
  constante au build, pour que le branchement sur les émulateurs (modes `development` et
  `e2e`) disparaisse du bundle de production. En mode `development`, `parseEnv` refuse tout
  projet qui ne commence pas par `demo-` : un `.env.development.local` ou une variable
  `VITE_FIREBASE_*` du shell, qui passent tous deux avant `.env.development` (versionné),
  bloquent le démarrage s'ils visent la production.
- **Installable** — manifeste `public/manifest.webmanifest`, icônes générées par
  `npm run icons` à partir de `public/icons/car.svg` (Noto Emoji, Apache 2.0). L'écran de
  démarrage est en HTML dans `index.html` (classe `splash`), repris par `SplashScreen`.
  **Aucun service worker**, volontairement : l'application ne doit jamais servir une
  information périmée (`src/installable.test.ts` le vérifie).
- **Tests** — Vitest et Testing Library sur jsdom. `src/test/renderRoute.tsx` monte la
  vraie table de routes, `src/test/renderWithAuth.tsx` et `src/test/fakeAuth.ts`
  fournissent des doubles : les tests ne touchent jamais Firebase. Les règles Firestore
  ont leur propre suite, jouée contre l'émulateur (`tests/firestore.rules.test.ts`).
  Les tests de non-régression (`e2e/`, Playwright) pilotent le build `e2e`, branché sur
  les émulateurs Auth et Firestore (`npm run test:e2e`).
- **Qualité** — Biome pour le lint et le format, appliqué aux fichiers stagés par le
  hook `pre-commit` (Husky). La suite de tests n'est pas lancée au commit.
- **Versions et livraison** — SemVer, géré par Release Please (job `release` après
  `verify`) : une PR de release regroupe les PR fusionnées et propose la version. La
  fusionner crée tag, release GitHub et `CHANGELOG.md`, puis déploie. Un merge ordinaire
  ne déploie rien. La version (`__APP_VERSION__`, lue par `src/lib/version.ts`) s'affiche
  à droite du titre par `molecules/AppTitle`, en lien vers la release GitHub. Le type de
  commit fait la version : `feat`/`fix` seulement pour ce que les parents voient.
- **Déploiement** — Netlify, via le job `deploy` du workflow CI, à la fusion d'une PR de
  release seulement. Les règles Firestore se déploient à part, avec `npm run
  rules:deploy`. Un lot qui ouvre une lecture ou une écriture Firestore exige `npm run
  rules:deploy` **avant** la fusion de la PR de release qui le livre.
- **Conception** — les specs vivent dans `docs/superpowers/specs/`, les plans
  d'implémentation dans `docs/superpowers/plans/`.

## Règle de contribution

Toute nouvelle vue doit être couverte par un test de structure accessible : `h1` unique,
landmarks, navigation au clavier. Détail dans le [README](./README.md#règle-de-contribution).

## Règles

Une règle par fichier dans `docs/rules/`. Elles sont importées ici, donc chargées avec
ce fichier — pas seulement référencées.

- @docs/rules/compte-github.md — sous quel compte tournent les commandes `gh`
- @docs/rules/langue.md — français pour ce qui se lit, anglais pour le code
- @docs/rules/commits.md — format des messages de commit
- @docs/rules/tests-non-regression.md — comment écrire un test de non-régression
- @docs/rules/production.md — l'agent ne touche jamais la production
