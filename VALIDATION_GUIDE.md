# 🎯 Guide d'Utilisation - Système de Validation des Heures et Gestion du Paiement

## 📋 Sommaire

1. [Vue d'ensemble](#vue-densemble)
2. [Installation et migration](#installation-et-migration)
3. [Endpoints API](#endpoints-api)
4. [Workflows](#workflows)
5. [Exemples d'utilisation](#exemples-dutilisation)
6. [Troubleshooting](#troubleshooting)

---

## 🎯 Vue d'ensemble

Le système a été mis à jour pour permettre à la **RH de valider les heures** avant que l'enseignant ne soit payé. Voici le workflow général :

```
1. Admin/RH crée une séance → Statut : "en_attente"
                                ↓
2. RH valide la séance → Statut : "validé" (ou "rejeté")
                                ↓
3. Paiement calculé UNIQUEMENT sur heures validées
                                ↓
4. Admin approuve le paiement → Statut : "approuvé"
                                ↓
5. Admin marque comme payé → Statut : "payé"
```

---

## 🔧 Installation et migration

### Étape 1 : Mettre à jour la base de données

Exécutez le script SQL fourni pour mettre à jour le schéma :

```bash
# Via MySQL Workbench, MySQL CLI, ou PhpMyAdmin
mysql -u root gestion_heures < backend/database/migrations/001_add_validation_status.sql

# Ou directement via le fichier schema.sql (à réexécuter si rupture complète)
mysql -u root gestion_heures < backend/database/schema.sql
```

**Modifications apportées :**
- ✅ Ajout de 4 colonnes à `heures_effectuees` : `statut_validation`, `validé_par`, `date_validation`, `motif_rejet`
- ✅ Création de la table `paiements` pour agréger les statuts de paiement
- ✅ Mise à jour de la vue `vue_heures_enseignant` avec colonnes validées

### Étape 2 : Redémarrer le serveur

```bash
cd backend
npm install  # (si première exécution)
npm start
```

---

## 📡 Endpoints API

### 1️⃣ GET `/api/v1/validations`

**Récupérer la liste des heures en attente de validation**

- **Rôles autorisés:** RH, Admin
- **Query params:**
  - `?enseignant=ID` — Filtrer par enseignant
  - `?annee=ID` — Filtrer par année académique
  - `?page=1` — Numéro de page (défaut: 1)
  - `?limit=20` — Nombre de résultats par page (défaut: 20, max: 100)

**Réponse :**
```json
{
  "success": true,
  "data": [
    {
      "id": 123,
      "date_cours": "2026-04-15",
      "type_heure": "CM",
      "duree": "1.50",
      "statut_validation": "en_attente",
      "enseignant_nom": "Dupont Jean",
      "matiere_intitule": "Mathématiques L1",
      "date_saisie": "2026-04-30T10:30:00Z"
    }
  ],
  "pagination": {
    "total": 42,
    "page": 1,
    "limit": 20,
    "totalPages": 3,
    "hasNextPage": true
  }
}
```

---

### 2️⃣ PUT `/api/v1/validations/:id`

**Valider ou rejeter une séance**

- **Rôles autorisés:** RH, Admin
- **URL params:**
  - `:id` — ID de la séance à valider
- **Body:**
  ```json
  {
    "statut": "validé",  // ou "rejeté"
    "motif_rejet": "Enseignant absent le jour du cours"  // Obligatoire si rejeté
  }
  ```

**Réponse (succès) :**
```json
{
  "success": true,
  "message": "Séance validé avec succès.",
  "data": {
    "id": 123,
    "date_cours": "2026-04-15",
    "type_heure": "CM",
    "duree": "1.50",
    "statut_validation": "validé",
    "validé_par": 5,
    "date_validation": "2026-04-30T14:25:00Z",
    "motif_rejet": null
  },
  "paiement_statut": {
    "id_enseignant": 7,
    "montant_total": "15000.00",
    "heures_complementaires": "2.50",
    "nombre_seances_validees": 8,
    "statut": "en_attente"
  }
}
```

**Erreurs possibles :**
- `409` — Séance déjà traitée
- `400` — Motif du rejet manquant (si statut = rejeté)

---

### 3️⃣ GET `/api/v1/validations/stats/synthese`

**Afficher la synthèse RH (heures en attente/validées/rejetées et paiements)**

- **Rôles autorisés:** RH, Admin
- **Query params:**
  - `?annee=ID` — Année académique (défaut: année active)

**Réponse :**
```json
{
  "success": true,
  "id_annee": 1,
  "synthese": [
    {
      "id_enseignant": 7,
      "enseignant_nom": "Dupont Jean",
      "taux_horaire": "10000.00",
      "nom_departement": "Informatique",
      "nb_en_attente": 3,
      "heures_en_attente": "4.50",
      "nb_validees": 8,
      "heures_validees": "12.00",
      "nb_rejetees": 1,
      "heures_rejetees": "1.50",
      "paiement_statut": "en_attente",
      "montant_total": "15000.00",
      "heures_complementaires": "2.50"
    }
  ],
  "totaux": {
    "total_en_attente": 12,
    "total_validees": 45,
    "total_rejetees": 5,
    "montant_total_paiement": "285000.00"
  }
}
```

---

## 🔄 Workflows

### Workflow 1 : Validation Simple

```bash
# 1. Admin crée une séance (statut automatiquement = "en_attente")
curl -X POST http://localhost:5000/api/v1/heures \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "date_cours": "2026-04-15",
    "type_heure": "CM",
    "duree": 1.5,
    "id_enseignant": 7,
    "id_matiere": 1
  }'

# 2. RH récupère la liste des heures en attente
curl http://localhost:5000/api/v1/validations \
  -H "Authorization: Bearer RH_TOKEN"

# 3. RH valide la séance
curl -X PUT http://localhost:5000/api/v1/validations/123 \
  -H "Authorization: Bearer RH_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"statut": "validé"}'

# ✅ Paiement mis à jour automatiquement
```

### Workflow 2 : Rejet avec Motif

```bash
# RH rejette la séance avec justification
curl -X PUT http://localhost:5000/api/v1/validations/123 \
  -H "Authorization: Bearer RH_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "statut": "rejeté",
    "motif_rejet": "Enseignant absent le jour du cours - justificatif fourni"
  }'

# ✅ Séance exclue du paiement, motif archivé
```

### Workflow 3 : Synthèse RH Dashboard

```bash
# RH consulte la synthèse pour visualiser d'un coup d'œil
curl http://localhost:5000/api/v1/validations/stats/synthese?annee=1 \
  -H "Authorization: Bearer RH_TOKEN"

# Affiche :
# - Heures en attente par enseignant
# - Heures validées par enseignant
# - Total des paiements en attente
# - Statut de chaque paiement
```

---

## 📊 Exemples d'utilisation

### Cas 1 : Enseignant a 12h validées, contrat de 10h

```
total_heures_validees = 12h × coefficient = 12h équivalentes
heures_normales = MIN(12, 10) = 10h
heures_complementaires = MAX(0, 12 - 10) = 2h
montant = 2h × 10 000 FCFA/h = 20 000 FCFA
```

**Vue paiement :**
```json
{
  "heures_contrat": "10.00",
  "total_heures_equiv_validees": "12.00",
  "heures_complementaires_validees": "2.00",
  "montant_validé": "20000.00"  // ← Basé sur validées uniquement
}
```

### Cas 2 : 2 séances validées, 1 rejetée

```
Séance 1 (CM 2h) → VALIDÉE
Séance 2 (TD 1h) → VALIDÉE
Séance 3 (TP 1.5h) → REJETÉE (motif: "équipement défaillant")

Calcul paiement :
- Ne compte QUE Séance 1 + Séance 2 dans le montant
- Séance 3 reste dans la DB avec motif_rejet = "équipement défaillant"
- Audit trail complet : qui a rejeté, quand, pourquoi
```

---

## 🔍 Vue SQL - Calcul du Montant Validé

```sql
-- Vérifier les heures validées pour un enseignant
SELECT 
  e.nom,
  e.prenom,
  e.heures_contrat,
  e.taux_horaire,
  
  -- Heures brutes validées
  SUM(CASE WHEN h.statut_validation = 'validé' THEN h.duree ELSE 0 END) as heures_brutes_validees,
  
  -- Heures équivalentes validées
  SUM(CASE WHEN h.statut_validation = 'validé' 
        THEN h.duree * pe.coefficient ELSE 0 END) as heures_equiv_validees,
  
  -- Montant basé UNIQUEMENT sur heures validées
  (SUM(CASE WHEN h.statut_validation = 'validé' 
        THEN h.duree * pe.coefficient ELSE 0 END) - e.heures_contrat) * e.taux_horaire as montant_paiement
  
FROM enseignants e
LEFT JOIN heures_effectuees h ON h.id_enseignant = e.id
LEFT JOIN parametres_equivalence pe ON pe.type_heure = h.type_heure
WHERE e.id = 7 AND h.id_annee = 1
GROUP BY e.id;
```

---

## ⚙️ Actions Logging

Les actions suivantes sont enregistrées dans `logs_actions` :

| Action | Déclencheur | Détails enregistrés |
|--------|-----------|-------------------|
| `VALIDATE_HEURE` | RH valide une séance | statut_ancien, statut_nouveau, id_heure |
| `REJECT_HEURE` | RH rejette une séance | statut_ancien, statut_nouveau, motif_rejet |
| `UPDATE_PAIEMENT_STATUS` | Mise à jour auto du paiement | montant_ancien, montant_nouveau, nb_seances |

---

## 🐛 Troubleshooting

### ❌ "Statut invalide. Valeurs acceptées : validé, rejeté."

**Cause :** Body mal formaté  
**Solution :**
```json
{
  "statut": "validé"  // ✅ Correct (ou "rejeté")
}
```

### ❌ "Le motif du rejet est obligatoire si le statut est 'rejeté'."

**Cause :** Vous tentez de rejeter sans justification  
**Solution :**
```json
{
  "statut": "rejeté",
  "motif_rejet": "Raison du rejet (minimum 5 caractères)"
}
```

### ❌ "Cette séance a déjà été traitée (statut: validé)."

**Cause :** Vous tentez de revalider une séance déjà validée  
**Solution :** Vérifiez le `statut_validation` avant de la retraiter

### ❌ Le montant de paiement ne change pas après validation

**Cause :** Vérifiez que la séance est vraiment validée (statut_validation = 'validé')  
**Solution :**
```sql
-- Vérifier le statut
SELECT id, statut_validation FROM heures_effectuees WHERE id = 123;
```

---

## 📱 Intégration Frontend (À Faire)

### Pages à créer

1. **Page de validation RH** → `/heures/validation`
   - Liste paginée des heures "en_attente"
   - Boutons "Valider" / "Rejeter" par séance
   - Modal pour saisir le motif de rejet
   - Synthèse en-tête : X heures en attente, montant total

2. **Dashboard RH** → `/dashboard`
   - Widget "Paiements en attente" (montant total)
   - Widget "Heures à valider" (nombre)
   - Lien direct vers page de validation

3. **Détail paiement enseignant** → `/paiements/:id_enseignant/:id_annee`
   - Breakdown des heures (validées vs. rejetées vs. en attente)
   - Statut de paiement global
   - Historique des validations

---

## ✅ Checklist de déploiement

- [ ] Migration SQL exécutée
- [ ] Serveur redémarré
- [ ] Endpoints testés avec Postman/curl
- [ ] Page validation RH créée au frontend
- [ ] Permissions RBAC vérifiées (RH peut valider, enseignant ne peut pas)
- [ ] Audit trail vérifié (logs_actions)
- [ ] Tests E2E : création → validation → paiement → payé
- [ ] Documentation mise à jour

---

**Questions ?** Consultez le plan d'implémentation : `C:\Users\E-Net\.claude\plans\indexed-wibbling-abelson.md`
