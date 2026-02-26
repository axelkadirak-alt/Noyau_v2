# Fresh B2B - Product Requirements Document

## Original Problem Statement
Application B2B pour supermarchés ethniques et grossistes alimentaires en France.
- Digitaliser les commandes entre fournisseurs et supermarchés indépendants
- Prédiction des ventes avec IA
- Compatible Google Sheets + n8n
- Interface simple, rapide, mobile-first

## User Personas
1. **Fournisseur/Grossiste** - Gère son catalogue, reçoit les commandes, analyse ses ventes, génère des prédictions IA
2. **Supermarché/Épicerie** - Parcourt le catalogue, passe des commandes, suit ses commandes

## Core Requirements
- ✅ Authentification JWT + Google OAuth
- ✅ Catalogue produits avec prix, stock, MOQ, origine
- ✅ Système de commande avec panier dynamique
- ✅ Dashboard fournisseur avec statistiques
- ✅ Export Google Sheets via n8n webhook
- ✅ Prédictions IA avec OpenAI GPT
- ✅ Interface 100% français, mobile-first

## What's Been Implemented - 26/02/2026

### Backend (FastAPI + MongoDB)
- ✅ Auth: JWT + Google OAuth (Emergent Auth)
- ✅ Users: fournisseur/supermarché roles
- ✅ Products: CRUD avec catégories, prix, stock, MOQ
- ✅ Orders: création, statuts, historique
- ✅ Dashboard stats pour fournisseurs
- ✅ Export Google Sheets via n8n
- ✅ Prédictions IA avec OpenAI GPT-4o-mini

### Frontend (React + Tailwind + Shadcn UI)
- ✅ Landing page professionnelle
- ✅ Auth (Login/Register avec type utilisateur)
- ✅ Dashboard adapté au rôle
- ✅ Catalogue avec filtres et recherche
- ✅ Panier avec groupage par fournisseur
- ✅ Gestion des commandes
- ✅ Page Prédictions IA avec graphiques
- ✅ Mobile-responsive

### Intégrations
- ✅ OpenAI GPT-4o-mini pour prédictions
- ✅ n8n webhook pour Google Sheets
- ✅ Emergent Google OAuth

## Test Results - 26/02/2026
- Backend: 100% (15/15 endpoints)
- Frontend: 95%
- All critical flows working

## Next Tasks
1. Notifications email pour commandes
2. Gestion automatique du stock
3. Module paiement (Stripe)
4. Planification automatique des prédictions

## Technical Stack
- Backend: FastAPI, MongoDB, Motor, OpenAI
- Frontend: React 19, Tailwind CSS, Shadcn UI, Recharts
- Auth: JWT + Emergent Google OAuth
- AI: OpenAI GPT-4o-mini
- Export: n8n + Google Sheets
