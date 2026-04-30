# ProofRail — Trust, verify, pay — onchain.

Infrastructure de confiance pour l'économie des tâches Web3.
Escrow onchain + vérification IA + réputation immuable.

## Stack
| Couche | Tech |
|--------|------|
| Blockchain | Solidity 0.8.20 + Hardhat + Sepolia |
| Wallet | ethers.js v6 + MetaMask |
| Backend | Node.js + Express + SQLite |
| IA | OpenAI GPT-4o ou Anthropic Claude |
| Frontend | Next.js 14 + CSS custom |

## Lancement

### 1. Contracts
cd contracts && npm install
# Local : npx hardhat node (terminal séparé)
# Deploy local : npm run deploy:local
# Deploy Sepolia : npm run deploy:sepolia

### 2. Backend
cd backend && npm install
cp .env.example .env   # remplir les clés
npm run dev

### 3. Frontend
cd frontend && npm install
cp .env.local.example .env.local  # remplir les adresses
npm run dev

## Démo en 4 étapes
1. Sponsor crée une tâche et dépose ETH en escrow
2. Contributeur accepte et soumet un livrable
3. AI analyse et donne un score + décision
4. Smart contract libère les fonds automatiquement

## Endpoints API
POST   /api/tasks              Créer une tâche
GET    /api/tasks              Lister
GET    /api/tasks/:id          Détail
POST   /api/tasks/:id/submit   Soumettre
GET    /api/tasks/:id/verify   Résultat IA
GET    /api/reputation/:addr   Réputation