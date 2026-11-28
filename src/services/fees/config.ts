/**
 * Fee Management Module - Configuration
 */

export const FEE_CONFIG = {
  USE_MOCK_API: false,
  API_BASE_URL: '/api/fees',
  DEFAULT_ACADEMIC_YEAR: `${new Date().getFullYear()}-${String(new Date().getFullYear() + 1).slice(-2)}`,
  CURRENCY_SYMBOL: '₹',
  REGION: 'en-IN',
};
