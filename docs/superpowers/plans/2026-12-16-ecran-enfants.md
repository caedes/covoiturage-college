# Écran enfants — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** à `/`, un compte enfant voit son prochain jour utile en deux cartes, « Le matin » et « Le soir » (heure, conducteur, lieu), calculées par le même moteur que le planning des parents.

**Architecture:** des fonctions pures dans `src/planning/` choisissent le jour et en extraient la vue de l'enfant en s'appuyant sur `buildWeek`. Les textes, au tutoiement, vivent dans `src/lib/childLabels.ts`. `ChildPage` lit le port `PlanningRepository` et passe des chaînes à des composants de présentation. `HomePage` aiguille selon le rôle.

**Tech Stack:** React 19, TypeScript strict, Tailwind v4 et shadcn, Vitest et Testing Library, Playwright sur les émulateurs.

**Spec :** `docs/superpowers/specs/2026-12-16-ecran-enfants-design.md`

## Global Constraints

- Français pour tout ce qui se lit (textes, noms de tests). Anglais pour le code et les commentaires JSDoc (`docs/rules/langue.md`).
- Commits Conventional Commits (`docs/rules/commits.md`). `feat` seulement pour ce que les enfants ou les parents voient, `test`/`docs`/`refactor` sinon.
- Atomic Design : sous `pages/`, aucun import de valeur depuis `src/auth/` ou `src/planning/`, et aucun composant n'importe Firebase. `src/components/architecture.test.ts` le vérifie.
- `dates.ts` reste le seul endroit qui convertit un instant en date ou en heure de Paris.
- Aucune règle Firestore, aucun champ, aucun script d'import modifié. Pas de `rules:deploy`.
- Données fictives uniquement (Alice, Basile, Chloé, adresses `@exemple.fr`).
- Une heure s'écrit « 7h40 », « 17h » (minutes `00` omises), jamais `07:40`, sur l'écran enfant.
- Textes imposés : « Salut {prénom} ! », « Le matin », « Le soir », « {Conducteur} t'emmène », « {Conducteur} vient te chercher », « Pas encore décidé », « Demande à tes parents. », « Pas de covoiturage », « Tes parents s'en occupent. », « Tu ne vas pas au collège {aujourd'hui|demain|lundi…} », « Tu restes en permanence jusqu'à {heure} », « Ton compte n'est pas encore relié à ton emploi du temps. Préviens tes parents. », « Pas de trajet prévu pour l'instant. ».
- Bascule au jour suivant : 1 h après le trajet retour de l'enfant (où il est passager ou retiré). Horizon de recherche du jour de classe suivant : 70 jours. Fenêtre lue : `[aujourd'hui, aujourd'hui + 15 jours]`.
- Avant de pousser : `npm run lint`, `npm run build`, `npm test`.

## Review Focus

1. **Passage à l'heure d'hiver ou d'été** : la bascule « + 1 h » se compare à l'heure de Paris, pas à l'UTC. Un enfant ne doit pas voir le lendemain une heure trop tôt en hiver. Testé dans la tâche 1 (`parisTime` en hiver et en été).
2. **Un trajet pris par un parent pendant que l'enfant regarde** : la carte « Pas encore décidé » devient « Paul t'emmène » sans rechargement. Testé dans la tâche 5 (écriture dans le faux dépôt, puis lecture de l'écran).
3. **L'écran laissé ouvert au moment de la bascule** : il passe au lendemain par le réveil d'une minute ou au retour sur l'onglet. Testé dans la tâche 5.
4. **Un trajet à 14 jours, juste au bord de la fenêtre lue** : son conducteur s'affiche. Testé dans la tâche 5 (vérification de la fenêtre passée à `subscribe`).
5. **Un compte enfant qui tape `/`, ou suit « Aujourd'hui » dans la barre du bas** : il reste sur son écran, jamais sur le planning. Testé dans la tâche 5.

---

### Task 1 : heure de Paris et jours de classe

**Files:**
- Modify: `src/planning/dates.ts`, `src/planning/holidays.ts`
- Test: `src/planning/dates.test.ts`, `src/planning/holidays.test.ts`

**Interfaces:**
- Produces: `parisTime(now: Date): Time` (`'HH:MM'`, 24 h, Paris) in `dates.ts` ; `isSchoolDay(calendar: HolidayCalendar, date: IsoDate): boolean` and `nextSchoolDay(calendar: HolidayCalendar, after: IsoDate, horizonDays = 70): IsoDate | null` in `holidays.ts`.

- [ ] **Step 1 : écrire les tests qui échouent**

```ts
describe('parisTime', () => {
  it("rend l'heure de Paris en été", () => {
    expect(parisTime(new Date('2026-09-30T05:40:00Z'))).toBe('07:40')
  })
  it("rend l'heure de Paris en hiver", () => {
    expect(parisTime(new Date('2026-12-16T16:15:00Z'))).toBe('17:15')
  })
  it('écrit minuit 00:00, jamais 24:00', () => {
    expect(parisTime(new Date('2026-12-16T23:00:00Z'))).toBe('00:00')
  })
})

describe('isSchoolDay', () => {
  it('écarte le week-end, les vacances et les jours fériés', () => {
    expect(isSchoolDay(ZONE_A_2026_2027, '2026-12-16')).toBe(true)
    expect(isSchoolDay(ZONE_A_2026_2027, '2026-12-19')).toBe(false) // samedi
    expect(isSchoolDay(ZONE_A_2026_2027, '2026-12-21')).toBe(false) // vacances
    expect(isSchoolDay(ZONE_A_2026_2027, '2026-11-11')).toBe(false) // férié
  })
})

describe('nextSchoolDay', () => {
  it('passe du vendredi au lundi', () => {
    expect(nextSchoolDay(ZONE_A_2026_2027, '2026-10-02')).toBe('2026-10-05')
  })
  it('saute les vacances jusqu’à la rentrée', () => {
    expect(nextSchoolDay(ZONE_A_2026_2027, '2026-12-18')).toBe('2027-01-04')
  })
  it('couvre les grandes vacances', () => {
    expect(nextSchoolDay(ZONE_A_2026_2027, '2027-07-02')).toBe('2027-09-02')
  })
  it("rend null au-delà de l'horizon", () => {
    expect(nextSchoolDay(ZONE_A_2026_2027, '2027-07-02', 30)).toBeNull()
  })
})
```

- [ ] **Step 2 : lancer `npx vitest run src/planning/dates.test.ts src/planning/holidays.test.ts`.** Attendu : échec (fonctions non exportées).
- [ ] **Step 3 : implémenter.** `parisTime` avec un `Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })` au niveau du module, à côté de `PARIS_DATE`, avec la même JSDoc de « seule lecture ». `isSchoolDay` = `weekdayOf(date) !== null && !isHoliday(calendar, date)`. `nextSchoolDay` parcourt `addDays(after, 1)` … `addDays(after, horizonDays)`.
- [ ] **Step 4 : relancer les deux fichiers.** Attendu : PASS.
- [ ] **Step 5 : commit** `refactor: heure de Paris et prochain jour de classe`.

### Task 2 : vue de l'enfant et choix du jour

**Files:**
- Create: `src/planning/childView.ts`
- Test: `src/planning/childView.test.ts`

**Interfaces:**
- Consumes: `parisToday`, `parisTime`, `mondayOf`, `addDays` (`dates.ts`) ; `isSchoolDay`, `nextSchoolDay` (task 1) ; `buildWeek` ; `PlanningSnapshot` (`ports.ts`).
- Produces:

```ts
export type ChildLeg =
  | { kind: 'ride'; direction: Direction; time: Time; place: Place;
      /** `null` while nobody has taken the trip. */
      driverName: string | null;
      /** The exit time of an active permanence, retour only. */
      permanence: Time | null }
  | { kind: 'noCarpool'; direction: Direction }

export type ChildDayView =
  | { kind: 'school'; date: IsoDate; aller: ChildLeg; retour: ChildLeg }
  | { kind: 'absent'; date: IsoDate }

export type ChildScreen =
  | { kind: 'day'; today: IsoDate; view: ChildDayView }
  | { kind: 'unlinked' }
  | { kind: 'nothing' }

export type ChildScreenInput = {
  now: Date
  childId: ChildId | null
  snapshot: PlanningSnapshot
  holidays: HolidayCalendar
}

export function childDayView(day: DayPlan, childId: ChildId): ChildDayView | null
export function switchTime(day: DayPlan, childId: ChildId): Time
export function childScreen(input: ChildScreenInput): ChildScreen
```

Règles :
- `childDayView` : `null` si l'enfant n'est pas dans `day.children`. `absent` si `presence === 'absent'`. Sinon, pour chaque sens, le trajet dont `riders` contient l'enfant donne un `ride`. `driverName` vaut `status.driverName` si le statut est `covered`, `null` sinon. `permanence` est le `exitTime` de l'offre `active` de cet enfant sur ce trajet. Sans trajet où il est passager, on rend `noCarpool`.
- `switchTime` : l'heure du trajet retour où l'enfant est dans `riders` ou dans `excluded`, plus 60 minutes, au format `HH:MM`. Sans un tel trajet, on rend `'24:00'` (le jour reste affiché jusqu'à minuit).
- `childScreen` : si `childId` est `null`, on rend `unlinked`. Sinon, `today = parisToday(now)`. On planifie un jour avec `buildWeek({ monday: mondayOf(date), today, ...snapshot, viewerUid: '', viewerCanDrive: false, viewerChildIds: [], holidays })`, puis on prend le jour voulu. Si `isSchoolDay(today)` et que `parisTime(now) < switchTime(plan, childId)` alors que l'enfant est dans le plan, on montre aujourd'hui. Sinon, on prend `nextSchoolDay(today)` : `null` donne `nothing`, et une vue `null` donne `unlinked`.

Données de test : `timetable()` de `src/test/planningFixtures.ts` (semaine du 28/09/2026 = A ; bus 17:00 → 17:45 ; pas de `bellTimes`). Basile : mercredi 08:25–12:30 (retour 13:15 au collège), jeudi 08:25–17:00 (retour en bus, 17:45 au centre-bourg), vendredi 08:25–16:00 (retour 16:00 au collège). Heures de Paris = UTC + 2 en septembre et octobre.

- [ ] **Step 1 : écrire les tests qui échouent.** Ce sont les tests de `childScreen`, nommés en français. Chacun appelle `childScreen({ now, childId: 'basile', snapshot: { timetables: [timetable()], carpools, childDays }, holidays: ZONE_A_2026_2027 })` :
  - `'montre aujourd’hui jusqu’à une heure après le trajet retour'` : `now = 2026-09-30T12:14:00Z` (14:14) donne `view.date === '2026-09-30'` ; `12:15:00Z` (14:15) donne `'2026-10-01'`.
  - `'passe du vendredi soir au lundi'` : `2026-10-02T14:59Z` donne `'2026-10-02'` ; `15:00Z` donne `'2026-10-05'`.
  - `'montre le lundi pendant le week-end'` : `2026-10-03T08:00Z` donne `'2026-10-05'`.
  - `'montre la rentrée pendant les vacances'` : `2026-10-16T16:00Z` donne `'2026-11-02'`.
  - `'garde le jour d’absence affiché'` : childDay absent le 30/09, `now` 10:00 donne `{ kind: 'absent', date: '2026-09-30' }` ; à 14:15 (13:15 + 1 h, trajet où il est retiré), on passe au `'2026-10-01'`.
  - `'montre un lundi d’absence dès le vendredi soir'` : childDay absent le 05/10, `now = 2026-10-02T15:30Z` donne `{ kind: 'absent', date: '2026-10-05' }`.
  - `'reste sur la journée quand le retour est retiré'` : childDay du 01/10 avec `skipped: ['retour']`, `now = 2026-10-01T16:00Z` (18:00) donne la date `'2026-10-01'`, `retour.kind === 'noCarpool'` ; `16:45Z` (18:45) donne `'2026-10-02'`.
  - `'suit la permanence jusqu’au bus du soir'` : childDay du 02/10 avec `permanence: '17:00'`, `now = 2026-10-02T16:30Z` (18:30) donne `retour` égal à `{ kind: 'ride', place: 'centre-bourg', time: '17:45', permanence: '17:00', driverName: null }`.
  - `'donne le conducteur du trajet'` : `carpool({ date: '2026-09-30', direction: 'aller', place: 'centre-bourg', time: '07:40' })`, `now` 06:00 (04:00Z) donne `aller` égal à `{ kind: 'ride', driverName: 'Paul', time: '07:40', place: 'centre-bourg', permanence: null }` et `retour.driverName === null`.
  - `'signale un compte non relié'` : `childId: null` donne `unlinked` ; `childId: 'inconnu'` donne `unlinked`.
  - `'ne trouve aucun jour au-delà de l’horizon'` : `holidays: { periods: [{ from: '2026-09-01', until: '2027-09-01' }], publicHolidays: [] }` donne `nothing`.
- [ ] **Step 2 : lancer `npx vitest run src/planning/childView.test.ts`.** Attendu : échec (module absent).
- [ ] **Step 3 : implémenter `src/planning/childView.ts`** selon les signatures et les règles ci-dessus. Ajouter des minutes à une heure se fait localement, dans le module.
- [ ] **Step 4 : relancer.** Attendu : PASS.
- [ ] **Step 5 : commit** `refactor: vue de l'enfant et choix du jour affiché`.

### Task 3 : textes de l'écran enfant

**Files:**
- Create: `src/lib/childLabels.ts`
- Test: `src/lib/childLabels.test.ts`

**Interfaces:**
- Consumes: `ChildLeg` (task 2), `dayLongLabel`, `dayNumber` (`planningLabels.ts`), `weekdayOf`, `addDays`.
- Produces:

```ts
export type ChildCardText = {
  heading: 'Le matin' | 'Le soir'
  /** `null` when there is no carpool to time. */
  time: string | null
  headline: string
  details: string[]
  tone: 'default' | 'pending'
  driverName: string | null
}
export function childTime(time: Time): string
export function childDayHeading(date: IsoDate, today: IsoDate): string
export function absenceText(date: IsoDate, today: IsoDate): string
export function childCard(leg: ChildLeg): ChildCardText
```

- [ ] **Step 1 : écrire les tests qui échouent.**

```ts
expect(childTime('07:40')).toBe('7h40')
expect(childTime('17:00')).toBe('17h')
expect(childDayHeading('2026-12-16', '2026-12-16')).toBe("Aujourd'hui, mercredi 16 décembre")
expect(childDayHeading('2026-12-17', '2026-12-16')).toBe('Demain, jeudi 17 décembre')
expect(childDayHeading('2027-01-04', '2026-12-18')).toBe('Lundi 4 janvier')
expect(absenceText('2026-12-16', '2026-12-16')).toBe("Tu ne vas pas au collège aujourd'hui")
expect(absenceText('2026-12-17', '2026-12-16')).toBe('Tu ne vas pas au collège demain')
expect(absenceText('2026-12-21', '2026-12-18')).toBe('Tu ne vas pas au collège lundi')
expect(childCard({ kind: 'ride', direction: 'aller', place: 'centre-bourg', time: '07:40', driverName: 'Paul', permanence: null }))
  .toEqual({ heading: 'Le matin', time: '7h40', headline: "Paul t'emmène", details: ['au centre-bourg, pour le bus'], tone: 'default', driverName: 'Paul' })
expect(childCard({ kind: 'ride', direction: 'aller', place: 'college', time: '09:25', driverName: 'Paul', permanence: null }).details)
  .toEqual(['au collège'])
expect(childCard({ kind: 'ride', direction: 'retour', place: 'college', time: '16:00', driverName: 'Léa', permanence: null }))
  .toMatchObject({ heading: 'Le soir', headline: 'Léa vient te chercher', details: ['au collège'] })
expect(childCard({ kind: 'ride', direction: 'retour', place: 'centre-bourg', time: '17:45', driverName: null, permanence: '17:00' }))
  .toEqual({ heading: 'Le soir', time: '17h45', headline: 'Pas encore décidé', tone: 'pending', driverName: null,
             details: ["Tu restes en permanence jusqu'à 17h", 'Demande à tes parents.', 'au centre-bourg, à la descente du bus'] })
expect(childCard({ kind: 'noCarpool', direction: 'retour' }))
  .toEqual({ heading: 'Le soir', time: null, headline: 'Pas de covoiturage', details: ["Tes parents s'en occupent."], tone: 'default', driverName: null })
```

  Ordre des `details` : la permanence en premier, puis « Demande à tes parents. » si le trajet est sans conducteur, puis le lieu.
- [ ] **Step 2 : lancer `npx vitest run src/lib/childLabels.test.ts`.** Attendu : échec.
- [ ] **Step 3 : implémenter.** Les mois avec le `MONTH` de `planningLabels.ts`, à exporter si besoin plutôt qu'à dupliquer. Dans `childDayHeading`, le jour prend une majuscule quand il ouvre la phrase.
- [ ] **Step 4 : relancer.** Attendu : PASS.
- [ ] **Step 5 : commit** `refactor: textes de l'écran enfant`.

### Task 4 : composants de présentation

**Files:**
- Modify: `src/components/molecules/AppTitle.tsx` (prop `as`)
- Create: `src/components/molecules/ChildNotice.tsx`, `src/components/organisms/ChildTripCard.tsx`, `src/components/templates/ChildTemplate.tsx`
- Test: `src/components/organisms/ChildTripCard.test.tsx`

**Interfaces:**
- Produces:
  - `AppTitle({ title, version, as = 'h1' }: { title: string; version: string; as?: 'h1' | 'p' })` : `'p'` garde le même style, sans titre. Les appels existants ne changent pas.
  - `ChildTripCard(props: { heading: string; time: string | null; headline: string; details: string[]; tone: 'default' | 'pending'; driverName: string | null })` : une `<section aria-labelledby>` avec un `h2` égal à `heading`. L'heure est en `font-heading` très gros (`text-4xl`). Une pastille ronde neutre (`bg-muted`) porte l'initiale de `driverName`, en `aria-hidden`, puisque le nom est déjà dans `headline`. Le `headline` est en `text-xl font-semibold`, chaque `detail` dans un `<p>` `text-muted-foreground`. `tone="pending"` : fond `bg-warning`, texte `text-warning-foreground`, jamais `destructive`.
  - `ChildNotice({ text }: { text: string })` : une carte (`rounded-2xl bg-card p-4`) avec un `<p className="text-xl font-semibold">`.
  - `ChildTemplate({ greeting, dayLabel, children }: { greeting: string; dayLabel: string | null; children: ReactNode })` : `AppTitle as="p"` « Covoiturage » et sa version, puis le `h1` `greeting` (`font-heading text-3xl`), le `<p>` `dayLabel` s'il y en a un, puis `children` en colonne (`flex flex-col gap-3 mt-3`).

- [ ] **Step 1 : écrire le test qui échoue.** Rendre `ChildTripCard` avec `{ heading: 'Le soir', time: '17h45', headline: 'Pas encore décidé', details: ['Demande à tes parents.'], tone: 'pending', driverName: null }`, puis vérifier `getByRole('region', { name: 'Le soir' })`, `getByRole('heading', { level: 2, name: 'Le soir' })` et `getByText('17h45')`. Vérifier qu'aucune pastille n'est rendue sans `driverName` et qu'avec `driverName: 'Paul'`, « P » n'est pas lu (`aria-hidden`).
- [ ] **Step 2 : lancer `npx vitest run src/components/organisms/ChildTripCard.test.tsx`.** Attendu : échec.
- [ ] **Step 3 : implémenter les quatre composants.** Ils ne reçoivent que des props et n'importent rien de `src/planning/` en valeur.
- [ ] **Step 4 : lancer `npx vitest run src/components`.** Attendu : PASS, y compris `architecture.test.ts`.
- [ ] **Step 5 : commit** `refactor: composants de l'écran enfant`.

### Task 5 : page enfant et aiguillage selon le rôle

**Files:**
- Create: `src/components/pages/ChildPage.tsx`, `src/components/pages/HomePage.tsx`
- Modify: `src/routes/routes.tsx` (`/` → `<HomePage />`)
- Modify: `src/components/pages/PlanningPage.children.test.tsx`, `src/components/pages/PlanningPage.driving.test.tsx` (supprimer « laisse tout en affichage seul à un compte enfant » et « n'offre aucune action à un compte enfant » : un enfant ne voit plus le planning, la couverture passe dans `ChildPage.test.tsx`)
- Test: `src/components/pages/ChildPage.test.tsx`, `src/routes/routes.test.tsx`

**Interfaces:**
- Consumes: `childScreen` (task 2), `childCard`, `childDayHeading`, `absenceText` (task 3), les composants de la task 4, `usePlanning`, `usePlanningContext`, `ZONE_A_2026_2027`, `parisToday`, `addDays`.
- Produces: `HomePage()` : un membre `role: 'child'` voit `<ChildPage childId={member.childId} firstName={member.firstName} />`, tout autre cas `<PlanningPage />`. `ChildPage({ childId, firstName }: { childId: string | null; firstName: string })`.

Comportement de `ChildPage` :
- Une horloge en état : `const [instant, setInstant] = useState(() => now())`. Elle est mise à jour toutes les 60 s, au `focus` et au `visibilitychange` visible, comme `PlanningPage`.
- La fenêtre : `{ from: today, to: addDays(today, 15) }`, avec `today = parisToday(instant)`, mémoïsée sur `today`.
- Le chargement : `ChildTemplate` avec un `<p role="status">` « Chargement de tes trajets… ».
- L'erreur : `<p role="alert">` « Impossible de charger tes trajets. Vérifie ta connexion internet, puis réessaie. » et un bouton « Réessayer » branché sur `retry`.
- Un jour à afficher (`day`) : `dayLabel = childDayHeading(view.date, today)`. Pour `school`, deux `ChildTripCard` à partir de `childCard(view.aller)` et `childCard(view.retour)`. Pour `absent`, un `ChildNotice` avec `absenceText`.
- `unlinked` et `nothing` : un `ChildNotice` avec le texte imposé, et `dayLabel` à `null`.
- Le `greeting` vaut toujours `Salut ${firstName} !`.

- [ ] **Step 1 : écrire les tests qui échouent** dans `ChildPage.test.tsx`, avec `const child = member({ role: 'child', childId: 'basile', childIds: [], firstName: 'Basile', email: 'basile@exemple.fr' })` et `renderRoute('/', { auth: child, ... })` :
  - `'expose un unique h1 « Salut Basile ! », les landmarks et les deux cartes'` : un seul `h1`, `getByRole('main')`, `getByRole('navigation')`, les régions « Le matin » et « Le soir ». Au clavier, `user.tab()` passe par le lien d'évitement, puis par la navigation.
  - `'affiche le conducteur, l’heure et le lieu'` : `now` = mercredi 30/09 06:00 Paris, avec un carpool aller Paul à 07:40 donne « Aujourd'hui, mercredi 30 septembre », « 7h40 », « Paul t'emmène », « au centre-bourg, pour le bus ».
  - `'dit « Pas encore décidé » sans alarmer'` : la région « Le soir » contient « Pas encore décidé » et « Demande à tes parents. », et aucun `role="alert"`.
  - `'affiche « Tu ne vas pas au collège demain »'` : childDay absent le 01/10, `now` = 30/09 à 14:15 Paris.
  - `'affiche un compte non relié'` : `childId: null`.
  - `'n’affiche ni onglets de semaine ni action'` : `queryByRole('tab')` et `queryByRole('button', { name: /Je prends/ })` sont `null`.
  - `'passe au lendemain quand l’heure de bascule passe, sans rechargement'` : avec une horloge mutable (comme le test « suit l'horloge » de `PlanningPage.test.tsx`), on passe de 14:10 à 14:20 le 30/09, puis on déclenche `visibilitychange` : on lit « Demain, jeudi 1 octobre ».
  - `'affiche un trajet pris pendant que l’enfant regarde'` : le scénario `planning()` reçoit une écriture `take` du faux dépôt (`scenario.repository.take(ref, { uid: 'uid-paul', firstName: 'Paul' })` dans `act`), puis « Paul t'emmène » apparaît.
  - `'lit les quinze prochains jours'` : un dépôt espion confirme que `subscribe` a reçu `{ from: '2026-09-30', to: '2026-10-15' }`.
  - `'reste sur l’écran enfant en suivant « Aujourd’hui »'` : un clic sur le lien « Aujourd'hui » de la barre laisse le `h1` « Salut Basile ! » à l'écran.

  Dans `routes.test.tsx` : `'rend le planning à un parent et l’écran enfant à un enfant sur /'`.
- [ ] **Step 2 : lancer `npx vitest run src/components/pages/ChildPage.test.tsx src/routes`.** Attendu : échec.
- [ ] **Step 3 : implémenter `HomePage`, `ChildPage` et la route.** Supprimer les deux anciens tests enfant des fichiers `PlanningPage.*.test.tsx`.
- [ ] **Step 4 : lancer `npm test`.** Attendu : toute la suite PASS.
- [ ] **Step 5 : commit** `feat: écran dédié aux comptes enfants (#14)`.

### Task 6 : test de non-régression et documentation

**Files:**
- Modify: `e2e/fixtures/import.json` (ajouter `"email": "basile@exemple.fr"` à l'enfant `basile`)
- Create: `e2e/ecran-enfants.spec.ts`
- Modify: `AGENTS.md` (paragraphe « Planning » : l'écran enfant, `HomePage`, `childView.ts`), `docs/superpowers/specs/2026-09-26-planning-covoiturage-design.md` (sous « Droits d'affichage » : la colonne « Compte enfant » est remplacée par l'écran enfant, avec un lien vers la nouvelle spec), `README.md` si une section décrit les écrans.

- [ ] **Step 1 : écrire le TNR.** Dans `test.beforeAll`, appeler `resetEmulators()` et `seedFixture()`. Dans `'montre à Basile qui l’emmène le matin'` : `page.clock.setFixedTime(MONDAY)` (lundi 05/10/2026, 10:00), `signInAs(page, 'basile@exemple.fr')`. Vérifier le `h1` « Salut Basile ! », « Aujourd'hui, lundi 5 octobre », et la région « Le matin » avec « 7h40 » et « Pas encore décidé ». Aucun trajet n'est écrit, puisque la date est figée (`docs/rules/tests-non-regression.md`).
- [ ] **Step 2 : prouver qu'il sait échouer.** Retirer l'`email` de Basile de la fixture : le test échoue sur l'écran « accès refusé ». Rétablir ensuite.
- [ ] **Step 3 : lancer `npm run test:e2e`.** Attendu : PASS. Les autres TNR se connectent avec des comptes parents et ne changent pas. Si le mode automatique bloque la commande (elle passe par `firebase-tools`), le signaler au propriétaire et lui demander de la lancer.
- [ ] **Step 4 : mettre à jour la documentation**, puis lancer `npm run lint` et `npm run build`. Attendu : aucun avertissement.
- [ ] **Step 5 : commit** `test: non-régression de l'écran enfant` et `docs: écran enfant dans AGENTS.md et la spec du planning`.

### Task 7 : pull request qui ferme l'issue #14

**Files:** aucun.

- [ ] **Step 1 : vérifier avant de pousser.** Lancer `npm run lint && npm run build && npm test`. Attendu : tout passe. Lancer `git status`. Attendu : arbre propre, sans `.superpowers/`.
- [ ] **Step 2 : pousser la branche** `children-screen` : `git push -u origin children-screen`.
- [ ] **Step 3 : ouvrir la PR sous le compte propriétaire du dépôt** (`docs/rules/compte-github.md`), jamais sous le compte actif de `gh` :

```bash
OWNER=$(git remote get-url origin | sed -E 's#.*[:/]([^/]+)/[^/]+$#\1#')
GH_TOKEN=$(gh auth token --user "$OWNER") gh api user --jq .login   # doit afficher $OWNER
GH_TOKEN=$(gh auth token --user "$OWNER") gh pr create --base main \
  --title "feat: écran dédié aux comptes enfants" --body-file <corps>
```

  Le corps, en français, contient la ligne `Closes #14`. Cette ligne est ce qui ferme l'issue à la fusion dans `main`. Il contient aussi un résumé de l'écran (le prochain jour utile, la bascule 1 h après le retour, les deux cartes, l'absence affichée), un lien vers la spec et le plan, la mention « aucun `rules:deploy` » et l'action du propriétaire (ajouter l'e-mail de l'enfant concerné, puis lancer l'import).
- [ ] **Step 4 : vérifier le lien avec l'issue.** `GH_TOKEN=… gh pr view --json closingIssuesReferences --jq '.closingIssuesReferences[].number'`. Attendu : `14`.
- [ ] **Step 5 : ne pas fusionner.** La fusion revient au propriétaire.

## Après le plan (hors dépôt, propriétaire)

Ajouter l'`email` de l'enfant concerné dans `data/import.json`, lancer l'import, puis vérifier sur son téléphone avant Noël. Aucun `rules:deploy`.
