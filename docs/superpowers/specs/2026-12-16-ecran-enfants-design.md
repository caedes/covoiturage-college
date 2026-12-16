# Écran enfants

Issue #14.

## Intention

Le dernier enfant du covoiturage à ne pas avoir de smartphone en reçoit un à Noël.
Chaque enfant a un compte Gmail. Quand il se connecte avec, il doit savoir
d'un coup d'œil **qui l'emmène le matin**, puis **qui vient le chercher le soir, à quelle
heure et où**. Il ne fait rien d'autre que se connecter : l'écran est statique, en
lecture seule.

Le propriétaire a demandé une proposition d'écran à valider d'abord. La maquette
« A — Deux cartes » (ci-dessous) a été choisie parmi trois. Elle tient lieu de POC.

## État de l'existant

- **Les comptes enfants existent déjà.** Un `email` posé sur un enfant dans le fichier
  d'import crée une fiche `members/{email}` avec `role: 'child'` et `childId`
  (`scripts/import/translate.ts`). `toMember` (`src/auth/memberDocument.ts`) lit ce rôle.
- **Les règles Firestore conviennent telles quelles.** Un compte enfant est un membre : il
  lit `timetables`, `carpools` et `childDays`, et n'écrit rien (`isParent()`).
- **Aujourd'hui, un compte enfant arrive sur le planning des parents** en affichage seul
  (`viewerCanDrive` faux, tableau « Droits d'affichage » de la spec du planning). La spec
  du planning listait l'écran enfant en hors périmètre.
- **Aucun enfant n'a encore d'e-mail dans les données réelles.** Le propriétaire ajoutera
  celui de l'enfant concerné et lancera l'import lui-même (l'agent ne touche jamais la production).

## Objectifs, non-objectifs, anti-objectifs

- **Objectif** : à `/`, un compte enfant voit son prochain jour utile : une carte « Le
  matin », une carte « Le soir », avec l'heure, le conducteur et le lieu.
- **Objectif** : l'enfant et ses parents voient toujours le même conducteur, la même
  heure et le même lieu pour un trajet.
- **Non-objectif** : aucune action de l'enfant (ni prise de trajet, ni présence, ni
  permanence).
- **Non-objectif** : vue de la semaine, notifications, rappel, aperçu de l'écran enfant
  depuis un compte parent.
- **Non-objectif** : changer le modèle de données, les règles Firestore ou le script
  d'import.
- **Anti-objectif** : un écran qui afficherait autre chose que le planning des parents
  (un conducteur différent, une heure différente). Ce serait pire que pas d'écran.
- **Anti-objectif** : une information périmée. Pas de service worker, comme pour le
  reste de l'application. L'écran suit les changements en direct.
- **Anti-objectif** : un écran qui inquiète. Un trajet sans conducteur se dit calmement
  (« Pas encore décidé, demande à tes parents »), pas en alerte rouge.

## Approches

- **Même calcul que le planning, page enfant dédiée (retenue).** Une fonction pure choisit
  le jour à afficher. `buildWeek` calcule ce jour, et on n'en garde que ce qui concerne
  l'enfant. Une page `ChildPage` lit le même port `PlanningRepository`. À `/`, le rôle
  aiguille vers `ChildPage` ou `PlanningPage`. Le conducteur, les horaires modifiés, la
  permanence, le bus du soir et le mercredi sont ceux du planning, par construction.
- **Calcul simplifié propre à l'enfant (écartée).** C'est plus léger, mais ça duplique
  des règles délicates (bus du soir, mercredi, permanence). Les deux écrans finiraient par
  diverger, et c'est l'anti-objectif principal.
- **Écran sur sa propre adresse `/enfant`, avec redirection (écartée).** Le calcul est le
  même que l'approche retenue, avec une indirection de plus. Un enfant pourrait encore
  atteindre `/`.

## Conception

### Quel jour afficher (décidé avec le propriétaire)

Le **prochain jour utile** : aujourd'hui, jusqu'à **1 h après le dernier trajet** de
l'enfant. Ensuite, le jour de classe suivant. Le week-end et les jours de vacances ou
fériés sont sautés : le vendredi soir, on montre le lundi ; pendant les vacances, la
rentrée.

Un jour de classe n'est **jamais sauté à cause de l'enfant** (décision du propriétaire).
L'écran montre toujours le jour même ou le jour de classe suivant. Un jour d'absence
s'affiche donc, avec « Tu ne vas pas au collège {jour} ».

Le délai d'une heure est voulu par le propriétaire : si le parent a un peu de retard,
l'enfant voit encore qui doit venir.

Précisions (choix de l'agent) :

- **Dernier trajet** : l'heure du trajet retour de l'enfant (collège ou centre-bourg,
  après permanence et horaires modifiés). S'il n'a pas de trajet retour en covoiturage
  (retour retiré, « sans covoiturage », absence), on prend l'heure du trajet retour qu'il
  aurait pris : le planning le garde, avec l'enfant marqué comme retiré.
- **Enfant absent** (aujourd'hui ou un jour à venir) : le jour s'affiche avec « Tu ne
  vas pas au collège aujourd'hui / demain / lundi ». Ça vaut aussi pour une absence de
  plusieurs jours : chaque jour d'absence s'affiche à son tour. Pour un jour d'absence,
  la bascule a lieu 1 h après le trajet retour qu'il aurait pris.
- **Jour de semaine sans créneau pour l'enfant** dans l'emploi du temps : non traité. Le
  format d'import impose les cinq jours, donc ce cas ne se produit pas.
- La bascule se fait **sans recharger la page** : l'écran réévalue l'heure régulièrement
  (une fois par minute suffit).
- La recherche du jour de classe suivant s'arrête après un horizon d'au moins 70 jours
  (les grandes vacances durent environ 62 jours). Au-delà, l'écran dit « Pas de trajet
  prévu pour l'instant ». Ce cas ne se produit pas avec un calendrier à jour.

### Ce que montre l'écran (maquette A validée)

```
┌──────────────────────────────┐
│ Trajets collège       v1.8.0 │
│                              │
│ Salut Basile !               │   ← h1
│ Demain, jeudi 17 décembre    │
│                              │
│ ┌──────────────────────────┐ │
│ │ LE MATIN                 │ │
│ │ 7h40                     │ │   ← heure en très gros
│ │ (P) Paul t'emmène        │ │
│ │ au centre-bourg, pour le │ │
│ │ bus                      │ │
│ └──────────────────────────┘ │
│ ┌──────────────────────────┐ │   ← fond « warning » doux
│ │ LE SOIR                  │ │
│ │ 17h30                    │ │
│ │ Pas encore décidé        │ │
│ │ Demande à tes parents.   │ │
│ │ Tu descends du bus au    │ │
│ │ centre-bourg.            │ │
│ └──────────────────────────┘ │
│ [Aujourd'hui]   [Compte ▾]   │   ← BottomNav existante
└──────────────────────────────┘
```

- **Titre** : « Salut {prénom} ! », puis le jour : « Aujourd'hui, mardi 16 décembre »,
  « Demain, jeudi 17 décembre » ou « Lundi 5 janvier » (sans adverbe au-delà de demain).
- **Une carte par sens**, dans l'ordre matin puis soir. L'heure est en très gros
  (`font-heading`), puis vient le conducteur, puis le lieu.
- **Matin** :
  - trajet normal : « {Conducteur} t'emmène », « au centre-bourg, pour le bus », à 7h40 ;
  - début modifié : « {Conducteur} t'emmène », « au collège », à l'heure du début.
- **Soir** :
  - au collège : « {Conducteur} vient te chercher », « au collège », à l'heure de sortie ;
  - bus du soir : « {Conducteur} vient te chercher », « au centre-bourg, à la descente du
    bus », à l'heure d'arrivée du bus ;
  - permanence active : ajouter « Tu restes en permanence jusqu'à {heure} » ;
  - le mercredi, le retour de 13h15 au collège suit la règle du planning, sans cas à part.
- **Trajet sans conducteur** (statut `open`) : « Pas encore décidé », « Demande à tes
  parents. », plus le lieu. La carte prend les couleurs `warning` (fond doux), jamais
  `destructive`.
- **Enfant absent** : une seule carte, « Tu ne vas pas au collège {jour} », à la place
  des cartes du matin et du soir.
- **Sens retiré** (`skipped`) ou **« sans covoiturage »** : la carte de ce sens dit « Pas
  de covoiturage, tes parents s'en occupent », sans heure.
- Le conducteur est désigné par le `driverName` du trajet, comme dans le planning.
  L'initiale en pastille reprend l'atome `ChildAvatar` ou un équivalent. Choix de l'agent :
  couleur neutre, car les couleurs `child-*` sont réservées aux enfants.
- **Navigation** : la `BottomNav` existante reste (menu du compte, pour se déconnecter).
  Pas d'onglets de semaine, pas de récapitulatif.
- **Chargement et erreur** : mêmes messages que le planning (`role="status"`,
  `role="alert"`).
- **Compte enfant sans `childId` lisible**, ou enfant absent de l'emploi du temps : un
  message simple, « Ton compte n'est pas encore relié à ton emploi du temps. Préviens tes
  parents. » (choix de l'agent).

### Architecture

- `src/planning/` (fonctions pures, testées) :
  - lecture de l'heure de Paris (`HH:MM`) à côté de `parisToday` dans `dates.ts`.
    `dates.ts` reste le seul endroit qui lit l'horloge ;
  - le jour de classe suivant selon le calendrier (week-end, vacances, fériés), sans
    données de trajet ;
  - le choix du jour affiché (`now`, données, `childId`), qui applique les règles
    ci-dessus en s'appuyant sur le `DayPlan` de `buildWeek` ;
  - l'extraction de la vue enfant d'un `DayPlan` : pour chaque sens, le trajet où
    l'enfant est passager, avec heure, lieu, mode, statut, conducteur, ou la raison de
    son absence.
- `src/components/pages/ChildPage.tsx` : lit `PlanningRepository` via `usePlanning`,
  s'abonne à une fenêtre fixe `[aujourd'hui, aujourd'hui + 15 jours]`, appelle les
  fonctions ci-dessus et passe des props aux composants. Un parent ne peut rien saisir
  au-delà de 14 jours (`isEditableDay`), donc aucun trajet ni aucune option ne peut
  échapper à l'écran. Un jour affiché plus loin (pendant les vacances) se calcule avec
  l'emploi du temps seul, sans conducteur, exactement comme dans le planning des parents
  (choix de l'agent, suite à la relecture).
- Composants de présentation (Atomic Design, aucune dépendance vers `src/planning/` en
  valeur ni vers Firebase) : par exemple `organisms/ChildTripCard` et
  `templates/ChildTemplate`.
- **Aiguillage** : à `/`, un membre `role: 'child'` voit `ChildPage`, un parent
  `PlanningPage`. Un compte enfant ne peut plus atteindre le planning.
- `src/lib/planningLabels.ts` (ou un voisin `childLabels.ts`) : les textes de l'écran
  enfant, en tutoiement.
- La colonne « Compte enfant » du tableau « Droits d'affichage » de la spec du planning
  devient caduque. Mettre à jour `AGENTS.md` (paragraphe Planning ou Architecture) pour
  mentionner l'écran enfant.

## Tests

- **Fonctions pures** (`src/planning/`) : bascule à « dernier trajet + 1 h » (juste avant,
  juste après) ; vendredi soir vers lundi ; samedi vers lundi ; veille de vacances vers la
  rentrée ; enfant absent aujourd'hui (le jour reste affiché jusqu'à fin de journée
  + 1 h) ; absent lundi vu le vendredi soir (lundi affiché) ; absent plusieurs jours de
  suite ; retour retiré (fin de journée effective) ;
  permanence (bascule après le trajet de la permanence) ; bus du soir ; mercredi 13h15 ;
  heure de Paris en hiver et en été.
- **Vue** (`renderRoute('/', { planning, now })` avec un faux membre enfant) :
  - test de structure accessible (règle de contribution) : `h1` unique « Salut … ! »,
    landmarks, navigation au clavier ;
  - conducteur présent, trajet sans conducteur, sens retiré ou « sans covoiturage »,
    bus du soir, permanence, jour d'absence (« Tu ne vas pas au collège … ») ;
  - un trajet pris par un parent pour un jour à 14 jours s'affiche avec son conducteur ;
  - un compte enfant ne voit ni onglets de semaine ni bouton « Je prends » ;
  - un parent voit toujours le planning à `/` ;
  - la bascule se fait sans rechargement quand l'heure passe le seuil.
- **Non-régression** (`e2e/`, Playwright sur émulateurs) : un compte enfant se connecte
  et voit sa carte du matin avec le conducteur saisi par un parent.

## Livraison

- Commit `feat` : version mineure à la prochaine release.
- **Pas de `rules:deploy`** : aucune lecture ni écriture Firestore nouvelle.
- **Actions du propriétaire, hors dépôt** : ajouter l'`email` de l'enfant concerné (et des autres
  enfants qui le souhaitent) dans `data/import.json`, puis lancer l'import. Ensuite,
  vérifier sur son téléphone. À faire avant Noël.

## Laissé au constructeur

Noms exacts des fonctions, des composants et des props. Mise en œuvre de l'aiguillage
(dans `routes.tsx` ou par un composant de page qui choisit). Mécanisme du réveil par
minute. Ajustements visuels fins dans l'esprit de la maquette A, avec les jetons du thème.
