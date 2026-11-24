// Keep startup failure visible even when a module cannot load or link.
const startupStatus = document.querySelector('#startup-status');
import('./app.js?v=feature-host-fix-1').then(() => {
  startupStatus.hidden = true;
}).catch(error => {
  console.error('Workspace startup failed:', error);
  startupStatus.textContent = 'PanelBase could not start: ' + (error?.message || String(error)) + '. Your saved workspace has not been cleared. Details are also in the browser console.';
});
