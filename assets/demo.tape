# Records assets/demo.gif with VHS (https://github.com/charmbracelet/vhs).
#   npm run build && vhs assets/demo.tape
Output assets/demo.gif

Require node

Set Shell "bash"
Set FontSize 18
Set Width 1200
Set Height 760
Set Padding 24
Set Theme "Catppuccin Mocha"
Set TypingSpeed 45ms

Hide
Type "export DEMO=$(mktemp -d) && cd $DEMO && clear"
Enter
Show

Type "npx ai-skill-master"
Sleep 400ms
Enter
Sleep 1.5s

# Main menu: "Set up this project"
Enter
Sleep 1s

# Starter skills: accept the defaults
Enter
Sleep 800ms

# Tools: all of them
Enter
Sleep 1.5s

# Apply the previewed changes
Enter
Sleep 2.5s

# Create a new skill
Down
Down
Enter
Sleep 600ms
Type "release-notes"
Enter
Sleep 500ms
Type "Use when asked for release notes. Drafts a changelog entry from recent commits."
Sleep 600ms
Enter
Sleep 500ms
Down
Enter
Sleep 600ms
Enter
Sleep 1.5s
Enter
Sleep 800ms
Enter
Sleep 2.5s

# Exit
Up
Enter
Sleep 1s
