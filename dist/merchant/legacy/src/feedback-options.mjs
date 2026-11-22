export const feedbackKinds = { accuracy: 'AI accuracy', idea: 'Missing feature or idea', issue: 'Something went wrong' };
export const accuracyTopics = { identification: 'Item identification', material: 'Material or maker', price: 'Price estimate', comparisons: 'Comparison listings', size: 'Size', condition: 'Condition', seller_notes: 'Use of my notes' };
export const appTopics = { capture: 'Add product', review: 'Ready to check', inventory: 'Inventory', shows: 'Show setup', studio: 'Studio', other: 'Other' };
export const ratings = { accurate: 'Accurate', close: 'Close', wrong: 'Wrong', unsure: 'Not sure yet' };
export const valueBands = { unspecified: 'Skip', under_100: 'Under $100', '100_to_499': '$100–499', '500_plus': '$500+' };

export function validFeedback({ kind, topic, rating, valueBand }) {
  if (![kind, topic, rating, valueBand].every(value => typeof value === 'string')) return false;
  if (kind === 'accuracy') return Object.hasOwn(accuracyTopics, topic) && Object.hasOwn(ratings, rating) && Object.hasOwn(valueBands, valueBand);
  return (kind === 'idea' || kind === 'issue') && Object.hasOwn(appTopics, topic) && rating === 'unspecified' && valueBand === 'unspecified';
}
