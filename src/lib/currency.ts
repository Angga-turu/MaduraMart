export const supportedCurrencies = {
  IDR: { locale: "id-ID", currency: "IDR" },
  USD: { locale: "en-US", currency: "USD" },
  SGD: { locale: "en-SG", currency: "SGD" },
  MYR: { locale: "ms-MY", currency: "MYR" },
  EUR: { locale: "de-DE", currency: "EUR" },
} as const;

export type CurrencyCode = keyof typeof supportedCurrencies;

export function formatMoney(amount: number, code: CurrencyCode = "IDR"): string {
  const config = supportedCurrencies[code];
  return new Intl.NumberFormat(config.locale, {
    style: "currency",
    currency: config.currency,
    maximumFractionDigits: code === "IDR" ? 0 : 2,
  }).format(amount);
}