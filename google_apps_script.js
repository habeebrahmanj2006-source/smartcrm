/**
 * Google Apps Script Backend Code for Smart CRM Pro
 * 
 * Instructions:
 * 1. Open Google Sheets (https://sheets.new).
 * 2. Rename the active sheet tab/sheet name to "Customers" (or the script will autocreate it).
 * 3. Click Extensions > Apps Script.
 * 4. Paste this code block and replace all contents in Code.gs.
 * 5. Run the `setupSheet` function once to create the template headers.
 * 6. Click Deploy > New Deployment.
 * 7. Choose "Web app" as the deployment type:
 *    - Execute as: "Me" (your email)
 *    - Who has access: "Anyone"
 * 8. Click Deploy, authorize any required permissions, and COPY the generated Web App URL.
 * 9. Paste this URL in your CRM under Settings > Workspace > Google Sheets API URL.
 */

const SHEET_NAME = 'Customers';

/**
 * Initializes the sheet with correct CRM headers if it does not exist
 */
function setupSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  const headers = [
    'Customer ID', 'Customer Name', 'Company Name', 'Email Address', 'Phone Number',
    'Alternative Phone', 'Website', 'Address', 'City', 'State',
    'Country', 'Postal Code', 'Industry', 'Lead Source', 'Stage',
    'Status', 'Priority', 'Sales Executive', 'Last Follow-up Date', 'Next Follow-up Date',
    'Notes', 'Created Date', 'Updated Date'
  ];
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  sheet.getRange(1, 1, 1, headers.length).setBackground('#FEDC09'); // Brand yellow accent background
  sheet.getRange(1, 1, 1, headers.length).setFontColor('#000000');
  sheet.setFrozenRows(1);
}

/**
 * Custom CORS response wrapper
 */
function createJsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * GET - Retrieves all customer records
 */
function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      setupSheet();
      sheet = ss.getSheetByName(SHEET_NAME);
    }
    
    const rows = sheet.getDataRange().getValues();
    if (rows.length <= 1) {
      return createJsonResponse({ status: 'success', data: [] });
    }
    
    const headers = rows[0];
    const customers = [];
    
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      // Skip empty rows
      if (!row[0] && !row[1] && !row[3]) continue;
      
      const customer = {};
      headers.forEach((header, index) => {
        const key = getCamelCaseKey(header);
        customer[key] = row[index] !== undefined ? row[index] : '';
        
        // Ensure date fields remain as string formats (YYYY-MM-DD) instead of raw JS Date conversions
        if (customer[key] instanceof Date) {
          customer[key] = customer[key].toISOString().split('T')[0];
        }
      });
      customers.push(customer);
    }
    
    return createJsonResponse({ status: 'success', data: customers });
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.toString() });
  }
}

/**
 * POST - Dispatches Create, Update, and Delete actions
 */
function doPost(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      setupSheet();
      sheet = ss.getSheetByName(SHEET_NAME);
    }
    
    if (!e || !e.postData || !e.postData.contents) {
      throw new Error('No post body content received.');
    }
    
    const payload = JSON.parse(e.postData.contents);
    const action = payload.action;
    const customer = payload.data;
    
    if (!action) {
      throw new Error('Missing "action" parameter in request payload.');
    }
    
    const rows = sheet.getDataRange().getValues();
    const headers = rows[0];
    const idIndex = headers.indexOf('Customer ID');
    
    if (action === 'create') {
      // Auto Generate Customer ID if not exists
      if (!customer.id) {
        customer.id = 'cust-' + Math.floor(100000 + Math.random() * 900000);
      }
      customer.createdAt = customer.createdAt || new Date().toISOString().split('T')[0];
      customer.updatedAt = new Date().toISOString().split('T')[0];
      
      const newRow = getRowFromCustomer(customer);
      sheet.appendRow(newRow);
      
      return createJsonResponse({ status: 'success', data: customer });
      
    } else if (action === 'update') {
      if (!customer || !customer.id) {
        throw new Error('Cannot update: Missing customer ID.');
      }
      
      let foundRowIndex = -1;
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][idIndex]) === String(customer.id)) {
          foundRowIndex = i + 1; // 1-based index row
          break;
        }
      }
      
      if (foundRowIndex === -1) {
        throw new Error('Customer ID "' + customer.id + '" was not found in the spreadsheet database.');
      }
      
      customer.updatedAt = new Date().toISOString().split('T')[0];
      const updatedRow = getRowFromCustomer(customer);
      
      sheet.getRange(foundRowIndex, 1, 1, updatedRow.length).setValues([updatedRow]);
      return createJsonResponse({ status: 'success', data: customer });
      
    } else if (action === 'delete') {
      const targetId = customer.id;
      if (!targetId) {
        throw new Error('Cannot delete: Missing target ID.');
      }
      
      let foundRowIndex = -1;
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][idIndex]) === String(targetId)) {
          foundRowIndex = i + 1;
          break;
        }
      }
      
      if (foundRowIndex === -1) {
        throw new Error('Customer ID "' + targetId + '" was not found to delete.');
      }
      
      sheet.deleteRow(foundRowIndex);
      return createJsonResponse({ status: 'success', message: 'Customer row deleted successfully.' });
    }
    
    throw new Error('Unsupported CRM action parameter: ' + action);
  } catch (error) {
    return createJsonResponse({ status: 'error', message: error.toString() });
  }
}

/**
 * Maps Spreadsheet Human Headers to camelCase JS Keys
 */
function getCamelCaseKey(header) {
  const map = {
    'Customer ID': 'id',
    'Customer Name': 'fullName',
    'Company Name': 'companyName',
    'Email Address': 'email',
    'Phone Number': 'phone',
    'Alternative Phone': 'alternativePhone',
    'Website': 'companyWebsite',
    'Address': 'address',
    'City': 'city',
    'State': 'state',
    'Country': 'country',
    'Postal Code': 'postalCode',
    'Industry': 'industry',
    'Lead Source': 'leadSource',
    'Stage': 'stage',
    'Status': 'status',
    'Priority': 'priority',
    'Sales Executive': 'salesExecutive',
    'Last Follow-up Date': 'lastFollowUp',
    'Next Follow-up Date': 'nextFollowUp',
    'Notes': 'notes',
    'Created Date': 'createdAt',
    'Updated Date': 'updatedAt'
  };
  return map[header] || header;
}

/**
 * Serializes Customer object into row values matching the spreadsheet structure
 */
function getRowFromCustomer(c) {
  const headers = [
    'Customer ID', 'Customer Name', 'Company Name', 'Email Address', 'Phone Number',
    'Alternative Phone', 'Website', 'Address', 'City', 'State',
    'Country', 'Postal Code', 'Industry', 'Lead Source', 'Stage',
    'Status', 'Priority', 'Sales Executive', 'Last Follow-up Date', 'Next Follow-up Date',
    'Notes', 'Created Date', 'Updated Date'
  ];
  
  return headers.map(header => {
    const key = getCamelCaseKey(header);
    return c[key] !== undefined ? c[key] : '';
  });
}
