function mapPlaidCategory(primary) {
  const p = (primary || '').toLowerCase();
  if (p.includes('travel') || p.includes('transport')) return 'Travel & Transportation';
  if (p.includes('food') || p.includes('restaurant') || p.includes('coffee')) return 'Meals & Entertainment';
  if (p.includes('utilities') || p.includes('telecom') || p.includes('service')) return 'Utilities';
  if (p.includes('service')) return 'Professional Services';
  if (p.includes('education')) return 'Professional Development';
  if (p.includes('shopping') || p.includes('office') || p.includes('supplies') || p.includes('shops')) return 'Office Expenses';
  return 'Office Expenses';
}

module.exports = { mapPlaidCategory };
