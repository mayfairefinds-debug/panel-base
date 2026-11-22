export const SCREENS = ['dashboard','intake','queue','inventory','shows','studio','social','adventure'];
export const ACTIONS = ['screen_opened','research_sent','approval_completed','request_failed','show_prepared','practice_completed'];
export function actionForRequest(path,method,body,result,ok) {
  if (!ok) return path.startsWith('/insight') || path.startsWith('/adventure') ? null : 'request_failed';
  if (method === 'GET') return null;
  if (path === '/adventure/show') return 'show_prepared';
  if (path === '/adventure/practice') return 'practice_completed';
  if (result?.status === 'published') return 'approval_completed';
  if (result?.status === 'researching') return 'research_sent';
  return null;
}
export function feedbackContext(value = {}) {
  return {
    ...(SCREENS.includes(value.screen) ? { screen: value.screen } : {}),
    ...(typeof value.version === 'string' && /^\d+\.\d+\.\d+$/.test(value.version) ? { version: value.version } : {}),
    ...(Array.isArray(value.actions) ? { actions: value.actions.filter(v => ACTIONS.includes(v)).slice(-20) } : {}),
  };
}
export function feedbackReport(raw = {}) {
  if (!['bug','idea','confusing','other'].includes(raw.category)) throw new Error('Choose a feedback category.');
  if (typeof raw.message !== 'string' || !raw.message.trim() || raw.message.length > 2000) throw new Error('Write between 1 and 2,000 characters.');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(raw.id || '')) throw new Error('A feedback request ID is required.');
  return { id: raw.id, category: raw.category, message: raw.message.trim(), context: feedbackContext(raw.context), followUp: raw.followUp === true };
}
