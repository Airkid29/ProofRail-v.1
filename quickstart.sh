#!/bin/bash

# ProofRail - Quick Start Script
# Run all services for the hackathon

set -e

echo "🚀 ProofRail Hackathon - Quick Start"
echo "===================================="
echo ""

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found. Please install it first."
    exit 1
fi

echo "✅ Node.js $(node --version) detected"
echo ""

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 1. Install dependencies
echo -e "${BLUE}Step 1: Installing dependencies...${NC}"
echo ""

if [ ! -d "backend/node_modules" ]; then
    echo "📦 Backend dependencies..."
    cd backend
    npm install > /dev/null 2>&1
    cd ..
    echo -e "  ${GREEN}✓ Backend ready${NC}"
else
    echo -e "  ${GREEN}✓ Backend already installed${NC}"
fi

if [ ! -d "frontend/node_modules" ]; then
    echo "📦 Frontend dependencies..."
    cd frontend
    npm install > /dev/null 2>&1
    cd ..
    echo -e "  ${GREEN}✓ Frontend ready${NC}"
else
    echo -e "  ${GREEN}✓ Frontend already installed${NC}"
fi

if [ ! -d "contracts/node_modules" ]; then
    echo "📦 Contracts dependencies..."
    cd contracts
    npm install > /dev/null 2>&1
    cd ..
    echo -e "  ${GREEN}✓ Contracts ready${NC}"
else
    echo -e "  ${GREEN}✓ Contracts already installed${NC}"
fi

echo ""

# 2. Check environment files
echo -e "${BLUE}Step 2: Checking environment files...${NC}"
echo ""

if [ ! -f "backend/.env" ]; then
    echo "⚠️  Creating backend/.env from template..."
    cp backend/.env.example backend/.env
    echo -e "  ${YELLOW}⚠️  Edit backend/.env with your API keys${NC}"
fi

if [ ! -f "frontend/.env.local" ]; then
    echo "⚠️  Creating frontend/.env.local from template..."
    echo "NEXT_PUBLIC_BACKEND_URL=http://localhost:4000
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-super-secret-key-change-this-in-production
NEXT_PUBLIC_CONTRACT_ADDRESS=0x0" > frontend/.env.local
    echo -e "  ${YELLOW}⚠️  Edit frontend/.env.local with your values${NC}"
fi

echo ""

# 3. Summary
echo -e "${GREEN}✅ Setup complete!${NC}"
echo ""
echo -e "${YELLOW}To start all services, run in separate terminals:${NC}"
echo ""
echo -e "${BLUE}Terminal 1 (Smart Contracts):${NC}"
echo "  cd contracts && npx hardhat node"
echo ""
echo -e "${BLUE}Terminal 2 (Backend):${NC}"
echo "  cd backend && npm run dev"
echo ""
echo -e "${BLUE}Terminal 3 (Frontend):${NC}"
echo "  cd frontend && npm run dev"
echo ""
echo -e "${GREEN}Then visit: http://localhost:3000${NC}"
echo ""
echo "📝 Make sure to:"
echo "  1. Edit backend/.env with DeepSeek API key"
echo "  2. Set up Sepolia testnet RPC URL (or use Infura)"
echo "  3. Deploy contract if needed: cd contracts && npm run deploy:sepolia"
echo ""
echo "🚀 Ready to dominate the hackathon!"
