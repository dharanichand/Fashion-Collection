// Keep in sync with backend/config/categories.js
export const CATEGORIES = [
  { value: 'necklace', label: 'Necklaces & Chains' },
  { value: 'jewellery-sets', label: 'Jewellery Sets' },
  { value: 'bridal-sets', label: 'Bridal Sets' },
  { value: 'mangalsutra', label: 'Mangalsutra' },
  { value: 'earrings', label: 'Earrings' },
  { value: 'bangles', label: 'Bangles & Kadas' },
  { value: 'bracelets', label: 'Bracelets' },
  { value: 'rings', label: 'Rings' },
  { value: 'pendants', label: 'Pendants' },
  { value: 'anklets', label: 'Anklets' },
  { value: 'maang-tikka', label: 'Maang Tikka & Hair' },
  { value: 'accessories', label: 'Other Accessories' },
];

export const categoryLabel = (value) => CATEGORIES.find((c) => c.value === value)?.label || value;
