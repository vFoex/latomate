// Internationalization utilities for LaTomate

export type Language = 'en' | 'fr';

interface Translations {
  [key: string]: {
    en: string;
    fr: string;
  };
}

const translations: Translations = {
  // App title
  'app.title': {
    en: 'LaTomate',
    fr: 'LaTomate',
  },
  'app.madeBy': {
    en: 'Made by',
    fr: 'Fait par',
  },

  // Session types
  'session.work': {
    en: 'Work Session',
    fr: 'Session de travail',
  },
  'session.shortBreak': {
    en: 'Short Break',
    fr: 'Petite pause',
  },
  'session.longBreak': {
    en: 'Long Break',
    fr: 'Grande pause',
  },

  // Buttons
  'button.start': {
    en: 'Start',
    fr: 'Démarrer',
  },
  'button.resume': {
    en: 'Resume',
    fr: 'Reprendre',
  },
  'button.pause': {
    en: 'Pause',
    fr: 'Pause',
  },
  'button.reset': {
    en: 'Reset',
    fr: 'Reset',
  },
  'button.skipBreak': {
    en: 'Skip break',
    fr: 'Passer la pause',
  },
  'button.newCycle': {
    en: 'New cycle',
    fr: 'Nouveau cycle',
  },

  // Menu
  'menu.statistics': {
    en: 'Statistics',
    fr: 'Statistiques',
  },
  'menu.settings': {
    en: 'Settings',
    fr: 'Paramètres',
  },
  'menu.share': {
    en: 'Share LaTomate',
    fr: 'Partager LaTomate',
  },
  'menu.shareCopied': {
    en: 'Link copied!',
    fr: 'Lien copié !',
  },
  'review.message': {
    en: '🍅 {count} tomatoes harvested! If LaTomate helps you focus, a 10-second review helps a one-person project more than you\'d think.',
    fr: '🍅 {count} tomates récoltées ! Si LaTomate vous aide, un avis de 10 secondes compte énormément pour un projet fait par une seule personne.',
  },
  'review.leave': {
    en: 'Leave a review',
    fr: 'Laisser un avis',
  },
  'review.later': {
    en: 'Later',
    fr: 'Plus tard',
  },
  'review.never': {
    en: 'Don\'t ask again',
    fr: 'Ne plus demander',
  },
  'popup.error': {
    en: 'The timer didn\'t respond. Please try again.',
    fr: 'Le minuteur n\'a pas répondu. Veuillez réessayer.',
  },

  // Stats
  'stats.completedPomodoros': {
    en: 'Completed Pomodoros',
    fr: 'Pomodoros complétés',
  },

  // Notifications
  'notification.work.title': {
    en: 'Work session complete 🍅',
    fr: 'Session de travail terminée 🍅',
  },
  'notification.work.message': {
    en: 'Great job! Time for a break.',
    fr: 'Bravo ! C\'est l\'heure de la pause.',
  },
  'notification.break.title': {
    en: 'Break over',
    fr: 'Pause terminée',
  },
  'notification.break.message': {
    en: 'Ready for the next session?',
    fr: 'Prêt pour la prochaine session ?',
  },
  'notification.away.title': {
    en: 'Completed while you were away',
    fr: 'Terminée pendant votre absence',
  },
  'notification.away.work': {
    en: 'Your work session ended at {time}. Time for a break.',
    fr: 'Votre session de travail s\'est terminée à {time}. C\'est l\'heure de la pause.',
  },
  'notification.away.break': {
    en: 'Your break ended at {time}.',
    fr: 'Votre pause s\'est terminée à {time}.',
  },

  // Options Page
  'options.title': {
    en: 'Settings',
    fr: 'Paramètres',
  },
  'options.tab.general': {
    en: 'General',
    fr: 'Général',
  },
  'options.tab.timer': {
    en: 'Timer',
    fr: 'Minuteur',
  },
  'options.tab.theme': {
    en: 'Theme',
    fr: 'Thème',
  },

  // General Settings
  'general.language': {
    en: 'Language',
    fr: 'Langue',
  },
  'general.language.description': {
    en: 'Choose your preferred language',
    fr: 'Choisissez votre langue préférée',
  },
  'general.notifications': {
    en: 'Notifications',
    fr: 'Notifications',
  },
  'general.notifications.description': {
    en: 'Show notifications when sessions complete',
    fr: 'Afficher les notifications à la fin des sessions',
  },

  // Timer Settings
  'timer.mode': {
    en: 'Timer Mode',
    fr: 'Mode de minuteur',
  },
  'timer.mode.description': {
    en: 'Select your preferred work/break duration pattern',
    fr: 'Sélectionnez votre rythme de travail/pause préféré',
  },
  'timer.mode.pomodoro': {
    en: 'Pomodoro Classic',
    fr: 'Pomodoro Classique',
  },
  'timer.mode.pomodoro.desc': {
    en: '25 min work / 5 min break',
    fr: '25 min travail / 5 min pause',
  },
  'timer.mode.intensive': {
    en: 'Intensive Mode',
    fr: 'Mode Intensif',
  },
  'timer.mode.intensive.desc': {
    en: '45 min work / 15 min break',
    fr: '45 min travail / 15 min pause',
  },
  'timer.mode.52-17': {
    en: 'Developer Mode',
    fr: 'Mode Développeur',
  },
  'timer.mode.52-17.desc': {
    en: '52 min work / 17 min break (popular among devs)',
    fr: '52 min travail / 17 min pause (populaire chez les devs)',
  },
  'timer.mode.custom': {
    en: 'Custom Mode',
    fr: 'Mode Personnalisé',
  },
  'timer.mode.custom.desc': {
    en: 'Set your own durations',
    fr: 'Définissez vos propres durées',
  },
  'timer.custom.work': {
    en: 'Work duration (minutes)',
    fr: 'Durée de travail (minutes)',
  },
  'timer.custom.shortBreak': {
    en: 'Short break (minutes)',
    fr: 'Petite pause (minutes)',
  },
  'timer.custom.longBreak': {
    en: 'Long break (minutes)',
    fr: 'Grande pause (minutes)',
  },
  'timer.custom.interval': {
    en: 'Long break after',
    fr: 'Grande pause après',
  },
  'timer.custom.interval.sessions': {
    en: 'sessions',
    fr: 'sessions',
  },

  // Theme Settings
  'theme.mode': {
    en: 'Theme',
    fr: 'Thème',
  },
  'theme.mode.description': {
    en: 'Choose your color scheme preference',
    fr: 'Choisissez votre préférence de couleurs',
  },
  'theme.light': {
    en: 'Light',
    fr: 'Clair',
  },
  'theme.dark': {
    en: 'Dark',
    fr: 'Sombre',
  },
  'theme.auto': {
    en: 'Auto',
    fr: 'Automatique',
  },
  'theme.auto.description': {
    en: 'Follows your system preference',
    fr: 'Suit les préférences système',
  },

  // Common
  'common.save': {
    en: 'Save',
    fr: 'Enregistrer',
  },
  'common.saved': {
    en: 'Saved!',
    fr: 'Enregistré !',
  },
  'common.cancel': {
    en: 'Cancel',
    fr: 'Annuler',
  },

  // Stats page
  'stats.title': {
    en: 'Statistics',
    fr: 'Statistiques',
  },
  'stats.tabs.overview': {
    en: 'Overview',
    fr: 'Vue d\'ensemble',
  },
  'stats.tabs.details': {
    en: 'Details',
    fr: 'Détails',
  },
  'stats.tabs.charts': {
    en: 'Charts',
    fr: 'Graphiques',
  },
  'stats.tabs.tags': {
    en: 'Tags',
    fr: 'Tags',
  },
  'stats.today': {
    en: 'Today',
    fr: 'Aujourd\'hui',
  },
  'stats.thisWeek': {
    en: 'This Week',
    fr: 'Cette semaine',
  },
  'stats.thisMonth': {
    en: 'This Month',
    fr: 'Ce mois',
  },

  // Tags (v0.5.0+)
  'tags.title': {
    en: 'Tags',
    fr: 'Tags',
  },
  'tags.description': {
    en: 'Organize your sessions with custom tags',
    fr: 'Organisez vos sessions avec des tags personnalisés',
  },
  'tags.addNew': {
    en: 'Add Tag',
    fr: 'Ajouter un tag',
  },
  'tags.tagName': {
    en: 'Tag Name',
    fr: 'Nom du tag',
  },
  'tags.tagColor': {
    en: 'Color',
    fr: 'Couleur',
  },
  'tags.delete': {
    en: 'Delete',
    fr: 'Supprimer',
  },
  'tags.selectTags': {
    en: 'Select tags for this session',
    fr: 'Sélectionnez les tags pour cette session',
  },
  'tags.noTags': {
    en: 'No tags yet. Create one in settings!',
    fr: 'Aucun tag pour le moment. Créez-en un dans les paramètres !',
  },

  'stats.sessions': {
    en: 'Sessions',
    fr: 'Sessions',
  },
  'stats.session': {
    en: 'session',
    fr: 'session',
  },
  'stats.focusTime': {
    en: 'Focus Time',
    fr: 'Temps de focus',
  },
  'stats.currentStreak': {
    en: 'Current Streak',
    fr: 'Série actuelle',
  },
  'stats.days': {
    en: 'days',
    fr: 'jours',
  },
  'stats.streakAtRisk': {
    en: '🍅 Finish one session today to keep it alive',
    fr: '🍅 Terminez une session aujourd\'hui pour la garder',
  },
  'stats.hours': {
    en: 'hours',
    fr: 'heures',
  },
  'stats.minutes': {
    en: 'minutes',
    fr: 'minutes',
  },
  'stats.completed': {
    en: 'Completed',
    fr: 'Complétées',
  },
  'stats.interrupted': {
    en: 'Interrupted',
    fr: 'Interrompues',
  },
  'stats.totalSessions': {
    en: 'Total Sessions',
    fr: 'Sessions totales',
  },
  'stats.workSessions': {
    en: 'Work Sessions',
    fr: 'Sessions de travail',
  },
  'stats.completionRate': {
    en: 'Completion Rate',
    fr: 'Taux de complétion',
  },
  'stats.charts.sessionsOverTime': {
    en: 'Sessions Over Time',
    fr: 'Sessions au fil du temps',
  },
  'stats.charts.focusTimeByDay': {
    en: 'Focus Time by Day',
    fr: 'Temps de focus par jour',
  },
  'stats.charts.sessionsByType': {
    en: 'Sessions by Type',
    fr: 'Sessions par type',
  },
  'stats.charts.completionRate': {
    en: 'Completion Rate',
    fr: 'Taux de complétion',
  },
  'stats.charts.work': {
    en: 'Work',
    fr: 'Travail',
  },
  'stats.charts.shortBreak': {
    en: 'Short Break',
    fr: 'Pause courte',
  },
  'stats.charts.longBreak': {
    en: 'Long Break',
    fr: 'Pause longue',
  },
  'stats.charts.last7days': {
    en: 'Last 7 Days',
    fr: '7 derniers jours',
  },
  'stats.charts.last30days': {
    en: 'Last 30 Days',
    fr: '30 derniers jours',
  },
  'stats.activityHeatmap': {
    en: 'Activity Heatmap',
    fr: 'Carte de chaleur d\'activité',
  },
  'stats.last12Months': {
    en: 'in the last 12 months',
    fr: 'dans les 12 derniers mois',
  },
  'stats.less': {
    en: 'Less',
    fr: 'Moins',
  },
  'stats.more': {
    en: 'More',
    fr: 'Plus',
  },

  // Feedback Section
  'feedback.title': {
    en: 'Help us improve LaTomate',
    fr: 'Aidez-nous à améliorer LaTomate',
  },
  'feedback.description': {
    en: 'Your feedback helps make LaTomate better for everyone! Share your thoughts, request features, or report issues.',
    fr: 'Vos retours aident à améliorer LaTomate pour tout le monde ! Partagez vos idées, demandez des fonctionnalités ou signalez des problèmes.',
  },
  'feedback.rate': {
    en: 'Rate on Chrome Store',
    fr: 'Noter sur Chrome Store',
  },
  'feedback.suggest': {
    en: 'Suggest a Feature',
    fr: 'Suggérer une fonctionnalité',
  },
  'feedback.bug': {
    en: 'Report a Bug',
    fr: 'Signaler un bug',
  },
  'feedback.note': {
    en: '💡 Your suggestions directly influence our roadmap!',
    fr: '💡 Vos suggestions influencent directement notre feuille de route !',
  },

  // Statistics page
  'stats.loading': { en: 'Loading statistics…', fr: 'Chargement des statistiques…' },
  'stats.empty.title': { en: 'No sessions yet', fr: 'Aucune session pour l\'instant' },
  'stats.empty.text': {
    en: 'Start a Pomodoro session to see your statistics here!',
    fr: 'Lancez une session Pomodoro pour voir vos statistiques ici !',
  },
  'stats.filter.date': { en: 'Date:', fr: 'Date :' },
  'stats.filter.all': { en: 'All time', fr: 'Depuis le début' },
  'stats.filter.today': { en: 'Today', fr: 'Aujourd\'hui' },
  'stats.filter.week': { en: 'Last 7 days', fr: '7 derniers jours' },
  'stats.filter.month': { en: 'Last 30 days', fr: '30 derniers jours' },
  'stats.filter.custom': { en: 'Custom period', fr: 'Période personnalisée' },
  'stats.filter.from': { en: 'From:', fr: 'Du :' },
  'stats.filter.to': { en: 'To:', fr: 'Au :' },
  'stats.filter.type': { en: 'Type:', fr: 'Type :' },
  'stats.filter.allTypes': { en: 'All types', fr: 'Tous les types' },
  'stats.filter.mode': { en: 'Mode:', fr: 'Mode :' },
  'stats.filter.allModes': { en: 'All modes', fr: 'Tous les modes' },
  'stats.filter.results': { en: 'Showing {shown} of {total} sessions', fr: '{shown} sessions affichées sur {total}' },
  'stats.details.noResults': { en: 'No sessions found', fr: 'Aucune session trouvée' },
  'stats.details.noResultsText': { en: 'Try adjusting your filters', fr: 'Essayez de modifier vos filtres' },
  'stats.table.type': { en: 'Type', fr: 'Type' },
  'stats.table.mode': { en: 'Mode', fr: 'Mode' },
  'stats.table.start': { en: 'Start time', fr: 'Début' },
  'stats.table.duration': { en: 'Duration', fr: 'Durée' },
  'stats.table.status': { en: 'Status', fr: 'Statut' },
  'stats.table.tags': { en: 'Tags', fr: 'Tags' },
  'stats.table.actions': { en: 'Actions', fr: 'Actions' },
  'stats.status.completed': { en: 'Completed', fr: 'Terminée' },
  'stats.status.interrupted': { en: 'Interrupted', fr: 'Interrompue' },
  'stats.status.pending': { en: 'In progress', fr: 'En cours' },
  'stats.delete.title': { en: 'Delete session', fr: 'Supprimer la session' },
  'stats.delete.confirm': {
    en: 'Delete this session? This can\'t be undone.',
    fr: 'Supprimer cette session ? Cette action est définitive.',
  },
  'stats.delete.failed': {
    en: 'The session couldn\'t be deleted. Please try again.',
    fr: 'La session n\'a pas pu être supprimée. Veuillez réessayer.',
  },
  'stats.charts.noData': { en: 'No data to display', fr: 'Aucune donnée à afficher' },
  'stats.charts.noDataText': {
    en: 'Complete some sessions to see your charts and analytics!',
    fr: 'Terminez quelques sessions pour voir vos graphiques et analyses !',
  },
  'stats.tags.average': { en: 'Avg. per session', fr: 'Moyenne par session' },
  'stats.charts.excellent': { en: 'Excellent!', fr: 'Excellent !' },
  'stats.charts.goodJob': { en: 'Good job!', fr: 'Bien joué !' },
  'stats.charts.day': { en: 'Day', fr: 'Jour' },
  'stats.charts.keepGoing': { en: 'Keep going!', fr: 'Continuez !' },
  'stats.tags.emptyTitle': { en: 'No tagged sessions yet', fr: 'Aucune session avec un tag pour l\'instant' },
  'stats.tags.emptyText': {
    en: 'Add tags to your sessions to see statistics here',
    fr: 'Ajoutez des tags à vos sessions pour voir leurs statistiques ici',
  },
  'stats.tags.sessions': { en: 'Sessions', fr: 'Sessions' },
  'stats.tags.totalTime': { en: 'Total time', fr: 'Temps total' },
  'stats.tags.completionRate': { en: 'Completion rate', fr: 'Taux de réussite' },
};

export function getTranslation(key: string, lang: Language = 'en'): string {
  return translations[key]?.[lang] || key;
}

export function getBrowserLanguage(): Language {
  const browserLang = navigator.language.toLowerCase();
  if (browserLang.startsWith('fr')) {
    return 'fr';
  }
  return 'en';
}

export function getStoredLanguage(): Promise<Language> {
  return new Promise((resolve) => {
    chrome.storage.local.get(['language'], (result) => {
      resolve(result.language || getBrowserLanguage());
    });
  });
}

export function setStoredLanguage(lang: Language): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.set({ language: lang }, () => {
      resolve();
    });
  });
}
