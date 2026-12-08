# Worktrees créés par Orca, prêts à l'emploi — conception

Date : 2026-12-08. Taille : petit changement.

## Intention

Le propriétaire crée ses worktrees depuis l'interface d'Orca. Un worktree neuf doit
permettre tout de suite de lancer l'application, ses tests et le serveur de
développement, sans recopier à la main les fichiers que git ignore.

## Constat

- Orca n'appelle pas Worktrunk : il crée ses worktrees avec git directement.
- Orca lit à la création un `.worktreeinclude` (copie des fichiers ignorés listés) et un
  `orca.yaml` (`worktree.sharedDirectories` : liens symboliques vers des dossiers ignorés
  du dépôt principal ; `scripts.setup` : commande lancée après création).
- Worktrunk lit le même `.worktreeinclude` via `wt step copy-ignored`.
- `.env.development` et `.env.e2e` sont suivis par git : déjà présents partout.

## Objectifs

- Copier dans chaque nouveau worktree : `.env.local`, `data/import.json`, `node_modules/`.
- Lier (lien symbolique) : `.netlify/`, `.superpowers/` (décision du propriétaire).
- Configuration versionnée dans le dépôt, valable sur une autre machine.

## Hors périmètre

- Hook Worktrunk (`wt switch --create`) : le propriétaire passe par l'interface d'Orca.
  Le `.worktreeinclude` le rendra trivial plus tard si besoin.
- `.agents/`, `tmp/`, `coverage/`, `dist*/`, rapports Playwright : non copiés.

## Anti-objectifs

- Aucun contenu sensible versionné : les deux fichiers ne contiennent que des chemins
  (le dépôt est public).
- Pas de lien symbolique sur `node_modules/` : un `npm install` dans un worktree
  modifierait celui de `main`.

## Approches

- **A. `orca.yaml` + `.worktreeinclude` versionnés — retenue par le propriétaire.**
  Versionné, partagé avec Worktrunk, copie par clonage APFS (rapide, sans espace disque
  supplémentaire tant que rien ne change).
- B. Réglages locaux d'Orca (chemins liés dans les paramètres du dépôt) : rien dans le
  dépôt, mais à refaire à la main sur chaque machine.
- C. `scripts.setup` maison (`cp`, `ln -s`, `npm ci`) : souple, mais refait ce qu'Orca
  fait déjà, et `npm ci` est lent à chaque création.

## Conception

- `.worktreeinclude` à la racine : `.env.local`, `data/import.json`, `node_modules/`.
- `orca.yaml` à la racine : `worktree.sharedDirectories: [.netlify, .superpowers]`.
  Pas de `scripts.setup`.
- Une courte mention dans la documentation du dépôt (`AGENTS.md` ou `README.md`, au choix
  du constructeur) : ce que ces deux fichiers font, et qu'une entrée doit être ignorée
  par git pour être prise en compte.
- Commit de type `chore` (outillage, ne change rien pour les parents).

## Laissé au constructeur (choix de l'agent, à vérifier)

- `data/import.json` est **copié**, pas lié : chaque worktree a sa copie, donc une
  préparation d'import dans une branche ne touche pas `main`.
- Vérification : créer un worktree par Orca, puis contrôler que les trois entrées sont
  copiées, que les deux dossiers sont des liens, et que `npm test` passe dans le worktree.
  Supprimer ce worktree d'essai ensuite.
