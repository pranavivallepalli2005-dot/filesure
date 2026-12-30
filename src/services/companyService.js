import Papa from 'papaparse';

const REQUIRED_COLUMNS = ['company_number', 'name'];

/**
 * Validates and cleans parsed CSV rows while keeping original display values intact.
 */
export function sanitizeCompanyRows(rawRows, headers = []) {
  const normalizedHeaders = headers.map((h) => String(h ?? '').trim());
  const missingColumns = REQUIRED_COLUMNS.filter((col) => !normalizedHeaders.includes(col));

  if (missingColumns.length > 0) {
    throw new Error(
      `The company dataset is missing required columns (${missingColumns.join(', ')}).`
    );
  }

  if (!Array.isArray(rawRows) || rawRows.length === 0) {
    throw new Error('The company dataset appears to be empty.');
  }

  return rawRows
    .map((row) => ({
      company_number: String(row?.company_number ?? '').trim(),
      name: String(row?.name ?? '').trim(),
      old_name: String(row?.old_name ?? '').trim(),
      state: String(row?.state ?? '').trim(),
      incorporated: String(row?.incorporated ?? '').trim(),
      status: String(row?.status ?? '').trim(),
      paid_up_capital_inr: String(row?.paid_up_capital_inr ?? '').trim(),
    }))
    .filter((company) => company.company_number !== '' || company.name !== '');
}

/**
 * Parses a raw CSV string with Papa Parse.
 */
export function parseCompaniesCsv(csvText) {
  if (typeof csvText !== 'string' || csvText.trim() === '') {
    throw new Error('The company dataset file is empty.');
  }

  const parsed = Papa.parse(csvText, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.replace(/^\uFEFF/, '').trim(),
  });

  if (parsed.errors?.length > 0) {
    const fatal = parsed.errors.find((err) => err.type === 'Quotes' || err.type === 'Delimiter');
    if (fatal && (!parsed.data || parsed.data.length === 0)) {
      throw new Error('The company dataset could not be read due to unexpected formatting.');
    }
  }

  return sanitizeCompanyRows(parsed.data, parsed.meta?.fields ?? []);
}

/**
 * Loads companies.csv from Vite's public directory using a deployment-safe relative URL.
 */
export async function loadCompanies(signal) {
  const baseUrl = import.meta.env?.BASE_URL ?? '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const url = `${normalizedBase}data/companies.csv`;

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error('Unable to load company records right now. Please refresh and try again.');
  }

  const csvText = await response.text();
  return parseCompaniesCsv(csvText);
}
