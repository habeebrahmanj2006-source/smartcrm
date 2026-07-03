import { Customer } from './types';
import { getGoogleAppsScriptUrl } from './config';

const API_URL_KEY = 'crm_google_sheets_api_url';

export function getGoogleSheetsUrl(): string {
  return getGoogleAppsScriptUrl();
}

export function setGoogleSheetsUrl(url: string): void {
  localStorage.setItem(API_URL_KEY, url);
}

export function isGoogleSheetsConfigured(): boolean {
  const url = getGoogleSheetsUrl();
  return !!url && url.startsWith('https://script.google.com/');
}

// Robust fetch utility with a built-in automatic retry mechanism
async function fetchWithRetry(url: string, options: RequestInit, retries = 3, delay = 1200): Promise<any> {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, {
        ...options,
        // Ensure standard modern browser redirects are followed
        redirect: 'follow',
      });
      if (!response.ok) {
        throw new Error(`HTTP request failed with status: ${response.status}`);
      }
      const data = await response.json();
      if (data.status === 'error') {
        throw new Error(data.message || 'Apps Script returned an error status.');
      }
      return data;
    } catch (error) {
      if (i === retries - 1) {
        throw error;
      }
      // Wait before retrying with incremental delay backoff
      await new Promise((resolve) => setTimeout(resolve, delay * (i + 1)));
    }
  }
}

// Fetch all customer rows from Google Sheets
export async function fetchCustomersFromSheets(): Promise<Customer[]> {
  const url = getGoogleSheetsUrl();
  if (!url) {
    throw new Error('Google Sheets Apps Script API URL is not configured.');
  }

  // Google Apps Script doGet triggers to return all customer records
  const result = await fetchWithRetry(`${url}?action=read`, {
    method: 'GET',
    mode: 'cors',
  });

  if (result && Array.isArray(result.data)) {
    return result.data;
  }
  return [];
}

// Add a new customer to Google Sheets
export async function addCustomerToSheets(customer: Customer): Promise<Customer> {
  const url = getGoogleSheetsUrl();
  if (!url) {
    throw new Error('Google Sheets Apps Script API URL is not configured.');
  }

  // Ensure createdAt & updatedAt are stamped
  const formattedCustomer = {
    ...customer,
    createdAt: customer.createdAt || new Date().toISOString().split('T')[0],
    updatedAt: new Date().toISOString().split('T')[0],
  };

  const response = await fetchWithRetry(url, {
    method: 'POST',
    mode: 'cors',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8', // Plain text avoids pre-flight CORS preflight checks in older/strict browser settings
    },
    body: JSON.stringify({
      action: 'create',
      data: formattedCustomer,
    }),
  });

  if (response && response.status === 'success' && response.data) {
    return response.data;
  }
  return formattedCustomer;
}

// Update an existing customer in Google Sheets
export async function updateCustomerInSheets(customer: Customer): Promise<Customer> {
  const url = getGoogleSheetsUrl();
  if (!url) {
    throw new Error('Google Sheets Apps Script API URL is not configured.');
  }

  const formattedCustomer = {
    ...customer,
    updatedAt: new Date().toISOString().split('T')[0],
  };

  const response = await fetchWithRetry(url, {
    method: 'POST',
    mode: 'cors',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action: 'update',
      data: formattedCustomer,
    }),
  });

  if (response && response.status === 'success' && response.data) {
    return response.data;
  }
  return formattedCustomer;
}

// Delete a customer row from Google Sheets
export async function deleteCustomerInSheets(id: string): Promise<void> {
  const url = getGoogleSheetsUrl();
  if (!url) {
    throw new Error('Google Sheets Apps Script API URL is not configured.');
  }

  await fetchWithRetry(url, {
    method: 'POST',
    mode: 'cors',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action: 'delete',
      data: { id },
    }),
  });
}
