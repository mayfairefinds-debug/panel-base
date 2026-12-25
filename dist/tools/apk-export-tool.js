import { element } from '../atoms/ui.js';
import { stack } from '../atoms/layout.js';

export function createAPKExportTool({ workspaceHost }) {
  let disposed = false;

  function currentSpace() {
    const id = workspaceHost.activeSpace();
    const spaces = workspaceHost.listSpaces();
    return spaces.find(s => s.id === id) || { id, name: id, toolCount: 0 };
  }

  // --- Header ---
  const title = element('span', {
    style: { color: 'rgba(79,195,247,0.5)', fontSize: '10px', letterSpacing: '1.5px', textTransform: 'uppercase' },
  }, 'export space');

  // --- Space info ---
  const spaceName = element('div', {
    style: { fontSize: '16px', fontWeight: 'bold', color: 'var(--color-text, #e0e0e0)' },
  });
  const toolCount = element('div', {
    style: { fontSize: '11px', color: 'rgba(255,255,255,0.5)', marginTop: '2px' },
  });
  const spaceInfo = element('div', { style: { padding: '8px 0' } }, [spaceName, toolCount]);

  // --- Tool list ---
  const toolList = element('div', {
    'data-apk': 'tool-list',
    style: { display: 'flex', flexDirection: 'column', gap: '2px', maxHeight: '180px', overflow: 'auto' },
  });

  // --- App name input ---
  const appNameLabel = element('label', {
    style: { fontSize: '10px', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '1px' },
  }, 'App name');
  const appNameInput = element('input', {
    'data-atom': 'input',
    maxlength: '40',
    placeholder: 'My App',
    style: { width: '100%' },
  });
  const appNameGroup = element('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } }, [appNameLabel, appNameInput]);

  // --- Export button ---
  const exportButton = element('button', {
    type: 'button',
    'data-atom': 'button',
    style: {
      padding: '8px 16px',
      fontSize: '13px',
      fontWeight: 'bold',
      alignSelf: 'stretch',
      textAlign: 'center',
    },
  }, 'Export APK');

  const statusOutput = element('output', {
    role: 'status',
    style: { fontSize: '11px', color: 'rgba(79,195,247,0.7)', minHeight: '16px' },
  });

  function refresh() {
    if (disposed) return;
    const space = currentSpace();
    spaceName.textContent = space.name;
    toolCount.textContent = `${space.toolCount} tool${space.toolCount !== 1 ? 's' : ''}`;
    appNameInput.value = appNameInput.value || space.name;

    toolList.textContent = '';
    const spaces = workspaceHost.listSpaces();
    const active = spaces.find(s => s.id === space.id);
    if (active && workspaceHost.toolsForSpace) {
      const tools = workspaceHost.toolsForSpace(space.id);
      for (const tool of tools) {
        const row = element('div', {
          style: {
            fontSize: '11px',
            padding: '4px 8px',
            background: 'rgba(255,255,255,0.03)',
            borderRadius: '4px',
            color: 'var(--color-text, #ccc)',
          },
        }, tool.name || tool.id);
        toolList.appendChild(row);
      }
    }
  }

  exportButton.addEventListener('click', () => {
    if (disposed) return;
    const space = currentSpace();
    const name = appNameInput.value.trim() || space.name;
    statusOutput.textContent = `Packaging "${name}" from ${space.toolCount} tools…`;
    exportButton.disabled = true;

    // The actual build — for now, collect the manifest and report
    try {
      const manifest = {
        spaceId: space.id,
        appName: name,
        toolCount: space.toolCount,
        tools: workspaceHost.toolsForSpace ? workspaceHost.toolsForSpace(space.id).map(t => t.id) : [],
      };
      statusOutput.textContent = `Ready: ${name} (${manifest.toolCount} tools). Build script next.`;
      console.log('[APK Export] manifest:', JSON.stringify(manifest, null, 2));
    } catch (err) {
      statusOutput.textContent = `Error: ${err.message}`;
    } finally {
      exportButton.disabled = false;
    }
  });

  const content = stack([title, spaceInfo, toolList, appNameGroup, exportButton, statusOutput], {
    gap: '8px',
    style: { padding: '8px' },
  });

  refresh();

  // Refresh when space changes
  function onSpaceChange() { if (!disposed) { appNameInput.value = ''; refresh(); } }
  const configSelect = document.getElementById('workspace-configuration');
  if (configSelect) configSelect.addEventListener('change', onSpaceChange);

  return {
    node: content,
    refresh,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (configSelect) configSelect.removeEventListener('change', onSpaceChange);
    },
  };
}
