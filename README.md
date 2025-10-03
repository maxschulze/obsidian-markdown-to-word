# Markdown to Word

Export your Obsidian markdown notes to Microsoft Word (.docx) documents with full formatting preservation using Pandoc.

## Features

- 📄 **Export to Word** - Convert markdown to .docx with one click
- 🎨 **Formatting Preserved** - Headings, lists, tables, code blocks, and more
- 🚀 **Fast Export** - Powered by Pandoc for reliable conversion
- 🎯 **Auto-open** - Optionally open Word document after export
- 📁 **Smart Placement** - Save in same folder or vault root
- 🎭 **Template Support** - Use custom .docx templates for styling

## Installation

1. Install Pandoc via Homebrew:
   ```bash
   brew install pandoc
   ```

2. Copy this plugin to your `.obsidian/plugins/` folder

3. Enable the plugin in Obsidian settings

## Usage

### Basic Export

1. Open a markdown note
2. Click the ribbon icon (📄) or run command "Export to Word"
3. Click "Export" in the modal
4. Find the .docx file in the same folder as your note

### Quick Export

Run command "Quick export to Word (no dialog)" for instant export without modal.

## Supported Markdown

✅ Headings (# to ######)
✅ Bold (**text**) and Italic (*text*)
✅ Strikethrough (~~text~~)
✅ Lists (ordered, unordered, task lists)
✅ Code blocks with syntax highlighting
✅ Inline code (`code`)
✅ Tables
✅ Blockquotes
✅ Links and images
✅ Footnotes
✅ Horizontal rules
✅ Math equations (LaTeX)

## Settings

- **Pandoc Path** - Path to pandoc binary (auto-detected)
- **Export Location** - Same folder or vault root
- **Open After Export** - Auto-open Word document
- **Include Metadata** - Add document title from filename
- **Reference Document** - Path to .docx template for custom styling

## Advanced: Custom Template

Create a custom Word template to control fonts, colors, and styles:

1. Create a .docx file with your desired styling
2. In plugin settings, set "Reference Document" to the template path
3. All exports will use your template styling

## Requirements

- macOS (tested on macOS Sequoia)
- Homebrew
- Pandoc (`brew install pandoc`)

## Troubleshooting

**"Pandoc not found" error:**
- Install Pandoc: `brew install pandoc`
- Or update the Pandoc path in settings

**Code blocks not formatted:**
- Use triple backticks (```) for code blocks
- Specify language: ```python

## License

MIT License - see LICENSE file

## Author

Michael Kupermann

## Credits

- Built with [Obsidian API](https://github.com/obsidianmd/obsidian-api)
- Powered by [Pandoc](https://pandoc.org/)
