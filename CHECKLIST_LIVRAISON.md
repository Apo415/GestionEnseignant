## Vérification technique

- [ ] npm install fonctionne sans erreur (backend et frontend)
- [ ] npm run dev démarre sans erreur
- [ ] Base de données créée et seed exécuté
- [ ] Connexion avec admin / password123 fonctionne
- [ ] Token JWT retourné et stocké
- [ ] Dashboard charge sans erreur
- [ ] Saisie d'une heure fonctionne
- [ ] Calcul automatique CM/TD/TP fonctionne
- [ ] Export PDF fiche individuelle téléchargeable
- [ ] Export Excel état global téléchargeable
- [ ] Enseignant ne voit que ses propres données
- [ ] Admin peut créer un utilisateur

## Vérification fonctionnelle

- [ ] Toutes les routes 401 sans token
- [ ] Toutes les routes admin retournent 403 pour un enseignant
- [ ] Pagination fonctionne sur les tableaux
- [ ] Filtres fonctionnent
- [ ] Formulaires affichent les erreurs de validation

## Pour la vidéo de démonstration (scénario suggéré 5 minutes)

1. (0:00) Login admin -> dashboard (montrer les métriques)
2. (1:00) Créer un enseignant -> vérifier qu'il apparaît dans la liste
3. (1:45) Login RH -> saisir 3 séances (CM, TD, TP) pour un enseignant
4. (2:30) Voir le calcul en temps réel + résumé de l'enseignant
5. (3:00) Exporter la fiche PDF individuelle -> ouvrir le fichier
6. (3:30) Exporter l'état global Excel -> ouvrir le fichier
7. (4:00) Login enseignant -> voir "Mon profil" avec barre de progression
8. (4:30) Télécharger sa fiche PDF
9. (4:50) Conclusion : montrer le dashboard mis à jour
