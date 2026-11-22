/** Presentation for existing direct-child panels; never moves their content. */
export class PanelGroupTabs {
  #workspace;
  #entries = new Map();
  constructor(workspace) { this.#workspace = workspace; }
  sync(groups) {
    const panels = this.#workspace.panels;
    const grouped = new Set();
    for (const group of groups.filter(item => item.presentation === 'tabs')) {
      const members = group.members.map(id => panels.find(panel => panel.id === id)).filter(Boolean);
      const active = members.find(panel => panel.id === group.active) || members[0];
      if (!active) continue;
      // Geometry and visibility belong to the selected frame. Copies here are
      // layout preferences only; panel contents and host hidden flags stay mounted.
      for (const panel of members) {
        grouped.add(panel);
        if (panel !== active) this.copyFrame(active, panel);
        const pinned=members.some(member=>member.hasAttribute('pinned'));
        if(panel.hasAttribute('data-panel-group-pinned')!==pinned)panel.toggleAttribute('data-panel-group-pinned',pinned);
        const inactive = panel !== active;
        if (panel.hasAttribute('data-panel-tab-inactive') !== inactive) {
          if (inactive) panel.closePreviews();
          panel.toggleAttribute('data-panel-tab-inactive', inactive);
          panel.updateContext();
        }
        let entry = this.#entries.get(panel);
        const signature = JSON.stringify([group.id, group.label, members.map(item => [item.id, item.getAttribute('title')])]);
        if (entry?.signature !== signature) {
          entry?.bar.remove();
          const bar = document.createElement('div');
          bar.slot = 'group-tabs'; bar.dataset.ui = 'tabs'; bar.dataset.panelGroupTabs = group.id;
          bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', group.label);
          bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:2px;min-width:0;max-width:100%;align-items:center';
          const buttons = members.map(member => {
            const button = document.createElement('button');
            button.type = 'button'; button.setAttribute('role', 'tab');
            button.style.cssText='flex:0 1 auto;min-width:0;max-width:100%;white-space:normal;overflow-wrap:anywhere;min-height:22px;padding:3px 8px;border:1px solid var(--line,#d8e0db);border-radius:4px;background:var(--subtle,#eef2ef);color:var(--text,#25312c);font:inherit;cursor:pointer';
            button.id = `panel-tab-${crypto.randomUUID()}`;
            button.setAttribute('aria-controls', member.id);
            button.textContent = member.getAttribute('title') || member.id;
            button.dataset.panelId = member.id;
            button.addEventListener('click', () => this.#workspace.selectGroupTab(group.id, member.id, true));
            bar.append(button); return button;
          });
          bar.addEventListener('keydown', event => {
            const index = buttons.indexOf(event.target);
            if (index < 0) return;
            const next = {ArrowRight:(index+1)%buttons.length, ArrowLeft:(index-1+buttons.length)%buttons.length, Home:0, End:buttons.length-1}[event.key];
            if (next === undefined) return;
            event.preventDefault(); event.stopPropagation();
            this.#workspace.selectGroupTab(group.id, members[next].id, true);
          });
          entry = {bar, buttons, signature, role:panel.getAttribute('role'), labelledby:panel.getAttribute('aria-labelledby')};
          // Rebuilds retain the original host semantics for eventual disposal.
          const previous = this.#entries.get(panel);
          if (previous) {entry.role=previous.role;entry.labelledby=previous.labelledby;}
          this.#entries.set(panel, entry); panel.append(bar);
        }
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', entry.buttons.find(button => button.dataset.panelId === panel.id).id);
        for (const button of entry.buttons) {
          const selected = button.dataset.panelId === active.id;
          button.setAttribute('aria-selected', String(selected));button.tabIndex=selected?0:-1;
          button.style.background=selected?'var(--accent,#a9d6ef)':'var(--subtle,#eef2ef)';
          button.style.color=selected?'var(--on-accent,#163247)':'var(--text,#25312c)';
          button.style.borderColor=selected?'var(--accent,#a9d6ef)':'var(--line,#d8e0db)';
        }
      }
    }
    for (const [panel, entry] of this.#entries) if (!grouped.has(panel)) {
      this.#release(panel, entry); this.#entries.delete(panel);
    }
  }
  copyFrame(source, target) {
    for (const token of ['--x','--y','--w','--h','--flyout-width','--flyout-height']) {
      const value = source.style.getPropertyValue(token);
      if (target.style.getPropertyValue(token) !== value) {
        if(value)target.style.setProperty(token,value);else target.style.removeProperty(token);
      }
    }
    for (const attribute of ['edge','open','placement','bar-order','bar-align','minimized','minimize-presentation','free-layout']) {
      const value = source.getAttribute(attribute);
      if (target.getAttribute(attribute) !== value) {
        if(value === null)target.removeAttribute(attribute);else target.setAttribute(attribute,value);
      }
    }
    if(target.hidden !== source.hidden)target.hidden=source.hidden;
  }
  focus(panel) { this.#entries.get(panel)?.buttons.find(button=>button.dataset.panelId===panel.id)?.focus({preventScroll:true}); }
  #release(panel, entry) {
    entry.bar.remove();panel.removeAttribute('data-panel-tab-inactive');panel.removeAttribute('data-panel-group-pinned');
    for(const [attribute,value] of [['role',entry.role],['aria-labelledby',entry.labelledby]]) {
      if(value===null)panel.removeAttribute(attribute);else panel.setAttribute(attribute,value);
    }
    panel.updateContext();
  }
  dispose() {for(const [panel,entry] of this.#entries)this.#release(panel,entry);this.#entries.clear();}
}
