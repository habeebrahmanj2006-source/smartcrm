// Configuration file for Google Sheets Apps Script API integration
// This variable holds the central Web App deployment URL.
export const GOOGLE_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwqZ-X9W5n9SPlP9oHcoQ6Rpx43jL9v-b9yL-M9Z-M9M/exec';

/**
 * Returns the currently active Google Apps Script API URL.
 * It reads from localStorage first (for user-specified dynamic configuration via Settings),
 * and defaults to the static GOOGLE_APPS_SCRIPT_URL constant.
 */
export function getGoogleAppsScriptUrl(): string {
  const customUrl = localStorage.getItem('crm_google_sheets_api_url');
  return customUrl || GOOGLE_APPS_SCRIPT_URL;
}
