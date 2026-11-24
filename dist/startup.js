// Keep startup failure visible even when a module cannot load or link.
const startupStatus = document.querySelector('#startup-status');
import('./app.js?v=feature-host-fix-1').then(() => {
  startupStatus.hidden = true;
}).catch(error => {
  console.error('Workspace startup failed:', error);
  startupStatus.textContent = 'The workspace could not start. Press Ctrl+Shift+R to refresh cached project files. Your saved workspace has not been cleared.';
});
