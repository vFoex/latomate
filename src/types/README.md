# Types Structure

Ce dossier contient tous les types TypeScript pour LaTomate, organisés par catégorie.

## Structure des fichiers

### `timer.ts`
Types liés au fonctionnement du timer :
- `SessionType` - Type de session (work, shortBreak, longBreak)
- `TimerMode` - Mode du timer (pomodoro, intensive, 52-17, custom)
- `TimerStatus` - État du timer (idle, running, paused)
- `TimerStateV2` - L'état du timer stocké sous la clé `timerState` (schéma v2). Seul le service worker l'écrit ; on le lit avec `normalizeTimerState()` (`src/background/timerEngine.ts`)

### `session.ts`
Types liés à l'enregistrement et aux statistiques des sessions :
- `SessionRecord` - Enregistrement complet d'une session. Champs du schéma v2 : `status`, `localDate`, `tzOffsetMin`, `focusSec`
- `SessionStatus` - Issue d'une session (completed, interrupted, abandoned)

### `settings.ts`
Types liés aux tags de l'utilisateur :
- `SessionTag` - Un tag (id, nom, couleur, date de création)
- `UserTags` - La liste des tags stockée sous la clé `userTags`

### `index.ts`
Point d'entrée qui réexporte tous les types pour une importation simplifiée.

## Usage

### Import depuis l'index (recommandé)
```typescript
import type { SessionRecord, TimerMode, SessionType } from '../types';
```

### Import direct d'un fichier spécifique
```typescript
import type { SessionRecord } from '../types/session';
import type { TimerMode } from '../types/timer';
```

## Conventions

- Tous les types sont exportés avec `export type` pour éviter l'inclusion dans le bundle
- Les interfaces utilisent `PascalCase`
- Les types unions utilisent `PascalCase`
- Les commentaires expliquent les unités (minutes, seconds, etc.)
