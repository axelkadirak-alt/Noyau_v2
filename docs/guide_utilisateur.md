# Noyau Analyzer — Guide d'utilisation

> Outil d'analyse de ventes et d'optimisation des commandes pour grossistes.
> Tu donnes tes fichiers Excel, l'outil te dit **quoi commander, en quelle quantité, à quel moment**.

---

## 1. Objectif

**Te faire gagner du temps et de l'argent sur tes commandes fournisseurs en arrêtant de piloter à l'instinct.**

Concrètement, l'outil répond à 3 questions opérationnelles que tu te poses chaque semaine :

1. **Qu'est-ce que je dois commander cette semaine ?** (les produits avec DLC courte qui se vendent vite)
2. **Combien je commande ?** (quantité calibrée sur ta vélocité de ventes réelle, pas sur l'instinct)
3. **Quand est-ce que je dois recommander ?** (un calendrier de rappels par classe DLC)

Bonus : tu vois clairement **quels produits/catégories montent ou descendent**, et tu détectes les angles morts (un produit qui rapporte beaucoup, ou un qui meurt).

---

## 2. Comment l'utiliser — pas à pas

### Phase 1 — Démarrer avec tes ventes (dispo maintenant)

1. **Tu prépares ton Excel de ventes** avec au minimum ces colonnes :
   - **Date** de la vente
   - **Produit** (libellé)
   - **Quantité** vendue
   - *Optionnel mais fortement recommandé : Catégorie, Code/SKU, Prix unitaire, Client*

   Format accepté : `.xlsx`. Les noms de colonnes peuvent varier (l'outil reconnaît "Date", "DateVente", "Quantité", "Qte", etc. en français).

2. **Tu uploades** sur la page `/analyze` du dashboard Noyau, ou via la ligne de commande :
   ```bash
   python -m app.analyzer.cli ventes_2024_2025_2026.xlsx
   ```

3. **Tu reçois en moins de 30 secondes** :
   - La cartographie de tes ventes (catégorie × mois)
   - Le plan de commandes pour la semaine en cours
   - Le plan pour les 2 semaines suivantes
   - Un résumé "voici tes 5 actions" généré par IA

### Phase 2 — Affiner avec ton stock courant *(à brancher)*

Tu exportes ton état de stock (1 ligne par SKU + quantité dispo). L'outil ajuste alors la quantité suggérée :

```
qté à commander = qté cible (vélocité × horizon) − qté en stock
```

→ Tu évites de re-commander ce que tu as déjà.

### Phase 3 — Enrichir avec ton Excel d'achats *(à brancher)*

Tu donnes ton historique d'achats. L'outil en déduit automatiquement :

- **Pour chaque produit, quel(s) fournisseur(s)** tu utilises
- **Le prix d'achat moyen et la volatilité**
- **Le lead time réel** (délai entre commande et réception)
- **Tes MOQ et pack sizes implicites** (palette, carton)

→ Le plan de commandes devient un vrai **bon de commande par fournisseur**, prêt à envoyer.

---

## 3. Ce que tu vois sur le dashboard

Une fois ton Excel uploadé, tu as à l'écran (dans cet ordre) :

| Bloc | Ce que ça t'apprend |
|---|---|
| **KPI synthétiques** | Période couverte, nb de lignes, nb de catégories, nb d'actions à mener |
| **Résumé "À faire cette semaine"** | 5 bullet points actionnables générés par IA |
| **Calendrier de réassort** | 2 colonnes : actions urgentes cette semaine / à planifier sous 2 semaines |
| **Heatmap catégories × mois** | Sur 3 ans : tu vois d'un coup d'œil les saisonnalités et les pics |
| **Top 10 catégories** | Chiffre d'affaires, vélocité moyenne, croissance YoY |

Chaque action de réassort affiche : **produit, quantité suggérée, raison, cadence, priorité (1-3)**.

---

## 4. Avantages

### Vs. piloter à l'instinct
- **Décisions chiffrées** sur 3 ans de data, pas sur "il me semble que…"
- **Tu repères les changements faibles** : un produit qui glisse de −15 % par mois sans drame, tu le verrais 6 mois trop tard à l'œil
- **Tu anticipes la saisonnalité** : l'outil intègre la saisonnalité hebdo + annuelle automatiquement (boissons en été, BBQ, fêtes de fin d'année…)

### Vs. un ERP traditionnel
- **5 minutes au lieu de 2 heures de paramétrage** : tu uploades, c'est analysé
- **Pas de licence à 200€/mois** par poste
- **Le moteur tient dans 10 fichiers Python lisibles** — n'importe quel dev peut auditer les règles

### Vs. d'autres SaaS de stock
- **Tu restes maître de ta data** : tes Excel ne quittent pas ton serveur si tu héberges l'outil toi-même
- **Optimisation tokens IA** : moins de $0.001 par analyse complète
- **Mode dégradé sans IA** : si tu n'as pas configuré de clé API, l'outil te fournit quand même un plan textuel basique. Rien ne crash

### Vs. ne rien faire
- **Réduction du sur-stockage** sur les produits qui tournent peu
- **Réduction des ruptures** sur les produits qui tournent vite et qu'on oublie
- **Moins de casse DLC** : la classification DLC pousse à commander en hebdo ce qui doit l'être

---

## 5. Inconvénients et limites — sois lucide

### Ce que l'outil **ne fait pas** (encore)
- **N'envoie pas les commandes** aux fournisseurs. Il te dit quoi commander, tu valides et tu passes la commande.
- **Pas d'intégration directe avec ta caisse / ton ERP** pour l'instant. C'est de l'analyse à partir de fichiers Excel.
- **Pas de prévision long terme** (>30 jours). L'outil est calibré pour piloter ton réassort opérationnel, pas pour le budget annuel.
- **Pas de gestion multi-entrepôts** complexe : 1 grossiste = 1 plan. Si tu as plusieurs sites, il faut un upload par site.

### Limites de la qualité de l'analyse
- **Si l'historique de ventes est court** (<6 mois), la saisonnalité annuelle sera moins fiable. La saisonnalité hebdo, elle, suffit avec 6 semaines.
- **Si tes catégories sont trop génériques** ("Autres", "Divers"), la classification DLC sera "unknown" et l'outil défaut sur bi-mensuel. Plus tes catégories sont parlantes, meilleure est la cadence.
- **L'IA peut formuler le résumé** maladroitement sur un secteur très spécifique. Le LLM ne connaît pas ton métier comme toi.
- **Sans stock courant** (Phase 2), les quantités suggérées sont des *cibles théoriques*, pas des *quantités manquantes*. Tu dois mentalement soustraire ton stock dispo.

### Limites techniques
- **Excel uniquement** pour l'instant (pas CSV, pas Google Sheets). Le mapping de colonnes est en français par défaut.
- **Latence** : si ton fichier fait 500k+ lignes, compter 30-60 secondes d'analyse (pandas, pas un LLM).
- **L'IA a un coût** (~$0.0002 par analyse). Pour les volumes attendus c'est négligeable, mais c'est non nul.

---

## 6. Quand est-ce que les résultats sont fiables ?

| Situation | Fiabilité | Action |
|---|:---:|---|
| Historique 12+ mois, catégories propres, ventes régulières | 🟢 Excellente | Suis les recommandations |
| Historique 6-12 mois, catégories OK | 🟡 Bonne | Suis pour DLC courte, garde du recul sur DLC longue |
| Historique <6 mois | 🟠 Limitée | Utilise comme repère, valide à l'instinct |
| Catégories majoritairement "Autres/Divers" | 🟠 Limitée | Re-catégorise ton Excel avant d'uploader |
| Produit lancé il y a <30 jours | 🔴 Très basse | L'outil l'ignorera ou suggérera trop peu |

---

## 7. Sécurité de tes données

- **Les Excel uploadés** sont stockés dans `data/uploads/` sur le serveur Noyau. À toi de gérer la rétention.
- **L'IA (Gemini Flash par défaut)** reçoit **uniquement des agrégats** — jamais ton fichier brut, jamais tes noms de clients. ~1500 tokens de synthèse, pas plus.
- **Aucune donnée n'est envoyée à des tiers** en dehors de l'API LLM que tu configures (et que tu peux désactiver à tout moment via la case `Résumé LLM`).
- Si tu héberges Noyau sur **ton propre serveur** (recommandé pour la prod), aucune donnée ne quitte ton infrastructure sauf le résumé LLM si tu l'actives.

---

## 8. Tu fais quoi avec le résumé hebdo ?

L'idéal :

1. **Lundi matin (15 min)** — Tu connectes à `/analyze`, tu uploades ton Excel ventes mis à jour
2. Tu lis le résumé IA "À faire cette semaine"
3. Tu valides / ajustes les quantités du calendrier de réassort
4. Tu passes tes commandes (manuellement chez tes fournisseurs)
5. Tu archives le rapport JSON pour comparer la semaine d'après

Avec **email récap hebdo** (à activer plus tard), tu reçois automatiquement le résumé chaque lundi à 7h — tu n'as plus à re-uploader, l'analyse se fait en tâche de fond sur le dernier Excel déposé.

---

## 9. Questions / problèmes ?

- **Mon Excel n'est pas reconnu** → vérifie qu'il a au minimum `Date`, `Produit`, `Quantité`. Sinon, fournis un mapping manuel via l'UI (à venir) ou édite les en-têtes du fichier.
- **La cadence proposée ne me convient pas** → édite `backend/app/analyzer/enrich.py` pour ajuster les mots-clés DLC, ou demande-moi d'ajouter ta catégorie.
- **Je veux changer le modèle IA** → édite `ANALYZER_LLM_MODEL` dans `.env` (ex: `anthropic/claude-haiku-4-5`).
- **Je veux désactiver l'IA** → décoche la case "Résumé LLM" sur la page, ou utilise `--no-llm` en CLI.

---

## 10. Roadmap utilisateur

| Phase | État | Apport |
|---|:---:|---|
| **1.** Analyse ventes seules + plan théorique | ✅ V0 | Tu vois quoi commander en théorie |
| **2.** Intégration stock courant | 🔧 prochaine | Quantité réelle à commander |
| **3.** Intégration Excel achats (fournisseurs + prix + lead time) | 🔧 prochaine | Plan groupé par fournisseur, prêt à envoyer |
| **4.** Email récap hebdo automatique | 🗓 plus tard | Tu n'as plus à uploader, c'est automatique |
| **5.** Multi-utilisateurs (équipe achats) | 🗓 plus tard | Plusieurs personnes consultent le même plan |
| **6.** Génération de PO PDF + envoi fournisseur | 🗓 plus tard | 1-clic pour commander chez Metro |

---

_Owner : Axel Kadir — Noyau_v2_
