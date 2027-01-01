#!/bin/bash
# Development environment setup script
# Run this script to set up your local development environment

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

echo "🚀 Setting up development environment..."

# Check for required tools
check_dependency() {
    if ! command -v "$1" &> /dev/null; then
        echo "❌ $1 is not installed. Please install it first."
        exit 1
    fi
    echo "✅ $1 is installed"
}

echo ""
echo "Checking dependencies..."
check_dependency "docker"
check_dependency "pnpm"
check_dependency "node"

# Check Docker is running
if ! docker info &> /dev/null; then
    echo "❌ Docker is not running. Please start Docker first."
    exit 1
fi
echo "✅ Docker is running"

# Check Node version. Keep this the same as engines.node in package.json.
if ! node -e '
const [major, minor, patch] = process.versions.node.split(".").map(Number)
const ok =
  (major === 22 && (minor > 22 || (minor === 22 && patch >= 3))) ||
  (major === 24 && minor >= 15) ||
  major >= 26
process.exit(ok ? 0 : 1)
'; then
    echo "❌ Node.js 22.22.3 or later, 24.15 or later, or 26 or later is required. Current version: $(node -v)"
    exit 1
fi
echo "✅ Node.js version $(node -v) meets requirements"

# Create .env file if it doesn't exist
if [ ! -f "$ROOT_DIR/.env" ]; then
    echo ""
    echo "📝 Creating .env file from .env.example..."
    cp "$ROOT_DIR/.env.example" "$ROOT_DIR/.env"
    echo "✅ .env file created"
    echo ""
    echo "⚠️  Please update .env with your Supabase credentials:"
    echo "   Run: supabase status -o env"
    echo "   Copy the values to your .env file"
else
    echo "✅ .env file already exists"
fi

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
cd "$ROOT_DIR"
pnpm install

# Check if Supabase is available
echo ""
if command -v supabase &> /dev/null; then
    echo "🗄️ Checking Supabase status..."
    if supabase status > /dev/null 2>&1; then
        echo "✅ Supabase is running"
    else
        echo "⚠️ Supabase is not running. Starting it now..."
        supabase start
        echo "✅ Supabase started"
        echo ""
    fi
else
    echo "⚠️ Supabase CLI not found. Install with: brew install supabase/tap/supabase"
    echo "   Or use docker-compose.db.yml for a standalone PostgreSQL database."
fi

echo ""
echo "Dependencies installed. Before starting the apps:"
echo "  Configure local Supabase credentials in .env for authentication."
echo "  Confirm the local database is running and check DATABASE_URL in your shell."
echo "  Drizzle defaults to localhost:54322. Create the tables with:"
echo "  pnpm --filter db-schema run migrate"
echo ""
echo "Available commands:"
echo "  pnpm dev           - Start all apps in development mode"
echo "  pnpm docker:dev    - Start API + Nuxt in Docker (requires Supabase)"
echo "  pnpm docker:db     - Start standalone PostgreSQL (alternative to Supabase)"
echo "  pnpm docker:down   - Stop all Docker containers"
echo "  pnpm docker:logs   - View container logs"
echo "  pnpm docker:reset  - Reset Docker volumes"
echo ""
echo "Access points:"
echo "  Nuxt Frontend:     http://localhost:3001"
echo "  Express API:       http://localhost:3002"
echo "  API Docs:          http://localhost:3002/docs"
echo "  Docs:              http://localhost:3003"
echo "  Storybook:         http://localhost:6006"
echo "  Supabase Studio:   http://localhost:54323"
echo ""
