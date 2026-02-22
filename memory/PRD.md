# Fresh B2B - Product Requirements Document

## Original Problem Statement
Application B2B pour supermarchés ethniques et grossistes alimentaires en France.
- Digitaliser les commandes entre fournisseurs et supermarchés indépendants
- Compatible Google Sheets + n8n
- Interface simple, rapide, mobile-first

## User Personas
1. **Fournisseur/Grossiste** - Gère son catalogue produits, reçoit et traite les commandes, analyse ses ventes
2. **Supermarché/Épicerie** - Parcourt le catalogue, passe des commandes, suit ses commandes

## Core Requirements (Static)
- Authentification JWT + Google OAuth
- Catalogue produits avec prix, stock, MOQ, origine
- Système de commande avec panier dynamique
- Dashboard fournisseur avec statistiques
- Export données (Mock Google Sheets pour MVP)
- Interface 100% français
- Mobile-first design

## What's Been Implemented - 22/02/2026

### Backend (FastAPI + MongoDB)
- ✅ Auth system: JWT + Google OAuth (Emergent Auth)
- ✅ Users management (fournisseur/supermarché)
- ✅ Products CRUD with categories, prices, stock, MOQ
- ✅ Orders management with status workflow
- ✅ Dashboard stats for suppliers
- ✅ Clients tracking
- ✅ Mock Google Sheets export

### Frontend (React + Tailwind + Shadcn UI)
- ✅ Landing page with hero, features, CTA
- ✅ Login/Register with user type selection
- ✅ Dashboard with role-based views
- ✅ Catalogue with filters and search
- ✅ Cart with supplier grouping
- ✅ Orders list and detail views
- ✅ Products management for suppliers
- ✅ Stats page with charts
- ✅ Profile management
- ✅ Mobile-responsive with bottom nav

### Design
- Theme: Kale Green (#1a4731) + Turmeric Orange (#f59e0b)
- Typography: Manrope (headings) + Inter (body)
- Mobile-first with sidebar/bottom nav pattern

## Prioritized Backlog

### P0 - Critical (Done)
- [x] Authentication (JWT + Google)
- [x] Product catalog
- [x] Order system
- [x] Dashboard stats

### P1 - High Priority
- [ ] Real Google Sheets integration via n8n
- [ ] Email notifications for orders
- [ ] Stock auto-update on order confirmation
- [ ] Order PDF generation

### P2 - Medium Priority
- [ ] Payment integration (Stripe)
- [ ] Delivery tracking module
- [ ] Client scoring/credit module
- [ ] Multi-store support per supermarket

### P3 - Nice to Have
- [ ] ERP integration
- [ ] Push notifications
- [ ] Analytics dashboard advanced
- [ ] Multi-language support

## Next Tasks
1. Integrate real Google Sheets API
2. Add email notifications (order confirmation)
3. Implement stock management on order validation
4. Add payment module (Stripe)

## Technical Stack
- **Backend**: FastAPI, MongoDB, Motor (async)
- **Frontend**: React 19, Tailwind CSS, Shadcn UI, Recharts
- **Auth**: JWT + Emergent Google OAuth
- **Deployment**: Kubernetes (Emergent Platform)
