# Create a setup script for automating some of the GitHub repository creation process
setup_script = '''#!/bin/bash

# Asteroid Defender - Quick Setup Script
# This script helps automate the initial Git and GitHub setup

echo "🚀 Asteroid Defender - Setup Script"
echo "=================================="
echo

# Check if we're in the right directory
if [ ! -f "index.html" ]; then
    echo "❌ Error: Please run this script from the asteroid-defender project directory"
    echo "   Make sure you have index.html, style.css, and app.js files"
    exit 1
fi

echo "✅ Found game files!"
echo

# Initialize Git repository
if [ ! -d ".git" ]; then
    echo "🔧 Initializing Git repository..."
    git init
    echo "✅ Git initialized"
else
    echo "✅ Git repository already exists"
fi

# Create .gitignore if it doesn't exist
if [ ! -f ".gitignore" ]; then
    echo "📝 Creating .gitignore..."
    cat > .gitignore << EOL
# OS generated files
.DS_Store
.DS_Store?
._*
.Spotlight-V100
.Trashes
ehthumbs.db
Thumbs.db

# Editor files
.vscode/
.idea/
*.swp
*.swo

# Log files
*.log
EOL
    echo "✅ .gitignore created"
else
    echo "✅ .gitignore already exists"
fi

# Create README if it doesn't exist
if [ ! -f "README.md" ]; then
    echo "📄 Creating README.md..."
    cat > README.md << 'EOL'
# 🚀 Asteroid Defender

A classic space shooter game built with HTML5 Canvas and JavaScript.

## 🎮 How to Play
- Use **ARROW KEYS** or **WASD** to move your spaceship
- Press **SPACEBAR** to shoot lasers
- Press **P** to pause the game
- Destroy asteroids to earn points
- Collect power-ups for special abilities!

## 🌟 Features
- Progressive difficulty system
- Multiple power-ups (Shield, Rapid Fire, Score Multiplier)
- Particle effects and smooth animations
- High score persistence
- Responsive design for different screen sizes

## 🚀 Play Online
[Play the game here](https://yourusername.github.io/asteroid-defender)

## 💻 Local Development
1. Clone this repository
2. Run a local server (Python: `python -m http.server 8000`)
3. Open `http://localhost:8000` in your browser

## 🛠 Technologies Used
- HTML5 Canvas for game rendering
- JavaScript ES6+ for game logic
- CSS3 for styling and animations
- Web Audio API for sound effects

Made with ❤️ and JavaScript
EOL
    echo "✅ README.md created"
else
    echo "✅ README.md already exists"
fi

# Stage all files
echo "📦 Staging files for commit..."
git add .

# Check if there are changes to commit
if git diff --cached --quiet; then
    echo "ℹ️  No changes to commit"
else
    echo "💾 Creating initial commit..."
    git commit -m "Initial commit: Complete Asteroid Defender game"
    echo "✅ Initial commit created"
fi

echo
echo "🎯 Next Steps:"
echo "1. Create a new repository on GitHub called 'asteroid-defender'"
echo "2. Run these commands (replace 'yourusername' with your GitHub username):"
echo "   git remote add origin https://github.com/yourusername/asteroid-defender.git"
echo "   git branch -M main"
echo "   git push -u origin main"
echo "3. Enable GitHub Pages in your repository settings"
echo "4. Your game will be live at: https://yourusername.github.io/asteroid-defender"
echo
echo "🚀 Setup complete! Happy coding!"
'''

# Write the script to a file
with open('setup.sh', 'w') as f:
    f.write(setup_script)

print("Created setup.sh script for automating Git setup")
print("\nSetup script includes:")
print("- Git repository initialization")  
print("- .gitignore file creation")
print("- README.md file creation")
print("- Initial commit")
print("- Instructions for GitHub setup")