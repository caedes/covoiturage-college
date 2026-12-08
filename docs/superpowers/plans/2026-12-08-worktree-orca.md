# Worktrees Orca prêts à l'emploi — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** qu'un worktree créé par Orca contienne d'office les fichiers ignorés nécessaires (copiés) et les dossiers partagés (liens symboliques).

**Architecture :** deux fichiers de configuration versionnés à la racine, lus par Orca à la création d'un worktree : `.worktreeinclude` (copie) et `orca.yaml` (`worktree.sharedDirectories`, liens). Aucun code applicatif touché.

**Tech Stack :** Orca (création de worktree), git.

**Spec :** `docs/superpowers/specs/2026-12-08-worktree-orca-design.md`

## Global Constraints

- Documentation et commits en français (`docs/rules/langue.md`).
- Commits Conventional Commits, type `chore` ou `docs` — jamais `feat`/`fix` (`docs/rules/commits.md`).
- Aucun contenu sensible versionné : les deux fichiers ne contiennent que des chemins (dépôt public).
- Pas de lien symbolique sur `node_modules/`.
- Pas de `scripts.setup` dans `orca.yaml`, pas de hook Worktrunk.
- Ne jamais lire ni afficher le contenu de `.env.local` ni de `data/import.json` (`docs/rules/production.md`) : comparer par somme de contrôle uniquement.

## Review Focus

Faits vérifiés dans le binaire d'Orca (1.4.x), qui pèsent sur ces fichiers :

1. `.worktreeinclude` côté Orca n'accepte que des chemins littéraux : une ligne avec `*`, `?` ou `!` est ignorée avec un avertissement. Pas de motif.
2. Une entrée de `sharedDirectories` qui n'est pas un dossier ignoré par git est ignorée sans erreur bloquante. Les cinq entrées sont bien ignorées (`git check-ignore` vérifié le 2026-12-08).
3. Une entrée de `.worktreeinclude` absente du dépôt principal est simplement sautée (ex. `data/import.json` sur une machine neuve) : c'est le comportement voulu.
4. Un worktree existant n'est pas rattrapé : Orca n'agit qu'à la création.
5. `orca.yaml` doit être commité sur la branche de base : Orca lit les hooks du dépôt via `git ls-tree`. L'essai de bout en bout se fait donc depuis cette branche (`--base-branch chore/worktree-orca`).

---

### Task 1 : fichiers de configuration et documentation

**Files :**
- Create : `.worktreeinclude`
- Create : `orca.yaml`
- Modify : `AGENTS.md` (section sur l'environnement de développement local, ou nouvelle courte section « Worktrees »)

**Interfaces :**
- Produces : `.worktreeinclude` et `orca.yaml` commités sur `chore/worktree-orca`, utilisés par la Task 2.

- [ ] **Step 1 : créer `.worktreeinclude`** — un commentaire d'en-tête en français, puis exactement trois lignes : `.env.local`, `data/import.json`, `node_modules`.

- [ ] **Step 2 : créer `orca.yaml`** — un commentaire d'en-tête en français, puis :

```yaml
worktree:
  sharedDirectories:
    - .netlify
    - .superpowers
```

- [ ] **Step 3 : documenter dans `AGENTS.md`** — 3 à 5 lignes : ce que copient/lient ces deux fichiers à la création d'un worktree Orca, qu'une entrée doit être ignorée par git et littérale (pas de motif), et que Worktrunk lit le même `.worktreeinclude` (`wt step copy-ignored`).

- [ ] **Step 4 : vérifier**

Run : `git check-ignore .env.local data/import.json node_modules .netlify .superpowers && npm run lint`
Expected : les cinq chemins sont affichés, Biome ne signale rien.

- [ ] **Step 5 : commit**

```bash
git add .worktreeinclude orca.yaml AGENTS.md
git commit -m "chore: préparer les worktrees créés par Orca"
```

### Task 2 : essai de bout en bout par Orca

**Interfaces :**
- Consumes : les fichiers de la Task 1, commités sur `chore/worktree-orca`.

- [ ] **Step 1 : créer un worktree d'essai**

Run : `orca worktree create --repo path:$PWD --name essai-worktreeinclude --base-branch chore/worktree-orca --no-parent --json`
Expected : JSON avec le chemin du worktree, sans `includeCopyWarning`.

- [ ] **Step 2 : contrôler copies et liens** (W = chemin du worktree)

Run : `test -L "$W/.netlify" && test -L "$W/.superpowers" && test ! -L "$W/node_modules" && test -d "$W/node_modules" && shasum .env.local data/import.json && (cd "$W" && shasum .env.local data/import.json)`
Expected : code de sortie 0, sommes identiques deux à deux.

- [ ] **Step 3 : lancer les tests dans le worktree**

Run : `(cd "$W" && npm test)`
Expected : tous les tests passent.

- [ ] **Step 4 : supprimer le worktree d'essai et sa branche**

Run : `orca worktree rm` sur ce worktree (voir `orca worktree rm --help`), puis `git branch -D` de la branche créée.
Expected : `git worktree list` ne montre plus que le dépôt principal ; `.netlify` et `.superpowers` du dépôt principal sont intacts.

Rien à commiter : la Task 2 ne modifie aucun fichier du dépôt.
