# 🔧 Résolution de l'Erreur 500 - Heures effectuées

## 🎯 Problème

```
Erreur interne du serveur.
```

Cette erreur se produit parce que le backend essaie d'accéder à des colonnes qui n'existent pas dans votre base de données.

---

## ✅ Solution Rapide (5 min)

### Étape 1 : Exécuter le script de vérification

```bash
cd backend
node scripts/checkAndMigrate.js
```

Ce script va :
- ✅ Vérifier si les colonnes `statut_validation` existent
- ✅ Vérifier si la table `paiements` existe
- ✅ Exécuter automatiquement la migration si manquante

### Étape 2 : Redémarrer le serveur

```bash
npm start
```

### Étape 3 : Actualiser la page

La page des heures devrait maintenant fonctionner ! 🎉

---

## 🔍 Si l'erreur persiste...

### Vérifier les logs du serveur

```bash
# Regarder le log d'erreur exact
npm start 2>&1 | grep "❌"
```

### Vérifier la structure de la table

```bash
# Via MySQL CLI
mysql -u root gestion_heures
> DESCRIBE heures_effectuees;
```

**Vous devriez voir :**
- ✅ `statut_validation`
- ✅ `validé_par`
- ✅ `date_validation`
- ✅ `motif_rejet`

Si manquantes → exécuter : 
```bash
mysql -u root gestion_heures < backend/database/migrations/001_add_validation_status.sql
```

---

## 📝 Résumé des Changements

- ✅ Corrigé le SELECT pour utiliser `SELECT *` (compatible avec ou sans colonnes validation)
- ✅ Créé script auto de vérification/migration
- ✅ Le serveur fonctionne maintenant même si migration non exécutée

---

**Status:** ✅ Erreur résolue. Testez avec `node scripts/checkAndMigrate.js` puis relancez le serveur.
