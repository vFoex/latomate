// Script de génération de données de démo pour screenshots
// À copier-coller dans la console DevTools de l'extension

(async function generateDemoData() {
  console.log('🍅 Démarrage génération de données...');

  // 1. VÉRIFIER LE STORAGE ACTUEL
  const current = await chrome.storage.local.get(null);
  console.log('📦 Storage actuel:', Object.keys(current));
  
  // 2. CRÉER LES TAGS
  const demoTags = [
    { name: 'Development', color: '#3498db' },
    { name: 'Design', color: '#9b59b6' },
    { name: 'Writing', color: '#e67e22' },
    { name: 'Meeting', color: '#e74c3c' },
    { name: 'Learning', color: '#2ecc71' },
    { name: 'Client Work', color: '#f39c12' },
    { name: 'Research', color: '#1abc9c' },
    { name: 'Planning', color: '#34495e' }
  ];

  const createdTags = demoTags.map((tag, index) => ({
    id: `tag_${Date.now() + index}`,
    name: tag.name,
    color: tag.color,
    createdAt: Date.now() + index
  }));

  console.log('🏷️ Tags à créer:', createdTags);

  // 3. SAUVEGARDER LES TAGS
  await chrome.storage.local.set({ userTags: createdTags });
  console.log('✅ Tags sauvegardés');

  // 4. VÉRIFIER QUE LES TAGS SONT BIEN SAUVEGARDÉS
  const checkTags = await chrome.storage.local.get('userTags');
  console.log('✔️ Tags dans storage après sauvegarde:', checkTags.userTags);

  // 5. GÉNÉRER DES SESSIONS AVEC TAGS
  const existingSessions = current.sessions || [];
  console.log(`📝 Sessions existantes: ${existingSessions.length}`);

  const newSessions = [];
  const now = Date.now();
  const sessionTypes = ['work', 'shortBreak', 'longBreak'];
  const durations = { 
    work: 25 * 60 * 1000, 
    shortBreak: 5 * 60 * 1000, 
    longBreak: 15 * 60 * 1000 
  };

  // Créer 60 sessions sur les 30 derniers jours
  for (let i = 0; i < 60; i++) {
    const daysAgo = Math.floor(Math.random() * 30);
    const hoursOffset = 9 + Math.floor(Math.random() * 8); // 9h-17h
    const minutesOffset = Math.floor(Math.random() * 60);
    
    const sessionDate = new Date(now - daysAgo * 24 * 60 * 60 * 1000);
    sessionDate.setHours(hoursOffset, minutesOffset, 0, 0);
    
    const sessionType = i % 4 === 3 ? 'longBreak' : (i % 4 === 0 ? 'work' : 'shortBreak');
    const duration = durations[sessionType];
    const startTime = sessionDate.getTime();
    const endTime = startTime + duration;

    // Ajouter 1-3 tags aléatoires pour les sessions de travail
    const sessionTags = [];
    if (sessionType === 'work') {
      const numTags = 1 + Math.floor(Math.random() * 3); // 1-3 tags
      const shuffled = [...createdTags].sort(() => 0.5 - Math.random());
      for (let j = 0; j < numTags; j++) {
        sessionTags.push(shuffled[j].id);
      }
    }

    newSessions.push({
      id: `session_${startTime}_${Math.random().toString(36).substr(2, 9)}`,
      type: sessionType,
      startTime: startTime,
      endTime: endTime,
      duration: duration,
      completed: true,
      tags: sessionTags
    });
  }

  // Combiner avec les sessions existantes et trier
  const allSessions = [...existingSessions, ...newSessions].sort((a, b) => a.startTime - b.startTime);

  // 6. SAUVEGARDER LES SESSIONS
  await chrome.storage.local.set({ sessions: allSessions });
  console.log(`✅ Sessions sauvegardées: ${allSessions.length} total (${newSessions.length} nouvelles)`);

  // 7. STATISTIQUES
  const workSessions = allSessions.filter(s => s.type === 'work');
  const sessionsWithTags = workSessions.filter(s => s.tags && s.tags.length > 0);
  
  console.log('\n📊 STATISTIQUES:');
  console.log(`  Total sessions: ${allSessions.length}`);
  console.log(`  Sessions de travail: ${workSessions.length}`);
  console.log(`  Sessions avec tags: ${sessionsWithTags.length}`);
  
  const tagStats = {};
  createdTags.forEach(tag => {
    const count = workSessions.filter(s => s.tags && s.tags.includes(tag.id)).length;
    tagStats[tag.name] = count;
  });
  
  console.log('\n🏷️ SESSIONS PAR TAG:');
  Object.entries(tagStats).forEach(([name, count]) => {
    console.log(`  ${name}: ${count} sessions`);
  });

  console.log('\n🎉 TERMINÉ!');
  console.log('💡 Ferme COMPLÈTEMENT la page Settings/Stats et ré-ouvre là');
  console.log('💡 Ou recharge l\'extension : chrome://extensions/ > icône refresh');

  return { tags: createdTags, sessions: allSessions, stats: tagStats };
})();
