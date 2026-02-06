const { Plugin, PluginSettingTab, Setting, Notice, MarkdownView, Modal } = require('obsidian');
const { execSync, spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const DEFAULT_SETTINGS = {
    pandocPath: '/opt/homebrew/bin/pandoc',
    exportLocation: 'same-folder',
    openAfterExport: true,
    includeMetadata: true,
    templates: [],  // Array of {name: string, path: string}
    defaultTemplate: ''  // Name of default template for quick export
};

class ExportModal extends Modal {
    constructor(app, plugin, file) {
        super(app);
        this.plugin = plugin;
        this.file = file;
        this.selectedTemplate = '';  // Empty string means no template
    }

    onOpen() {
        const { contentEl } = this;
        contentEl.addClass('word-export-modal');

        contentEl.createEl('h3', { text: 'Export to Word' });

        this.statusEl = contentEl.createDiv({ cls: 'export-status' });
        this.statusEl.setText('Ready to export: ' + this.file.basename);

        // Template selector (only show if templates are configured)
        const templates = this.plugin.settings.templates || [];
        if (templates.length > 0) {
            const templateContainer = contentEl.createDiv({ cls: 'export-template-selector' });
            templateContainer.createEl('label', { text: 'Template: ' });

            const select = templateContainer.createEl('select');
            select.createEl('option', { text: 'No template', value: '' });

            for (const template of templates) {
                const option = select.createEl('option', {
                    text: template.name,
                    value: template.name
                });
                // Pre-select default template if set
                if (template.name === this.plugin.settings.defaultTemplate) {
                    option.selected = true;
                    this.selectedTemplate = template.name;
                }
            }

            select.onchange = (e) => {
                this.selectedTemplate = e.target.value;
            };
        }

        this.progressContainer = contentEl.createDiv({
            cls: 'export-progress',
            attr: { style: 'display: none;' }
        });
        this.progressBar = this.progressContainer.createDiv({ cls: 'export-progress-bar' });
        this.progressFill = this.progressBar.createDiv({ cls: 'export-progress-fill' });

        const buttonContainer = contentEl.createDiv({ cls: 'export-buttons' });

        this.exportButton = buttonContainer.createEl('button', {
            text: 'Export',
            cls: 'mod-cta'
        });
        this.exportButton.onclick = () => this.startExport();

        const cancelButton = buttonContainer.createEl('button', {
            text: 'Cancel'
        });
        cancelButton.onclick = () => this.close();
    }

    async startExport() {
        try {
            this.exportButton.disabled = true;
            this.statusEl.setText('Exporting...');
            this.progressContainer.style.display = 'block';
            this.progressFill.style.width = '50%';

            const outputPath = await this.plugin.exportToWord(this.file, this.selectedTemplate);

            this.progressFill.style.width = '100%';
            this.statusEl.setText('Export complete!');
            this.statusEl.style.color = 'var(--text-success)';

            new Notice('Exported to: ' + path.basename(outputPath));

            if (this.plugin.settings.openAfterExport) {
                require('child_process').exec(`open "${outputPath}"`);
            }

            setTimeout(() => this.close(), 1500);

        } catch (error) {
            this.exportButton.disabled = false;
            this.progressContainer.style.display = 'none';
            this.statusEl.setText('Error: ' + error.message);
            this.statusEl.style.color = 'var(--text-error)';
            new Notice('Export failed: ' + error.message);
        }
    }

    onClose() {
        const { contentEl } = this;
        contentEl.empty();
    }
}

class MarkdownToWordPlugin extends Plugin {
    async onload() {
        console.log('Markdown to Word: Loading...');

        await this.loadSettings();

        this.addRibbonIcon('file-text', 'Export to Word', () => {
            this.openExportModal();
        });

        this.addCommand({
            id: 'export-to-word',
            name: 'Export current note to Word',
            callback: () => this.openExportModal()
        });

        this.addCommand({
            id: 'quick-export-to-word',
            name: 'Quick export to Word (no dialog)',
            callback: () => this.quickExport()
        });

        this.addSettingTab(new MarkdownToWordSettingTab(this.app, this));

        // Check if Pandoc is installed
        if (!this.isPandocInstalled()) {
            new Notice('Pandoc not found! Install with: brew install pandoc', 10000);
        }
    }

    isPandocInstalled() {
        try {
            const pandocPath = this.settings.pandocPath;
            if (fs.existsSync(pandocPath)) {
                return true;
            }

            // Try to find pandoc
            execSync('which pandoc', { encoding: 'utf8' });
            return true;
        } catch (error) {
            return false;
        }
    }

    getPandocPath() {
        if (fs.existsSync(this.settings.pandocPath)) {
            return this.settings.pandocPath;
        }

        // Try to find pandoc
        try {
            const path = execSync('which pandoc', { encoding: 'utf8' }).trim();
            return path;
        } catch (error) {
            throw new Error('Pandoc not found. Install with: brew install pandoc');
        }
    }

    openExportModal() {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);

        if (!view || !view.file) {
            new Notice('No active markdown file');
            return;
        }

        new ExportModal(this.app, this, view.file).open();
    }

    async quickExport() {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);

        if (!view || !view.file) {
            new Notice('No active markdown file');
            return;
        }

        try {
            new Notice('Exporting to Word...');
            // Use default template for quick export
            const outputPath = await this.exportToWord(view.file, this.settings.defaultTemplate);
            new Notice('Exported: ' + path.basename(outputPath));

            if (this.settings.openAfterExport) {
                require('child_process').exec(`open "${outputPath}"`);
            }
        } catch (error) {
            new Notice('Export failed: ' + error.message);
            console.error(error);
        }
    }

    preprocessContent(content) {
        // Fix: Ensure code blocks are properly formatted
        // Replace single-line code comments that look like markdown headers
        const lines = content.split('\n');
        const processed = [];
        let inCodeBlock = false;
        let codeBlockFence = '';

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];

            // Detect code block boundaries
            if (line.trim().startsWith('```') || line.trim().startsWith('~~~')) {
                if (!inCodeBlock) {
                    inCodeBlock = true;
                    codeBlockFence = line.trim().substring(0, 3);
                } else if (line.trim().startsWith(codeBlockFence)) {
                    inCodeBlock = false;
                }
                processed.push(line);
                continue;
            }

            // If we're in a code block, don't modify anything
            if (inCodeBlock) {
                processed.push(line);
                continue;
            }

            // Outside code blocks: preserve the line as-is
            processed.push(line);
        }

        return processed.join('\n');
    }

    async exportToWord(file, templateName = '') {
        const pandocPath = this.getPandocPath();

        // Read file content
        let content = await this.app.vault.read(file);

        // Pre-process content to protect code blocks from markdown interpretation
        content = this.preprocessContent(content);

        // Create temp markdown file
        const tempDir = require('os').tmpdir();
        const tempMdPath = path.join(tempDir, 'obsidian-export-' + Date.now() + '.md');
        fs.writeFileSync(tempMdPath, content, 'utf8');

        // Determine output path
        const fileName = file.basename + '.docx';
        let outputDir;

        if (this.settings.exportLocation === 'same-folder') {
            outputDir = file.parent ? file.parent.path : '';
        } else {
            outputDir = '';
        }

        const outputPath = path.join(
            this.app.vault.adapter.basePath,
            outputDir,
            fileName
        );

        // Build pandoc command with better formatting options
        const args = [
            tempMdPath,
            '-o', outputPath,
            '--from', 'markdown+fenced_code_blocks+backtick_code_blocks+space_in_atx_header',
            '--to', 'docx',
            '--highlight-style', 'tango',
            '--wrap', 'none'
        ];

        // Add metadata
        if (this.settings.includeMetadata) {
            args.push('--metadata', `title=${file.basename}`);
        }

        // Add reference doc if a template is selected
        if (templateName) {
            const templates = this.settings.templates || [];
            const template = templates.find(t => t.name === templateName);
            if (template && template.path && fs.existsSync(template.path)) {
                args.push('--reference-doc', template.path);
            }
        }

        // Run pandoc using spawnSync to avoid shell escaping issues with spaces/special chars
        try {
            console.log('Running pandoc:', pandocPath, args);
            const result = spawnSync(pandocPath, args, {
                encoding: 'utf8',
                maxBuffer: 10 * 1024 * 1024
            });

            // Clean up temp file
            fs.unlinkSync(tempMdPath);

            if (result.error) {
                throw result.error;
            }

            if (result.status !== 0) {
                throw new Error(result.stderr || 'Pandoc conversion failed');
            }

            return outputPath;

        } catch (error) {
            // Clean up temp file
            if (fs.existsSync(tempMdPath)) {
                fs.unlinkSync(tempMdPath);
            }
            throw new Error('Pandoc conversion failed: ' + error.message);
        }
    }

    async loadSettings() {
        this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());

        // Migrate old referenceDoc setting to new templates array
        if (this.settings.referenceDoc && !this.settings.templates?.length) {
            this.settings.templates = [{
                name: 'Default',
                path: this.settings.referenceDoc
            }];
            this.settings.defaultTemplate = 'Default';
            delete this.settings.referenceDoc;
            await this.saveSettings();
        }
    }

    async saveSettings() {
        await this.saveData(this.settings);
    }

    onunload() {
        console.log('Markdown to Word: Unloaded');
    }
}

class MarkdownToWordSettingTab extends PluginSettingTab {
    constructor(app, plugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    renderTemplatesList(container) {
        container.empty();
        const templates = this.plugin.settings.templates || [];

        if (templates.length === 0) {
            container.createEl('p', {
                text: 'No templates configured yet.',
                cls: 'setting-item-description'
            });
            return;
        }

        for (const template of templates) {
            const templateEl = container.createDiv({ cls: 'template-item' });

            const infoEl = templateEl.createDiv({ cls: 'template-info' });
            infoEl.createEl('strong', { text: template.name });

            const pathEl = infoEl.createEl('div', {
                text: template.path,
                cls: 'template-path'
            });

            // Check if file exists
            if (!fs.existsSync(template.path)) {
                pathEl.style.color = 'var(--text-error)';
                pathEl.setText(template.path + ' (file not found)');
            }

            const removeButton = templateEl.createEl('button', {
                text: '×',
                cls: 'template-remove-btn',
                attr: { 'aria-label': 'Remove template' }
            });
            removeButton.onclick = async () => {
                this.plugin.settings.templates = this.plugin.settings.templates.filter(
                    t => t.name !== template.name
                );
                // Clear default if it was this template
                if (this.plugin.settings.defaultTemplate === template.name) {
                    this.plugin.settings.defaultTemplate = '';
                }
                await this.plugin.saveSettings();
                this.display();  // Refresh
            };
        }
    }

    display() {
        const { containerEl } = this;
        containerEl.empty();

        containerEl.createEl('h2', { text: 'Markdown to Word Export' });

        containerEl.createEl('p', {
            text: 'Export Markdown files to Microsoft Word using Pandoc',
            cls: 'setting-item-description'
        });

        // Pandoc status
        const statusEl = containerEl.createDiv({ cls: 'pandoc-status' });
        if (this.plugin.isPandocInstalled()) {
            statusEl.innerHTML = '<strong style="color: var(--text-success);">✓ Pandoc installed</strong>';
        } else {
            statusEl.innerHTML = '<strong style="color: var(--text-error);">✗ Pandoc not found</strong><br>Install: <code>brew install pandoc</code>';
        }
        statusEl.style.marginBottom = '20px';
        statusEl.style.padding = '10px';
        statusEl.style.background = 'var(--background-secondary)';
        statusEl.style.borderRadius = '6px';

        containerEl.createEl('h3', { text: 'General Settings' });

        new Setting(containerEl)
            .setName('Pandoc Path')
            .setDesc('Path to pandoc binary')
            .addText(text => text
                .setPlaceholder('/opt/homebrew/bin/pandoc')
                .setValue(this.plugin.settings.pandocPath)
                .onChange(async (value) => {
                    this.plugin.settings.pandocPath = value;
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl)
            .setName('Export Location')
            .setDesc('Where to save the Word document')
            .addDropdown(dropdown => dropdown
                .addOption('same-folder', 'Same folder as note')
                .addOption('vault-root', 'Vault root')
                .setValue(this.plugin.settings.exportLocation)
                .onChange(async (value) => {
                    this.plugin.settings.exportLocation = value;
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl)
            .setName('Open After Export')
            .setDesc('Automatically open the Word document after export')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.openAfterExport)
                .onChange(async (value) => {
                    this.plugin.settings.openAfterExport = value;
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl)
            .setName('Include Metadata')
            .setDesc('Add document title from filename')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.includeMetadata)
                .onChange(async (value) => {
                    this.plugin.settings.includeMetadata = value;
                    await this.plugin.saveSettings();
                }));

        containerEl.createEl('h3', { text: 'Templates' });

        containerEl.createEl('p', {
            text: 'Add Word template files (.docx) to use as reference documents for styling.',
            cls: 'setting-item-description'
        });

        // Templates list container
        const templatesContainer = containerEl.createDiv({ cls: 'templates-container' });
        this.renderTemplatesList(templatesContainer);

        // Add new template
        const addTemplateContainer = containerEl.createDiv({ cls: 'add-template-container' });

        let newTemplateName = '';
        let newTemplatePath = '';

        new Setting(addTemplateContainer)
            .setName('Add Template')
            .setDesc('Give your template a name and provide the path to the .docx file')
            .addText(text => text
                .setPlaceholder('Template name')
                .onChange(value => { newTemplateName = value; }))
            .addText(text => text
                .setPlaceholder('/path/to/template.docx')
                .onChange(value => { newTemplatePath = value; }))
            .addButton(button => button
                .setButtonText('Add')
                .setCta()
                .onClick(async () => {
                    if (!newTemplateName.trim() || !newTemplatePath.trim()) {
                        new Notice('Please provide both name and path');
                        return;
                    }
                    if (!this.plugin.settings.templates) {
                        this.plugin.settings.templates = [];
                    }
                    // Check for duplicate names
                    if (this.plugin.settings.templates.some(t => t.name === newTemplateName.trim())) {
                        new Notice('A template with this name already exists');
                        return;
                    }
                    this.plugin.settings.templates.push({
                        name: newTemplateName.trim(),
                        path: newTemplatePath.trim()
                    });
                    await this.plugin.saveSettings();
                    this.display();  // Refresh the settings view
                }));

        // Default template selector
        const templates = this.plugin.settings.templates || [];
        if (templates.length > 0) {
            new Setting(containerEl)
                .setName('Default Template')
                .setDesc('Template to use for quick export (no dialog)')
                .addDropdown(dropdown => {
                    dropdown.addOption('', 'No template');
                    for (const template of templates) {
                        dropdown.addOption(template.name, template.name);
                    }
                    dropdown.setValue(this.plugin.settings.defaultTemplate || '');
                    dropdown.onChange(async (value) => {
                        this.plugin.settings.defaultTemplate = value;
                        await this.plugin.saveSettings();
                    });
                });
        }

        containerEl.createEl('h3', { text: 'Usage' });
        const usageList = containerEl.createEl('ul');
        usageList.createEl('li', { text: 'Click ribbon icon or run "Export to Word" command' });
        usageList.createEl('li', { text: 'Or use "Quick export" command for instant export' });
        usageList.createEl('li', { text: 'Find .docx file in the export location' });

        containerEl.createEl('h3', { text: 'Supported Markdown' });
        const supportList = containerEl.createEl('ul');
        supportList.createEl('li', { text: 'Headings, bold, italic, strikethrough' });
        supportList.createEl('li', { text: 'Lists (ordered, unordered, tasks)' });
        supportList.createEl('li', { text: 'Code blocks and inline code' });
        supportList.createEl('li', { text: 'Tables' });
        supportList.createEl('li', { text: 'Blockquotes' });
        supportList.createEl('li', { text: 'Links and images' });
        supportList.createEl('li', { text: 'Footnotes' });
        supportList.createEl('li', { text: 'Math equations (if enabled in Pandoc)' });
    }
}

module.exports = MarkdownToWordPlugin;
